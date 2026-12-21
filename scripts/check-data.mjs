// Checks data/chapters.js, data/events.js and data/competition.js before a build, so a typo in a branch name or a
// missing photo fails here with a plain message instead of showing up on the live site.
// Run it on its own with `npm run check`.

import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { default: chapters } = await import(pathToFileURL(path.join(root, "data/chapters.js")).href);
const { default: events } = await import(pathToFileURL(path.join(root, "data/events.js")).href);
const { default: competition } = await import(pathToFileURL(path.join(root, "data/competition.js")).href);

const errors = [];
const warnings = [];
const fail = (msg) => errors.push(msg);
const warn = (msg) => warnings.push(msg);
const isText = (v) => typeof v === "string" && v.trim().length > 0;

/* ------------------------------------------------------------ chapters */
const regionNames = new Set();
for (const region of chapters) {
  if (!isText(region.region)) fail(`chapters: a branch has no "region" name`);
  if (regionNames.has(region.region)) fail(`chapters: branch "${region.region}" is listed twice`);
  regionNames.add(region.region);
  if (!Array.isArray(region.chapters) || region.chapters.length === 0) fail(`chapters: branch "${region.region}" has no chapters; remove the branch or add a school`);
  const schools = new Set();
  for (const chapter of region.chapters || []) {
    const where = `chapters: "${chapter.school}" in ${region.region}`;
    if (!isText(chapter.school)) fail(`chapters: a chapter in ${region.region} has no "school"`);
    if (schools.has(chapter.school)) fail(`${where} is listed twice`);
    schools.add(chapter.school);
    if (!isText(chapter.state)) fail(`${where}: missing "state"`);
    if (chapter.heads !== undefined && (!Array.isArray(chapter.heads) || !chapter.heads.every(isText))) fail(`${where}: "heads" must be a list of names`);
    if (chapter.isNew !== undefined && typeof chapter.isNew !== "boolean") fail(`${where}: "isNew" must be true or false`);
    if (chapter.logo !== undefined) {
      if (!/^\/chapters\/[a-z0-9-]+\.(png|svg|jpg)$/.test(chapter.logo)) fail(`${where}: "logo" must look like /chapters/<name>.png`);
      else if (!existsSync(path.join(root, "public", chapter.logo))) fail(`${where}: logo file public${chapter.logo} does not exist`);
    }
  }
}
// The data file must never carry contact details.
const chapterSource = readFileSync(path.join(root, "data/chapters.js"), "utf8");
if (/@[a-z0-9-]+\.[a-z]{2,}/i.test(chapterSource)) fail("chapters: the file contains something that looks like an email address");
if (/\(?\d{3}\)?[-. ]\d{3}[-. ]\d{4}/.test(chapterSource)) fail("chapters: the file contains something that looks like a phone number");

/* -------------------------------------------------------------- events */
const slugs = new Set();
let todos = 0;
for (const event of events) {
  const where = `events: "${event.title || event.slug || "?"}"`;
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(event.slug || "")) fail(`${where}: "slug" (the photo folder name) must be lowercase words joined by dashes`);
  if (slugs.has(event.slug)) fail(`${where}: slug "${event.slug}" is used twice`);
  slugs.add(event.slug);
  if (!isText(event.title)) fail(`${where}: missing "title"`);
  if (event.branch === undefined) fail(`${where}: missing "branch" (use the branch name from data/chapters.js, or null)`);
  else if (event.branch !== null && !regionNames.has(event.branch)) {
    fail(`${where}: branch "${event.branch}" is not a branch in data/chapters.js (use the exact name, or null)`);
  }
  if (event.year != null && !(Number.isInteger(event.year) && event.year >= 2000 && event.year <= 2100)) fail(`${where}: "year" must be a four-digit year, null or left out`);
  if (event.description !== undefined && typeof event.description !== "string") fail(`${where}: "description" must be text`);
  if (/\[TODO:/.test(event.description || "")) todos += 1;
  if (!Array.isArray(event.photos)) {
    fail(`${where}: "photos" must be a list (it can be empty)`);
    continue;
  }
  if (event.photos.length === 0) warn(`${where}: has no photos`);
  for (const photo of event.photos) {
    if (!photo || typeof photo !== "object") {
      fail(`${where}: each photo must look like { src, width, height }`);
      continue;
    }
    if (typeof photo.src !== "string" || !photo.src.startsWith(`/events/${event.slug}/`)) {
      fail(`${where}: photo "${photo.src}" should live under /events/${event.slug}/`);
    } else if (!existsSync(path.join(root, "public", photo.src))) {
      fail(`${where}: photo file public${photo.src} does not exist`);
    }
    if (!(Number.isInteger(photo.width) && photo.width > 0 && Number.isInteger(photo.height) && photo.height > 0)) fail(`${where}: photo "${photo.src}" needs a width and height in pixels`);
    else if (Math.max(photo.width, photo.height) > 1400) warn(`${where}: photo "${photo.src}" has a side over 1400px; resize it so pages stay fast`);
  }
}
if (todos) warn(`events: ${todos} description${todos === 1 ? "" : "s"} still carry a [TODO: ...] note (hidden on the site until replaced)`);

/* --------------------------------------------------------- competition */
const isLink = (v) => typeof v === "string" && /^https:\/\/\S+$/.test(v);
for (const key of ["keyDates", "prizes", "judges", "winners"]) {
  if (!Array.isArray(competition[key])) fail(`competition: "${key}" must be a list`);
}
for (const d of competition.keyDates || []) {
  if (!isText(d?.label) || !isText(d?.date)) fail(`competition: each key date needs a "label" and a "date" (found ${JSON.stringify(d)})`);
}
for (const p of competition.prizes || []) {
  if (!isText(p?.place)) fail(`competition: a prize has no "place"`);
  if (!Array.isArray(p?.items) || p.items.length === 0 || !p.items.every(isText)) fail(`competition: prize "${p?.place}" needs a list of "items"`);
}
for (const j of competition.judges || []) {
  if (!isText(j?.name)) fail(`competition: a judge has no "name"`);
  if (j?.title !== undefined && !isText(j.title)) fail(`competition: judge "${j?.name}": "title" must be text, or left out`);
}
if (competition.submissionFormUrl !== "" && !isLink(competition.submissionFormUrl)) {
  fail(`competition: "submissionFormUrl" must be empty ("") or a full https:// link`);
}
const winnerPlaces = new Set();
for (const w of competition.winners || []) {
  const where = `competition: winner "${w?.title || "?"}"`;
  if (!(Number.isInteger(w?.place) && w.place >= 1 && w.place <= 10)) fail(`${where}: "place" must be a number from 1 to 10`);
  else if (winnerPlaces.has(w.place)) fail(`${where}: place ${w.place} is used twice`);
  winnerPlaces.add(w?.place);
  if (!isText(w?.title)) fail(`${where}: missing "title"`);
  if (!isText(w?.author)) fail(`${where}: missing "author"`);
  if (w?.pdfUrl !== undefined) {
    if (typeof w.pdfUrl !== "string" || !/^\/research\/[A-Za-z0-9._-]+\.pdf$/.test(w.pdfUrl)) fail(`${where}: "pdfUrl" must look like /research/<name>.pdf`);
    else if (!existsSync(path.join(root, "public", w.pdfUrl))) fail(`${where}: PDF file public${w.pdfUrl} does not exist`);
  }
}
// Placeholders such as "[Workshop date]" must not reach the page.
const competitionText = [];
JSON.stringify(competition, (key, value) => {
  if (typeof value === "string") competitionText.push(value);
  return value;
});
if (competitionText.some((t) => /\[[^\]]+\]/.test(t))) fail(`competition: something still has a [placeholder] in square brackets; fill it in or remove it`);

/* -------------------------------------------------------------- report */
const chapterCount = chapters.reduce((n, r) => n + (r.chapters || []).length, 0);
const withBranch = events.filter((e) => e.branch !== null).length;
console.log(`Checked ${chapterCount} chapters in ${chapters.length} branches and ${events.length} events (${withBranch} tied to a branch).`);
for (const w of warnings) console.log(`  warning: ${w}`);
for (const e of errors) console.error(`  error: ${e}`);
if (errors.length) {
  console.error(`\n${errors.length} problem${errors.length === 1 ? "" : "s"} in data/. Fix them and run "npm run check" again.`);
  process.exit(1);
}
console.log("Data looks good.");
