// Owners manage who can upload. GET lists, POST adds, DELETE removes. Owners are set by the
// OWNER_EMAILS env var and cannot be changed from here.

import { looksLikeEmail, normalizeEmail } from "../../../src/shared/journalism";
import { ownerEmails } from "../../../src/server/access";
import { ApiError, journalismRoute, jsonBody } from "../../../src/server/api";
import { addUploader, getUploaders, removeUploader } from "../../../src/server/store";

export default journalismRoute(["GET", "POST", "DELETE"], "owner", async (req, res) => {
  if (req.method !== "GET") {
    const email = normalizeEmail(jsonBody(req).email);
    if (!looksLikeEmail(email) || email.length > 254) throw new ApiError(400, "That doesn't look like an email address.");
    if (req.method === "POST") {
      if (ownerEmails().includes(email)) throw new ApiError(400, "That person is already an owner, so they can upload.");
      await addUploader(email);
    } else {
      await removeUploader(email);
    }
  }
  res.status(200).json({ owners: ownerEmails(), uploaders: await getUploaders() });
});
