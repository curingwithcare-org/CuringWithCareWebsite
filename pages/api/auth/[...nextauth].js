// Auth.js's sign-in, callback, session and sign-out endpoints, served as a normal Pages
// Router API route. Auth.js 5 only ships Web-standard handlers (Request in, Response out),
// so this file translates Node's request and response objects to and from those. Keeping it
// here means the whole site stays on the Pages Router with no app/ directory.

import { handlers } from "../../../auth";

export const config = {
  // Auth.js parses its own form and JSON bodies; hand it the raw bytes.
  api: { bodyParser: false },
};

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (c) => chunks.push(c));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

/** The URL the visitor used, honouring the proxy headers Vercel sets. */
function requestUrl(req) {
  const proto = (req.headers["x-forwarded-proto"] || (req.socket?.encrypted ? "https" : "http")).split(",")[0].trim();
  const host = (req.headers["x-forwarded-host"] || req.headers.host || "localhost").split(",")[0].trim();
  return new URL(req.url, `${proto}://${host}`);
}

export default async function handler(req, res) {
  const method = req.method;
  if (method !== "GET" && method !== "POST") {
    res.setHeader("Allow", "GET, POST");
    return res.status(405).end();
  }
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    headers.set(name, Array.isArray(value) ? value.join(", ") : value);
  }
  const body = method === "POST" ? await readBody(req) : undefined;
  const response = await handlers[method](new Request(requestUrl(req), { method, headers, body }));

  res.status(response.status);
  for (const [name, value] of response.headers) {
    if (name.toLowerCase() !== "set-cookie") res.setHeader(name, value);
  }
  const cookies = response.headers.getSetCookie();
  if (cookies.length) res.setHeader("set-cookie", cookies);
  res.send(Buffer.from(await response.arrayBuffer()));
}
