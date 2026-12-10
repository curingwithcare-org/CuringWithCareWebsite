// Who may do what. Checked on the server for every request; nothing here is cached in the
// session cookie, so removing an email takes effect on the person's next click.
//
//   owner     listed in the OWNER_EMAILS env var (the technology director and the CARE account).
//             Can upload, edit and delete posts, and change who the uploaders are.
//   uploader  on the list owners keep in Redis. Can upload, edit and delete posts.
//   null      anyone else, signed in or not.

import { auth } from "../../auth";
import { normalizeEmail } from "../shared/journalism";
import { getUploaders } from "./store";

export function ownerEmails() {
  return (process.env.OWNER_EMAILS || "").split(",").map(normalizeEmail).filter(Boolean);
}

export async function roleFor(email) {
  const e = normalizeEmail(email);
  if (!e) return null;
  if (ownerEmails().includes(e)) return "owner";
  if ((await getUploaders()).includes(e)) return "uploader";
  return null;
}

export const canUpload = (role) => role === "owner" || role === "uploader";
export const isOwner = (role) => role === "owner";

/** The signed-in person for a Pages Router request: { email, name, role } or null. */
export async function viewerFor(req, res) {
  const session = await auth(req, res);
  const email = normalizeEmail(session?.user?.email);
  if (!email) return null;
  return { email, name: session.user?.name || null, role: await roleFor(email) };
}
