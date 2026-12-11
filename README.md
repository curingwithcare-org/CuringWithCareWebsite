# Curing with Care website

Source for [curingwithcare.org](https://curingwithcare.org), the site of Curing with Care (CARE), a student-run 501(c)(3) nonprofit with high school chapters across the US, Canada, India and the UAE.

Built with Next.js 16 (Pages Router), React 19 and Tailwind CSS 4. Chapters, events, team and photos live in this repo as data files. The one moving part is the Journalism section, where the journalism team uploads files from the site itself; those files sit in Vercel Blob and their details in an Upstash Redis database (see below). Hosted on Vercel.

## Running it locally

Requires Node.js 22 or newer.

```bash
npm install
cp .env.example .env.local   # then fill it in; see "Journalism uploads" below
npm run dev
```

Open http://localhost:3000. Every page works without the env file except `/journalism` (needs the Redis values) and `/journalism/manage` and `/journalism/access` (need Redis and Google).

Before opening a pull request:

```bash
npm run lint
npm run build
```

Both must pass with no errors.

## Where things live

```
data/chapters.js      The chapter list: every branch, school and chapter head
data/events.js        Past events, newest first, with their photos
data/team.js          Board, research, journalism and intern members
pages/                One file per route
public/               Logo, favicon, social preview, research PDF, event photos (events/), headshots (team/)
src/photos/           Photos used on the site, resized to at most 1800px
src/shared/           Design tokens (globals.css), fonts, site links, shared components
src/shared/journalism.js  File rules the browser and server share (types, 15 MB limit, email normalising)
src/server/           Server-only code for Journalism: Redis + Blob store, who-can-do-what checks
pages/api/journalism/ Upload token, post create/edit/delete, uploader list, cleanup, daily keepalive
auth.js               Google sign-in (Auth.js); pages/api/auth/[...nextauth].js serves its endpoints
src/utils/            Chapter and event helpers
docs/revamp/          Screenshots from before and after the 2026 redesign
REVAMP_PROGRESS.md    Design decisions, verification results and open items from the redesign
```

## Updating content

**Chapters.** Edit `data/chapters.js`. Each entry is a branch (a city or region) with its schools and chapter heads. Mark a new chapter with `isNew: true`. The chapter, branch and country counts on the home and about pages are computed from this file. To give a new region a page at `/branches/<slug>`, add its slug to `BRANCH_SLUGS` in `src/utils/chapters.js`. To show a school's logo in the chapter grid on the Branches page, save a square PNG in `public/chapters/` and add `logo: "/chapters/<file>.png"` to that chapter; chapters without one show the CARE logo.

**Events.** Put the photos in a new folder under `public/events/<slug>/` as JPEGs no wider than 1400px, named `1.jpg`, `2.jpg` and so on. Then add an entry at the top of `data/events.js` (format below) and run `npm run check`. Events appear on the Events page, grouped and filterable by branch, on their branch's page, and the three newest on the home page.

### Events data format

`data/events.js` is a plain list, newest first. One entry per event:

```js
{
  slug: "pink-out-game-2026",          // lowercase words and dashes; also the photo folder name and the #anchor on /events
  title: "Pink Out game",
  branch: "Pittsburgh, PA",           // a `region` name from data/chapters.js, spelled exactly, or null if unknown
  year: 2026,                          // or null
  description: "One sentence on what happened and who ran it.",
  photos: [
    { src: "/events/pink-out-game-2026/1.jpg", width: 1400, height: 1050 },
  ],
}
```

- `branch` groups and filters events on `/events`; `?branch=<slug>` preselects a tab. Events also appear on `/branches/<slug>` when the branch has a slug in `BRANCH_SLUGS` (`src/utils/chapters.js`). Events with `branch: null` show under "Across CARE".
- If a branch is removed from `data/chapters.js`, change its events to the nearest remaining branch or `null`, or the check below fails.
- A `[TODO: ...]` note inside `description` is hidden on the site, so you can leave a reminder for yourself; a description that is only a note shows nothing.
- `npm run check` (also run automatically before every build) fails with a plain message if a slug is reused or badly formed, a branch name has a typo, a year is not a four-digit year, a photo file is missing or has no size, or the chapter list contains an email address or phone number. (Once PR 18 adds chapter logos, it also fails when a logo file is missing.) It warns about photos with a side over 1400px and about `[TODO]` notes.

**Team.** Edit `data/team.js`. Headshots go in `public/team/`. Each person has a `category`: `board` shows a photo card with position and bio, `research` and `journalism` show name lists, and `intern` shows a round photo with a school. Board members appear in file order; the others alphabetically.

**Photos.** Add a JPEG no wider than 1800px to `src/photos/`, then add an entry with a short, specific alt text to `src/shared/photos.js`. Use it from a page with `photos.yourName`.

**Links, name and socials.** `src/shared/site.js` holds the email address, donation link, the chapter application form, social links and the nav items.

**Journalism posts.** Not in the repo. The journalism team uploads them at [curingwithcare.org/journalism/manage](https://curingwithcare.org/journalism/manage); see the next section.

**Colors, type and spacing.** All tokens are in `src/shared/globals.css` under `@theme`. The greens come from the logo; `care-700` is the one used for buttons and links because it passes WCAG AA on white.

**Placeholders.** Text in square brackets starting with `TODO` is a placeholder waiting on real content. Search the `pages/` folder for `[TODO` to find them all.

## Journalism uploads

The journalism team posts files (PDF, Word, PNG, JPG, up to 15 MB each) from the website. Nobody on the team needs GitHub, Vercel or a redeploy.

| Page | Who | What |
|---|---|---|
| `/journalism` | everyone | The posts, newest first. View opens PDFs and images in the browser; Download saves any file. |
| `/journalism/manage` | uploaders and owners | Upload, edit and delete posts. |
| `/journalism/access` | owners | Add or remove uploader emails; remove unused files. |

People sign in with Google. Signing in proves who they are; whether they may post is checked on the server on every request against two lists, so nothing has to be redeployed when the team changes:

- **Owners** are the emails in the `OWNER_EMAILS` environment variable (the Director of Technology and curingwithcare@gmail.com). Owners can post and can change the uploader list.
- **Uploaders** are the emails owners add on `/journalism/access`, stored in Redis. Uploaders can post, edit and delete.

Anyone else who signs in sees "You don't have upload access. Ask the Director of Technology."

### Admin guide (plain English)

**Adding someone who can post.** Sign in at `/journalism/access` with an owner account, type their Google email, click Add. They can post immediately.

**Removing someone.** Same page, click Remove next to their email. Their posts stay up; they just can't sign in to post any more.

**When the journalism lead graduates.** Add the new lead's Google email, remove the old lead's, and send the new lead the link `curingwithcare.org/journalism/manage`. That is the whole handoff. No code, no GitHub, no Vercel.

**Changing who the owners are.** Edit `OWNER_EMAILS` in Vercel (Project → Settings → Environment Variables) and redeploy. Keep curingwithcare@gmail.com on it so the organization never loses access when an officer leaves.

**If a post won't upload.** The form says why (wrong type, over 15 MB, or no access). If it says the upload couldn't start, the person's email was probably removed from the list; check `/journalism/access`.

**Pictures on the cards.** PNG and JPG posts show the image itself, sized down. For a PDF the browser draws the first page when the file is picked (pdf.js, bundled with the site, no CDN) and uploads it with the post as a small JPEG under `journalism/thumbs/`; its URL is stored on the post as `thumbnail`. The server checks thumbnails the same way as files: our store, that folder, JPEG only, at most 400 KB. Word files show an icon. A post whose preview could not be drawn, or that predates thumbnails, shows the PDF icon.

**Unused files.** If someone uploads a file and closes the tab before saving, the file (and a PDF's thumbnail) stays in storage. The same happens if deleting a post succeeds but removing its files from storage fails (the post is still taken down; the file is logged and left behind). "Remove unused files" on `/journalism/access` deletes anything over an hour old in either folder that no post uses.

### One-time setup (Director of Technology)

1. **Google sign-in.** In [Google Cloud Console](https://console.cloud.google.com/), signed in as curingwithcare@gmail.com, create a project (or reuse one). Under *APIs & Services → OAuth consent screen* choose **External**, fill in the app name "Curing with Care" and the support email, add no extra scopes (only openid, email and profile are used), and **publish the app** so its status is *In production*; do not add test users. Then under *Credentials → Create credentials → OAuth client ID*, type *Web application*, add these **Authorized redirect URIs**:
   - `http://localhost:3000/api/auth/callback/google`
   - `https://curingwithcare.org/api/auth/callback/google`
   - `https://www.curingwithcare.org/api/auth/callback/google`
   - `https://curing-with-care-website-hazel.vercel.app/api/auth/callback/google`
   - one per preview branch you want to test on. Vercel shortens long branch aliases, so read the real one off a finished preview (`vercel inspect <deployment url>` lists it under *Aliases*); for this branch it is `https://curing-with-care-website-git-feature-jo-7006c4-curing-with-care.vercel.app/api/auth/callback/google`

   Copy the client ID and secret into `AUTH_GOOGLE_ID` and `AUTH_GOOGLE_SECRET`.
2. **Blob store.** In Vercel, *Storage → Create Database → Blob*. Name it `journalism-files`, set access to **Public**, tick **Add a read-write token environment variable**, and when connecting it to the project include **Development** as well as Production and Preview. That adds `BLOB_READ_WRITE_TOKEN`. (It is not added automatically if you skip that box.)
3. **Redis.** In Vercel, *Storage → Create Database → Upstash → Redis*, free plan, region `iad1` (same as the functions). Connect it to the project for all environments. That adds `KV_REST_API_URL` and `KV_REST_API_TOKEN` (and a few others we don't use).
4. **The rest of the env vars**, in *Project → Settings → Environment Variables*, for Production, Preview and Development:
   - `AUTH_SECRET`: any long random string (`openssl rand -base64 32`).
   - `OWNER_EMAILS`: `curingwithcare@gmail.com,your@email` (comma-separated, no spaces needed).
   - `CRON_SECRET`: another random string. Vercel sends it with the daily cron request; the keepalive route refuses to run until it is set.
   Previews share the production store, database and owner list, so a branch preview edits the real posts. Test with a throwaway post and delete it after. If that ever becomes a problem, create a second Blob store and Redis database and attach them to Preview only.
5. **Locally**, run `vercel env pull .env.local` (or copy the values into `.env.local` by hand) and `npm run dev`.
6. Redeploy once so the new variables apply. Then sign in at `/journalism/access` and add the first uploader.

### Before merging a change to this feature

- [ ] Google OAuth client exists in a Google Cloud project owned by curingwithcare@gmail.com, consent screen is *In production* with only openid, email and profile, and no test users.
- [ ] Blob store is **Public**, created with "Add a read-write token environment variable" ticked, connected to Production, Preview **and Development**.
- [ ] Upstash Redis is installed from the Vercel Marketplace and connected to all environments.
- [ ] `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `OWNER_EMAILS` and `CRON_SECRET` are set for Production, Preview and Development, and the branch preview has been redeployed since.
- [ ] On the branch preview, with the Director of Journalism's real Google account on the uploader list: upload a PDF, view it, edit its title, replace its file, delete it; then as an owner add and remove an uploader email on `/journalism/access`.
- [ ] On that preview, open the browser console during an upload and confirm no Content-Security-Policy errors (uploads go to `vercel.com/api/blob`; the policy is in `next.config.mjs`).

`vercel.json` schedules `/api/journalism/keepalive` once a day so the free Redis database is never archived for being idle. The public `/journalism` page is built statically and rebuilt on demand after every change; if Redis is unreachable during a build, the build fails on purpose instead of publishing an empty page.

## Deployment

Vercel builds the site from GitHub (`curingwithcare-org/CuringWithCareWebsite`). Every push to `main` deploys production, and every other branch gets a preview URL on its pull request. The environment variables above must exist in Vercel for the build to succeed.

## Contributing

1. Branch from `main`.
2. Make the change and check it with `npm run dev`.
3. Run `npm run lint` and `npm run build`.
4. Open a pull request with a short description of what changed and why.

Do not push to `main` directly.

## Contact

Website questions go to the CARE technology team at curingwithcare@gmail.com.
