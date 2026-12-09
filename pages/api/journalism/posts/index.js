// Create a post. The file is already in Blob (see upload.js); this stores its details.

import { randomUUID } from "node:crypto";
import { LIMITS } from "../../../../src/shared/journalism";
import { ApiError, journalismRoute, jsonBody, refreshPublicPage, textField } from "../../../../src/server/api";
import { FileCheckError, deleteFile, listPosts, savePost, thumbnailFor, verifyUploadedFile } from "../../../../src/server/store";

export default journalismRoute(["POST"], "upload", async (req, res, viewer) => {
  const body = jsonBody(req);
  const title = textField(body, "title", { max: LIMITS.title, required: true });
  const description = textField(body, "description", { max: LIMITS.description });
  const author = textField(body, "author", { max: LIMITS.author, required: true, label: "author name" });
  if (!body.file || typeof body.file !== "object") throw new ApiError(400, "Upload a file first.");

  let file;
  let thumbnail = null;
  try {
    file = await verifyUploadedFile(body.file.url, body.file.name);
    thumbnail = await thumbnailFor(file, body.thumbnail);
  } catch (err) {
    if (err instanceof FileCheckError) throw new ApiError(400, err.message);
    throw err;
  }
  if ((await listPosts()).some((p) => p.file?.url === file.url)) {
    await deleteFile(thumbnail?.url);
    throw new ApiError(409, "That file is already posted.");
  }

  const now = new Date().toISOString();
  const post = { id: randomUUID(), title, description, author, file, thumbnail, createdAt: now, updatedAt: now, postedBy: viewer.email };
  await savePost(post);
  await refreshPublicPage(res);
  res.status(201).json({ post });
});
