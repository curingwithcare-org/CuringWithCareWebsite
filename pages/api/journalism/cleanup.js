// Owner-only: delete files in the Blob folder that no post refers to (for example when
// someone uploaded a file and then closed the tab before saving). Files under an hour old
// are left alone.

import { journalismRoute } from "../../../src/server/api";
import { cleanupOrphanedFiles } from "../../../src/server/store";

export default journalismRoute(["POST"], "owner", async (req, res) => {
  res.status(200).json(await cleanupOrphanedFiles());
});
