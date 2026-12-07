// Server-only: post records and the uploader list in Upstash Redis, files in Vercel Blob.
// Never import this from a page component; use it in getStaticProps, getServerSideProps
// and API routes only.

import { Redis } from "@upstash/redis";
import { del, head, list } from "@vercel/blob";
import { BLOB_PREFIX, FILE_KINDS, MAX_FILE_BYTES, kindForName, normalizeEmail } from "../shared/journalism";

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

export async function verifyUploadedFile(url, originalName) {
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
  let meta;
  try {
    meta = await head(url);
  } catch {
    throw new FileCheckError("The uploaded file couldn't be found. Try uploading it again.");
  }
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
 * Removes files in the journalism folder that no post points at, skipping anything uploaded
 * in the last hour (someone may be mid-way through the upload form). Returns counts.
 */
export async function cleanupOrphanedFiles() {
  const inUse = new Set((await listPosts()).map((p) => p.file?.url));
  const cutoff = Date.now() - 60 * 60 * 1000;
  let cursor;
  let scanned = 0;
  const orphans = [];
  do {
    const page = await list({ prefix: BLOB_PREFIX, cursor, limit: 1000 });
    for (const blob of page.blobs) {
      scanned += 1;
      if (!inUse.has(blob.url) && new Date(blob.uploadedAt).getTime() < cutoff) orphans.push(blob.url);
    }
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  if (orphans.length) await del(orphans);
  return { scanned, deleted: orphans.length };
}
