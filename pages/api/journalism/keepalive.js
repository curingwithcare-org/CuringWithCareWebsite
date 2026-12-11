// Called once a day by the Vercel cron in vercel.json. Upstash archives a free database that
// sees no traffic for a while; one tiny write a day keeps the posts available.

import { timingSafeEqual } from "node:crypto";
import { touchKeepalive } from "../../../src/server/store";

const equal = (a, b) => typeof a === "string" && a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b));

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    // Refuse rather than run open: a missing variable should show up in the Vercel logs, not go unnoticed.
    console.error("journalism keepalive: CRON_SECRET is not set");
    return res.status(500).json({ error: "CRON_SECRET is not set." });
  }
  if (!equal(req.headers.authorization, `Bearer ${secret}`)) return res.status(401).json({ error: "Not allowed." });
  try {
    await touchKeepalive();
    res.status(200).json({ ok: true });
  } catch (err) {
    console.error("journalism keepalive:", err.message);
    res.status(500).json({ error: "Redis is not reachable." });
  }
}
