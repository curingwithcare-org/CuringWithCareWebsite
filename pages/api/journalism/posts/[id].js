// Edit or delete one post. Editing can swap the file; the old file is deleted once the new
// record is saved. Deleting removes the record first, then the file.

import { LIMITS } from "../../../../src/shared/journalism";
import { ApiError, journalismRoute, jsonBody, refreshPublicPage, textField } from "../../../../src/server/api";
import { FileCheckError, deleteFile, deletePostRecord, getPost, listPosts, savePost, verifyUploadedFile } from "../../../../src/server/store";

export default journalismRoute(["PATCH", "DELETE"], "upload", async (req, res, viewer) => {
  const id = String(req.query.id || "");
  const post = /^[0-9a-f-]{36}$/.test(id) ? await getPost(id) : null;
  if (!post) throw new ApiError(404, "That post no longer exists.");

  if (req.method === "DELETE") {
    await deletePostRecord(id);
    await deleteFile(post.file?.url);
    await refreshPublicPage(res);
    return res.status(200).json({ ok: true });
  }

  const body = jsonBody(req);
  const next = { ...post, updatedAt: new Date().toISOString(), editedBy: viewer.email };
  if ("title" in body) next.title = textField(body, "title", { max: LIMITS.title, required: true });
  if ("description" in body) next.description = textField(body, "description", { max: LIMITS.description });
  if ("author" in body) next.author = textField(body, "author", { max: LIMITS.author, required: true, label: "author name" });

  let replaced = null;
  if (body.file && typeof body.file === "object") {
    try {
      next.file = await verifyUploadedFile(body.file.url, body.file.name);
    } catch (err) {
      if (err instanceof FileCheckError) throw new ApiError(400, err.message);
      throw err;
    }
    if (next.file.url !== post.file?.url) {
      if ((await listPosts()).some((p) => p.id !== id && p.file?.url === next.file.url)) throw new ApiError(409, "That file is already posted.");
      replaced = post.file?.url;
    }
  }

  // An edit that overlaps a delete must not bring the post back: check it still exists right
  // before writing. A fresh upload that has nowhere to go is removed so it does not linger.
  if (!(await getPost(id))) {
    if (replaced) await deleteFile(next.file.url);
    throw new ApiError(404, "That post no longer exists.");
  }
  await savePost(next);
  if (replaced) await deleteFile(replaced);
  await refreshPublicPage(res);
  res.status(200).json({ post: next });
});
