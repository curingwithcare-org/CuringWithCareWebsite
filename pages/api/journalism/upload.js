// Step one of an upload. The browser asks here for a short-lived token, then sends the file
// straight to Vercel Blob (so a 15 MB file never passes through a serverless function, which
// would cap it at 4.5 MB). Only uploaders and owners get a token, and the token itself limits
// the type, size and folder, so a tampered browser cannot upload anything else.

import { handleUpload } from "@vercel/blob/client";
import { FILE_KINDS, MAX_FILE_BYTES, MAX_THUMB_BYTES, NO_ACCESS_MESSAGE, THUMB_MIME, TYPES_SENTENCE, blobPathKind, kindForName } from "../../../src/shared/journalism";
import { ApiError, journalismRoute } from "../../../src/server/api";
import { canUpload, roleFor } from "../../../src/server/access";

/** A refusal we chose to show the uploader. Any other error is logged and hidden. */
class UploadRefused extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

export default journalismRoute(["POST"], "upload", async (req, res, viewer) => {
  if (!req.body || typeof req.body !== "object") throw new ApiError(400, "Send JSON.");
  // Check the path ourselves first, so a wrong file type gets a plain answer even before the
  // Blob SDK looks for its token.
  const requested = req.body.payload?.pathname;
  if (req.body.type === "blob.generate-client-token" && (typeof requested !== "string" || !blobPathKind(requested))) {
    throw new ApiError(400, `That file type isn't allowed. Upload ${TYPES_SENTENCE}.`);
  }
  let result;
  try {
    result = await handleUpload({
      body: req.body,
      request: req,
      onBeforeGenerateToken: async (pathname) => {
        // journalismRoute already turned non-uploaders away; check again here so the token
        // handler never depends on the wrapper staying in front of it.
        if (!canUpload(await roleFor(viewer.email))) throw new UploadRefused(403, NO_ACCESS_MESSAGE);
        const pathKind = blobPathKind(pathname);
        const kind = kindForName(pathname);
        if (!pathKind || (pathKind === "file" && !kind)) {
          throw new UploadRefused(400, `That file type isn't allowed. Upload ${TYPES_SENTENCE}.`);
        }
        // A thumbnail is a small JPEG in its own folder; a file is one of the allowed kinds.
        const limits = pathKind === "thumb" ? { types: [THUMB_MIME], max: MAX_THUMB_BYTES } : { types: [FILE_KINDS[kind].mime], max: MAX_FILE_BYTES };
        return {
          allowedContentTypes: limits.types,
          maximumSizeInBytes: limits.max,
          addRandomSuffix: true,
          allowOverwrite: false,
          validUntil: Date.now() + 15 * 60 * 1000,
          tokenPayload: JSON.stringify({ email: viewer.email }),
        };
      },
      // No onUploadCompleted: the browser creates the post record itself once upload() resolves,
      // which also works on localhost where Vercel cannot call us back.
    });
  } catch (err) {
    if (err instanceof UploadRefused) throw new ApiError(err.status, err.message);
    console.error("Journalism upload token failed:", err);
    throw new ApiError(500, "Upload failed, try again.");
  }
  res.status(200).json(result);
});
