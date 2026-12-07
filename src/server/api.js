// Small helpers shared by the journalism API routes.

import { NO_ACCESS_MESSAGE } from "../shared/journalism";
import { canUpload, isOwner, viewerFor } from "./access";

export class ApiError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

/**
 * Wraps a handler: checks the HTTP method, signs the viewer in, enforces the role on the
 * server, turns thrown ApiErrors into JSON. `need` is "upload" or "owner".
 */
export function journalismRoute(methods, need, handler) {
  return async function route(req, res) {
    res.setHeader("Cache-Control", "no-store");
    try {
      if (!methods.includes(req.method)) {
        res.setHeader("Allow", methods.join(", "));
        throw new ApiError(405, `Use ${methods.join(" or ")}.`);
      }
      if (!sameSite(req)) throw new ApiError(403, "Requests must come from this site.");
      const viewer = await viewerFor(req, res);
      if (!viewer) throw new ApiError(401, "Sign in first.");
      const allowed = need === "owner" ? isOwner(viewer.role) : canUpload(viewer.role);
      if (!allowed) throw new ApiError(403, need === "owner" ? "Only owners can do that." : NO_ACCESS_MESSAGE);
      await handler(req, res, viewer);
    } catch (err) {
      if (err instanceof ApiError) return res.status(err.status).json({ error: err.message });
      console.error(`journalism api ${req.method} ${req.url}:`, err);
      return res.status(500).json({ error: "Something went wrong on our side. Try again in a moment." });
    }
  };
}

// Belt and braces for CSRF on top of the SameSite session cookie: browsers send Sec-Fetch-Site
// and (for cross-origin requests) Origin, and both must agree the call came from this site.
function sameSite(req) {
  const fetchSite = req.headers["sec-fetch-site"];
  if (fetchSite && fetchSite !== "same-origin" && fetchSite !== "none") return false;
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = req.headers["x-forwarded-host"] || req.headers.host;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

/** The public page is static; rebuild it after every change so visitors see it right away. */
export async function refreshPublicPage(res) {
  try {
    await res.revalidate("/journalism");
  } catch (err) {
    console.error("journalism: could not revalidate /journalism:", err.message);
  }
}

/** A trimmed string field from a JSON body, within a length limit. Line breaks are kept; runs of spaces are not. */
export function textField(body, name, { max, required = false, label = name }) {
  const raw = body?.[name];
  if (raw === undefined || raw === null) {
    if (required) throw new ApiError(400, `Add a ${label}.`);
    return "";
  }
  if (typeof raw !== "string") throw new ApiError(400, `The ${label} must be text.`);
  const value = raw.replace(/\r\n?/g, "\n").replace(/[^\S\n]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
  if (required && !value) throw new ApiError(400, `Add a ${label}.`);
  if (value.length > max) throw new ApiError(400, `Keep the ${label} under ${max} characters.`);
  return value;
}

export function jsonBody(req) {
  if (!req.body || typeof req.body !== "object") throw new ApiError(400, "Send JSON.");
  return req.body;
}
