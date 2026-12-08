# Autonomous run report, 7 December 2026

Everything below was done on branches off `main` with pull requests. Nothing was merged, nothing was pushed to `main`, no remote branch was deleted, no GitHub, Vercel, domain or DNS setting was changed, nothing was bought, Supabase was not touched, no email or message was sent. No secrets are committed: `.env.local`, the minted test cookies and the local Redis stand-in live only in the worktree and the session scratchpad. Every PR went through three reviewer subagents (requirements, security, quality) before it was opened, and every blocking finding was fixed before the PR.

**This file belongs to the Journalism branch only so the report travels with the work. Delete it before merging PR 15.**

## Tasks

| # | Task | Status | PR |
|---|------|--------|----|
| 1 | Journalism uploads | **Done, draft** (needs real credentials) | [#15](https://github.com/curingwithcare-org/CuringWithCareWebsite/pull/15) |
| 2 | Next.js security bump to 16.5.1 | **Done** | [#12](https://github.com/curingwithcare-org/CuringWithCareWebsite/pull/12) |
| 3 | Homepage stats and headline | **Done** | [#13](https://github.com/curingwithcare-org/CuringWithCareWebsite/pull/13) |
| 4 | Chapter list cleanup | **Done, draft** (Director of Chapters to confirm) | [#14](https://github.com/curingwithcare-org/CuringWithCareWebsite/pull/14) |
| 5 | Chapter logo grid | **Done, draft** | [#18](https://github.com/curingwithcare-org/CuringWithCareWebsite/pull/18) |
| 6 | Past events by branch | **Done, draft** (smaller than planned, see below) | [#16](https://github.com/curingwithcare-org/CuringWithCareWebsite/pull/16) |
| 7 | Drive sorter plan | **Done** | [#17](https://github.com/curingwithcare-org/CuringWithCareWebsite/pull/17) |

Vercel preview deploys: PRs 12, 13, 14, 16, 17 and 18 built and deployed. PR 15 fails on purpose until Redis and the other env vars exist (the build log says "Redis is not configured").

### 1. Journalism uploads (PR 15, draft)

What it does: `/journalism` (public grid, newest first, View/Download, friendly empty state), `/journalism/manage` (Google sign-in; upload, edit, delete for people on the list; everyone else sees exactly "You don't have upload access. Ask the Director of Technology."), `/journalism/access` (owners add and remove uploader emails, no redeploy). Blog links gone; `/blog` redirects to `/journalism`.

Done this run on top of the earlier commits: the four items you listed (logical commits; `.gitignore` covers `.env.local` and `.env*` with `.env.example` allowed; temp scripts with secrets were never in the repo; `CRON_SECRET` in `.env.example` and README; blob `del()` failure is logged and leaves the file for cleanup while the record is still deleted, documented in README; README "Before merge" checklist), and the fixes from the reviewers:

- **Blocking, fixed:** the CSP `connect-src` entry for the Blob API lacked a trailing slash. A CSP path without one must match exactly, and the Blob client calls `/api/blob/` and `/api/blob/mpu`, so every upload would have been blocked on the preview. Now `https://vercel.com/api/blob/`; the unused `*.blob.vercel-storage.com` entry is gone.
- **Blocking, fixed:** the public page received whole post records as props, so the HTML of `/journalism` carried every uploader's email address. It now receives only what the cards show.
- Also: API routes reject cross-site requests (Sec-Fetch-Site/Origin) on top of the SameSite cookie; the uploaded-file check pins the Blob host to our own store; the token handler re-checks the role itself; keepalive refuses to run when `CRON_SECRET` is missing and compares in constant time; team pages are `noindex`; a non-listed person sees the exact no-access sentence on `/access` too; descriptions keep line breaks; danger colours are theme tokens; small accessibility fixes.

Verified locally with a Redis stand-in and minted cookies: 401 signed out; 403 with the exact sentence for a stranger and for a removed uploader; owner adds ` Lead@Example.com ` and it is stored lowercase and allowed; uploader cannot read the list or run cleanup; forged file URL rejected; cross-site POST 403; keepalive 401/500/200; public HTML has no emails. Lint and `next build` pass.

### 2. Next.js 16.5.1 (PR 12)

`next` and `eslint-config-next` `^16.3.6` to `^16.5.1`. No code changes needed; lint and build pass; `npm audit --omit=dev` is clean. The remaining audit entries are dev-only (ESLint toolchain) and not shipped. The lockfile also refreshed `sharp` 0.35.5 to 0.35.6 in range.

### 3. Homepage stats and headline (PR 13)

Finding: after PR 11 every number already comes from `data/stats.js` (45 / 1K+ / $45K+) through `chapterStats()`; nothing on `main` still said "28 chapters" (that was the pre-PR-11 deploy). So the change is copy: new hero headline "Students taking on cancer, one school at a time." with a lead that keeps the live numbers; the chapters tile shows **45+** like its neighbours; the Start a Branch meta description no longer says "45 students".

### 4. Chapter list (PR 14, draft)

Removed Robbinsville HS, Hunterdon Central Regional HS, Archmere Academy, Roanoke HS. The New Jersey and Roanoke branches became empty, so they and their `/branches/<slug>` pages are removed; the old URLs redirect to `/branches`. Not changed because there was nothing to change: Seton LaSalle and GEMS New Millennium were never on the list (the Dubai chapter listed is GEMS Founders School Al Barsha, a different school, so it stays), Abbey Park HS was already listed as new, and there were no "regional directors" mentions anywhere. Side effects: 24 schools in 15 branches; "new this year" on About drops from 5 to 3; the headline 45 is unchanged.

### 5. Chapter logo grid (PR 18, draft)

On `/branches` under the hero: every chapter as a tile, A to Z; clicking opens a native `<dialog>` with school, branch, state, heads, three newest events for that branch, and links to the branch page and join section. One data file: `data/chapters.js` gains an optional `logo` field; with none set, every tile shows the CARE logo on a green tile with the school name. Checked in a browser at 375px and desktop. Placement reasoning is in the PR.

### 6. Past events by branch (PR 16, draft)

Finding: `main` already has the refactor (one `data/events.js` list, `/events` grouped and filterable by branch with `?branch=` deep links, branch pages show their events, Pittsburgh's six events intact). Rewriting it would have been churn. What was missing: a guard against typos and documentation. The PR adds `scripts/check-data.mjs`, run before every build and as `npm run check`, which fails with a plain message on a reused slug, a branch name not in the chapter list, a missing photo or size, a missing logo file, or an email/phone number in the chapter file; and a README "Events data format" section with a full example. 22 of 30 events still have `branch: null`; assigning them needs someone who knows which chapter ran each.

### 7. Drive sorter plan (PR 17)

`docs/drive-sorter-plan.md`: scopes (metadata read-only for dry runs, the full `drive` scope only on `--apply` since nothing narrower allows a move), folder layout tied to `data/chapters.js` names, ordered rules a student can edit, dry run first always, never delete (junk goes to a `_Trash candidates` folder, never Google's trash), every move logged to a sheet and reversible with `--undo`, setup steps, three open questions. Docs only, so no reviewer pass or build.

## Decisions I made on my own

1. **Auth.js route in `pages/api`, no `app/` directory.** A 40-line adapter at `pages/api/auth/[...nextauth].js` instead of a hybrid App Router folder; tested csrf, providers, session, sign-in redirect with PKCE, sign-out, 405.
2. **CSP trailing slash and no Blob wildcard.** See above; files open by navigation, which `connect-src` does not govern.
3. **Keepalive fails closed** when `CRON_SECRET` is unset (500 with a log line) rather than running open; a forgotten variable shows up in Vercel logs.
4. **Cross-site check on API routes** and **store-host pinning**: cheap, no behaviour change for real users.
5. **Headline copy.** Mine; swap it if you prefer something else. "support research" rather than "fund research" to stay accurate.
6. **"45+" in the stat tiles only**; prose keeps the plain number because "45+ chapters began the same way" reads oddly.
7. **Empty branches removed with temporary redirects** rather than left as empty cards; `permanent: false` because the closures are unconfirmed.
8. **Kept `chapters: 45` in `data/stats.js`** after removing four schools. The list (28, now 24) was already below 45, so 45 is the official number, not the listed one. Your call whether it is still right.
9. **Logo grid on `/branches`, not the homepage**, and a native `<dialog>` instead of a library.
10. **Events: validation script instead of a rewrite**, since the refactor exists. It chains into `prebuild`, so a bad data file fails the Vercel build instead of deploying.
11. **Reviewers on sonnet for the small PRs** (2, 3, 4, 6, 5) to save budget; the Journalism reviewers ran on the full model.
12. **Not done:** nothing about the `blog.curingwithcare.org` DNS record (never touch DNS); preview deploys share the production store and database (documented, not changed); no second Blob store or Redis for previews (would need you in Vercel).

## What needs you, Rishabh

Credentials and setup (PR 15, all in the README under "One-time setup"):

- Google OAuth client in the project owned by `curingwithcare@gmail.com`, consent screen External and **In production**, scopes only `openid email profile`, no test users; redirect URIs for localhost, `curingwithcare.org`, `www`, the `.vercel.app` domain and the branch preview.
- Blob store, access **Public**, "Add a read-write token environment variable" ticked, Development included.
- Upstash Redis via Storage, free plan, all environments.
- `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, `OWNER_EMAILS`, `CRON_SECRET` for Production, Preview and Development; then redeploy the branch.
- Then the test on the branch preview with Shruthi's real Google account (upload, view, edit, replace, delete; add and remove an uploader), with the browser console open for CSP errors.
- Replace the stand-in `.env.local` in the worktree with `vercel env pull` before local work.

Confirmations:

- Director of Chapters: the four removals, whether GEMS Founders School Al Barsha should also go, and whether 45 is still the right headline count (PR 14).
- You: the hero headline wording (PR 13); the logo grid placement and empty-logo look (PR 18); whether the events approach is what you wanted (PR 16); the three open questions at the end of the Drive plan (PR 17).
- Shruthi Rajeswaran's headshot: `public/team/shruthi.jpg` exists on `main` and `data/team.js` points at it. If that is a placeholder or the wrong photo, drop the real one in its place; no code change needed.

Merges: all seven PRs are yours to merge. Before merging PR 15, delete this `REPORT.md`.

Later: remove the `blog.curingwithcare.org` A record at Domain.com (it points at the dead Oracle server); nothing in the repo uses it.

## Recommended review and merge order

1. **#12 Next 16.5.1** first. Safe, small, and it changes the lockfile, so merging it first keeps the others' rebases simple.
2. **#13 Homepage** and **#17 Drive plan**: independent, merge any time.
3. **#16 Events check**: after you confirm the approach. Touches `package.json` scripts; merge before #15 to keep the conflict trivial (#15 removes the old `prebuild` image step; after both, `prebuild` should be just `node scripts/check-data.mjs`).
4. **#14 Chapter list**: after the Director of Chapters confirms.
5. **#18 Logo grid**: after #14 (one-line conflict in the `data/chapters.js` header comment if #14 goes first; if #18 goes first, #14 has the same one-line fix).
6. **#15 Journalism** last, once credentials exist and the preview test passes. It needs a rebase onto #12's lockfile (`npm install` after the rebase) and the `prebuild` line reconciled with #16. Delete `REPORT.md` in that rebase.
