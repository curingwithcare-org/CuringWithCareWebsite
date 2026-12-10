// getServerSideProps helpers for the team pages (/journalism/manage and /journalism/access).

import { canUpload, isOwner, viewerFor } from "./access";

// Auth.js sends people back to the sign-in page with ?error=<code> when something goes wrong.
const SIGN_IN_ERRORS = {
  AccessDenied: "Google didn't confirm that email address, so we couldn't sign you in. Use a Google account with a verified email.",
  Configuration: "Sign-in isn't set up on this deployment yet. The Director of Technology needs to add the Google keys in Vercel.",
  OAuthCallbackError: "Google sent us back without finishing. Try signing in again.",
};

/**
 * Loads the viewer and decides whether they may see the page. `need` is "upload" or
 * "owner". `load(viewer)` fetches extra props only when they are allowed in.
 */
export async function teamPageProps({ req, res, query }, need, load) {
  res.setHeader("Cache-Control", "private, no-store");
  const viewer = await viewerFor(req, res);
  const allowed = Boolean(viewer && (need === "owner" ? isOwner(viewer.role) : canUpload(viewer.role)));
  const code = typeof query.error === "string" ? query.error : null;
  const props = {
    viewer,
    allowed,
    signInError: code ? SIGN_IN_ERRORS[code] || "Sign-in didn't finish. Try again." : null,
  };
  if (allowed && load) Object.assign(props, await load(viewer));
  return { props };
}
