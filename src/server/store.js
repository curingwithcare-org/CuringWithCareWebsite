// Server-only: post records and the uploader list in Upstash Redis, files in Vercel Blob.
// Never import this from a page component; use it in getStaticProps, getServerSideProps
// and API routes only.

import { Redis } from "@upstash/redis";
import { del, head, list } from "@vercel/blob";
import { BLOB_PREFIX, FILE_KINDS, MAX_FILE_BYTES, MAX_THUMB_BYTES, THUMB_MIME, THUMB_PREFIX, kindForName, normalizeEmail } from "../shared/journalism";

const POSTS_KEY = "journalism:posts"; // hash: post id -> post record
const UPLOADERS_KEY = "journalism:uploaders"; // set of lowercase emails
const KEEPALIVE_KEY = "journalism:last-ping";

let client = null;

/** The Redis client. Throws a clear error when the Upstash integration is not connected. */
export function redis() {
  if (!client) {
    const url = process.env.KV_REST_API_URL || process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.KV_REST_API_TOKEN || process.env.UPSTASH_REDIS_REST_TOKEN;
    if (!url || !token) {
      throw new Error("Redis is not configured. Connect the Upstash Redis integration in Vercel (it sets KV_REST_API_URL and KV_REST_API_TOKEN) or add them to .env.local.");
    }
    client = new Redis({ url, token });
  }
  return client;
}

/* ----------------------------------------------------------------- posts */

/** Every post, newest first. Throws if Redis is unreachable; callers must not hide that. */
export async function listPosts() {
  const all = (await redis().hgetall(POSTS_KEY)) || {};
  return Object.values(all)
    .filter((p) => p && typeof p === "object" && p.id)
    .sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
}

export const getPost = (id) => redis().hget(POSTS_KEY, id);

export const savePost = (post) => redis().hset(POSTS_KEY, { [post.id]: post });

export const deletePostRecord = (id) => redis().hdel(POSTS_KEY, id);

/* ------------------------------------------------------------- uploaders */

export async function getUploaders() {
  const members = await redis().smembers(UPLOADERS_KEY);
  return members.map(normalizeEmail).filter(Boolean).sort();
}

export const addUploader = (email) => redis().sadd(UPLOADERS_KEY, normalizeEmail(email));

export const removeUploader = (email) => redis().srem(UPLOADERS_KEY, normalizeEmail(email));

/** Written by the daily cron so the free Upstash database never goes idle long enough to be archived. */
export const touchKeepalive = () => redis().set(KEEPALIVE_KEY, new Date().toISOString());

/* ----------------------------------------------------------------- files */

export class FileCheckError extends Error {}

/**
 * Confirms that a URL the browser sent back after an upload really is a file in our Blob
 * store, under our folder, of an allowed type and size. Returns the file record to store.
 */
// Our store's public hostname, from the read-write token ("vercel_blob_rw_<storeId>_<secret>").
function ourStoreHost() {
  const id = (process.env.BLOB_READ_WRITE_TOKEN || "").split("_")[3];
  return id ? `${id.toLowerCase()}.public.blob.vercel-storage.com` : null;
}

/** Blob metadata for a URL, after checking it points at our own store. */
async function ourBlob(url) {
  let host = null;
  try {
    const parsed = new URL(String(url));
    if (parsed.protocol === "https:") host = parsed.host;
  } catch {
    host = null;
  }
  const expected = ourStoreHost();
  const ours = expected ? host === expected : /^[a-z0-9-]+\.public\.blob\.vercel-storage\.com$/.test(host || "");
  if (!ours) throw new FileCheckError("That upload didn't come from our file store.");
  try {
    return await head(url);
  } catch {
    throw new FileCheckError("The uploaded file couldn't be found. Try uploading it again.");
  }
}

export async function verifyUploadedFile(url, originalName) {
  const meta = await ourBlob(url);
  if (!meta.pathname.startsWith(BLOB_PREFIX)) throw new FileCheckError("That file is outside the journalism folder.");
  const kind = kindForName(meta.pathname);
  if (!kind || meta.contentType !== FILE_KINDS[kind].mime) throw new FileCheckError("That file type isn't allowed.");
  if (meta.size > MAX_FILE_BYTES) throw new FileCheckError("That file is over the 15 MB limit.");
  return {
    url: meta.url,
    downloadUrl: meta.downloadUrl,
    pathname: meta.pathname,
    name: cleanFileName(originalName) || meta.pathname.slice(BLOB_PREFIX.length),
    kind,
    contentType: meta.contentType,
    size: meta.size,
  };
}

/**
 * Same checks for a first-page thumbnail: our store, the thumbnails folder, a JPEG, and
 * small. Returns the thumbnail record to store on the post.
 */
export async function verifyThumbnail(url) {
  const meta = await ourBlob(url);
  if (!meta.pathname.startsWith(THUMB_PREFIX)) throw new FileCheckError("That thumbnail is outside the thumbnails folder.");
  if (meta.contentType !== THUMB_MIME) throw new FileCheckError("Thumbnails must be JPEG images.");
  if (meta.size > MAX_THUMB_BYTES) throw new FileCheckError("That thumbnail is too large.");
  return { url: meta.url, pathname: meta.pathname, size: meta.size };
}

/**
 * The verified thumbnail record for a PDF, or null. Only PDFs carry one; images are their own
 * preview. A thumbnail another post already uses is refused, so deleting this post later can
 * never take that one's picture away.
 */
export async function thumbnailFor(file, sent, postId = null) {
  if (!sent || typeof sent !== "object" || typeof sent.url !== "string") return null;
  if (file.kind !== "pdf") throw new FileCheckError("Only PDFs have a separate thumbnail.");
  const thumbnail = await verifyThumbnail(sent.url);
  if ((await listPosts()).some((p) => p.id !== postId && p.thumbnail?.url === thumbnail.url)) {
    throw new FileCheckError("That thumbnail belongs to another post.");
  }
  return thumbnail;
}

const cleanFileName = (name) =>
  String(name || "")
    .replace(/[\\/:*?"<>|\u0000-\u001f]/g, "")
    .trim()
    .slice(0, 120);

/** Deletes a file from Blob. Failures are logged, not thrown: the post record is already gone. */
export async function deleteFile(url) {
  if (!url) return;
  try {
    await del(url);
  } catch (err) {
    console.error(`journalism: could not delete ${url}: ${err.message}`);
  }
}

/**
 * Removes files and thumbnails in the journalism folders that no post points at, skipping
 * anything uploaded in the last hour (someone may be mid-way through the upload form).
 * Returns counts.
 */
export async function cleanupOrphanedFiles() {
  const inUse = new Set((await listPosts()).flatMap((p) => [p.file?.url, p.thumbnail?.url]).filter(Boolean));
  const cutoff = Date.now() - 60 * 60 * 1000;
  let scanned = 0;
  const orphans = [];
  for (const prefix of [BLOB_PREFIX, THUMB_PREFIX]) {
    let cursor;
    do {
      const page = await list({ prefix, cursor, limit: 1000 });
      for (const blob of page.blobs) {
        scanned += 1;
        if (!inUse.has(blob.url) && new Date(blob.uploadedAt).getTime() < cutoff) orphans.push(blob.url);
      }
      cursor = page.hasMore ? page.cursor : undefined;
    } while (cursor);
  }
  if (orphans.length) await del(orphans);
  return { scanned, deleted: orphans.length };
}
