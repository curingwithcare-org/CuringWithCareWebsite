// Edit or delete one post. Editing can swap the file (and its thumbnail); the old ones are
// deleted once the new record is saved. Deleting removes the record first, then the files.

import { LIMITS } from "../../../../src/shared/journalism";
import { ApiError, journalismRoute, jsonBody, refreshPublicPage, textField } from "../../../../src/server/api";
import { FileCheckError, deleteFile, deletePostRecord, getPost, listPosts, savePost, thumbnailFor, verifyUploadedFile } from "../../../../src/server/store";

export default journalismRoute(["PATCH", "DELETE"], "upload", async (req, res, viewer) => {
  const id = String(req.query.id || "");
  const post = /^[0-9a-f-]{36}$/.test(id) ? await getPost(id) : null;
  if (!post) throw new ApiError(404, "That post no longer exists.");

  if (req.method === "DELETE") {
    await deletePostRecord(id);
    await deleteFile(post.file?.url);
    await deleteFile(post.thumbnail?.url);
    await refreshPublicPage(res);
    return res.status(200).json({ ok: true });
  }

  const body = jsonBody(req);
  const next = { ...post, updatedAt: new Date().toISOString(), editedBy: viewer.email };
  if ("title" in body) next.title = textField(body, "title", { max: LIMITS.title, required: true });
  if ("description" in body) next.description = textField(body, "description", { max: LIMITS.description });
  if ("author" in body) next.author = textField(body, "author", { max: LIMITS.author, required: true, label: "author name" });

  // URLs of blobs that belong to the old record and go away once the new one is saved.
  const stale = [];
  // URLs uploaded for this edit that must go if the edit is abandoned.
  const fresh = [];
  if (body.file && typeof body.file === "object") {
    try {
      next.file = await verifyUploadedFile(body.file.url, body.file.name);
      next.thumbnail = await thumbnailFor(next.file, body.thumbnail, id);
    } catch (err) {
      if (err instanceof FileCheckError) throw new ApiError(400, err.message);
      throw err;
    }
    if (next.thumbnail) fresh.push(next.thumbnail.url);
    if (next.file.url !== post.file?.url) {
      // On a duplicate the file belongs to the other post, so only the thumbnail is removed.
      if ((await listPosts()).some((p) => p.id !== id && p.file?.url === next.file.url)) {
        for (const url of fresh) await deleteFile(url);
        throw new ApiError(409, "That file is already posted.");
      }
      fresh.push(next.file.url);
      stale.push(post.file?.url);
    }
    if (post.thumbnail?.url && post.thumbnail.url !== next.thumbnail?.url) stale.push(post.thumbnail.url);
  }

  // An edit that overlaps a delete must not bring the post back: check it still exists right
  // before writing. Fresh uploads that have nowhere to go are removed so they do not linger.
  if (!(await getPost(id))) {
    for (const url of fresh) await deleteFile(url);
    throw new ApiError(404, "That post no longer exists.");
  }
  await savePost(next);
  for (const url of stale) await deleteFile(url);
  await refreshPublicPage(res);
  res.status(200).json({ post: next });
});
