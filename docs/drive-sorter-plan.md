# Google Drive auto-sorter: design plan

Status: proposal, nothing built yet. Owner: Director of Technology.

## The problem

The CARE Drive folder collects files from dozens of chapter heads, directors and
interns: meeting notes, event photos, flyers, spreadsheets, forms. Most land in the
root or in someone's personal "CARE stuff" folder and are never filed. Finding last
year's Pink Out flyer means asking around.

## What the sorter does

A small script, run by the Director of Technology (not by a server that runs forever),
that looks at files in a few "inbox" folders and moves each one into the right place
in the Drive according to written rules. It never deletes anything, never edits a
file's contents, and never touches files outside the folders it is told to watch.

Three principles, in order:

1. **Dry run first, always.** The first run of any rule set only prints what it would
   do. A move happens only when the person running it reads that list and re-runs with
   `--apply`.
2. **Nothing is deleted.** The sorter only moves files. A file it cannot place stays
   where it is. A file that looks like junk (empty, duplicate, a stray `.DS_Store`) is
   moved into a `_Trash candidates` folder inside the Drive, never to Google's trash and
   never deleted. A person empties that folder by hand.
3. **Every move is logged** to a Google Sheet (date, file, from, to, rule that matched,
   who ran it) so anything can be found and put back.

## Where it runs

A Node script in this repo under `scripts/drive-sorter/`, run from a laptop with
`node scripts/drive-sorter/sort.mjs`. No Vercel function, no cron, no always-on token.
Reasons: the Drive API needs a credential that can move files, and the safest place
for that credential is a director's own machine, used while they watch the output.
If it proves useful, a scheduled run can come later.

## Access and scopes

- Authenticate as a **person**, not a service account: OAuth with the
  `curingwithcare@gmail.com` account (or a director's account that has edit access to
  the CARE folder). A service account would need Drive sharing to be
  reorganised and would own moved files in odd ways.
- Scopes, smallest first:
  - `https://www.googleapis.com/auth/drive.metadata.readonly` for the dry run (lists
    files and folders, reads names, types, owners, dates).
  - `https://www.googleapis.com/auth/drive` only for `--apply`, because moving a file
    between folders is a `files.update` with `addParents`/`removeParents`. There is no
    narrower scope that allows a move. The script requests this scope only when
    `--apply` is passed, so a dry run never holds a write token.
  - `https://www.googleapis.com/auth/spreadsheets` for the log sheet.
- The OAuth client lives in the same Google Cloud project as the Journalism sign-in
  (owned by `curingwithcare@gmail.com`), as a **Desktop** client. The refresh token is
  stored in `~/.care-drive-sorter/token.json` on the director's machine, never in the
  repo. Add that path to the README's handoff notes so a new director knows to create
  their own.

## Which Drive

`curingwithcare@gmail.com` is a consumer Google account, and consumer accounts cannot
create Shared Drives (those need Google Workspace, which CARE could get at no cost
through Google Workspace for Nonprofits). So the plan assumes a regular **My Drive
folder** named `CARE`, owned by `curingwithcare@gmail.com` and shared with the board
with edit access. Everything below is relative to that folder.

If CARE later moves to Workspace and a Shared Drive, the rules and layout stay the
same; the only code change is passing `supportsAllDrives=true` (and
`includeItemsFromAllDrives=true` on list calls) to every Drive API request. Those
flags are not needed, and should not be added, while the files live in My Drive.

## Folder layout the sorter files into

```
CARE/                     <- My Drive folder, shared with the board
  00 Inbox/                 <- watched. Anything dropped here gets sorted.
  01 Branches/<Branch name>/<School>/      events, photos, chapter paperwork
  02 Events/<Year>/<Event slug>/           photos and flyers for one event
  03 Journalism/<Year>/                    drafts and published pieces
  04 Research/<Year>/                      competition entries, rubrics
  05 Admin/
     Board/                                minutes, bylaws, 501(c)(3) paperwork
     Finance/                              receipts, statements (never moved out)
     Forms/                                blank templates
  06 Media kit/                            logos, brand assets
  _Trash candidates/                       empty/duplicate files, reviewed by hand
  _Unsorted/                               files no rule matched, with a note
```

Branch and school names come from `data/chapters.js` in this repo, so the folder
names match the website. The sorter creates a missing folder on `--apply` only after
listing it in the dry run.

## Sorting rules

Rules live in `scripts/drive-sorter/rules.json`, one object per rule, matched **in
order**; the first match wins. Each rule has a `match` and a `to`.

| Rule | match | to |
|---|---|---|
| Finance stays put | path already under `05 Admin/Finance` | (skip, never move) |
| Board docs | name contains `minutes`, `agenda`, `bylaws`, `990`, `board` and owner is a board member | `05 Admin/Board/` |
| Event photo batches | folder of 3+ images, or image whose name or parent names a branch or school from `data/chapters.js` | `02 Events/<year from EXIF or modified date>/<slugified folder name>/`, with a copy of the folder link filed under the branch in `01 Branches/` |
| Flyers and posters | PDF/PNG/JPG with `flyer`, `poster`, `pink out`, `relay` in the name | `02 Events/<year>/<slug>/` |
| Journalism | Google Doc or DOCX/PDF with `article`, `interview`, `journalism`, `story` in the name, or owner on the journalism team list | `03 Journalism/<year>/` |
| Research | `research`, `competition`, `rubric`, `abstract`, `caac` in the name | `04 Research/<year>/` |
| Chapter paperwork | `application`, `advisor`, `charter`, `roster` plus a school name | `01 Branches/<branch>/<school>/` |
| Logos and brand files | SVG/AI/EPS, or `logo`, `brand`, `wordmark` in the name | `06 Media kit/` |
| Blank templates | name starts with `TEMPLATE` or `Template -` | `05 Admin/Forms/` |
| Junk candidates | 0-byte files, `.DS_Store`, `Thumbs.db`, exact-duplicate content (same MD5 as a file already filed) | `_Trash candidates/` |
| Everything else | | `_Unsorted/`, and the log notes which rule came closest |

Guard rails that apply before any rule:

- Only files whose **current parent is a watched inbox** (`00 Inbox` and any folder
  listed in `rules.json` under `watch`) are considered. Nothing already filed is moved
  by a later rule change unless `--rescan <folder>` is passed on purpose.
- Files modified in the **last 24 hours are skipped** so someone's half-finished upload
  is not moved from under them.
- Google-native files that are **shared with a link** are moved but their sharing is
  not changed. The sorter never changes permissions.
- A file matched by two rules with different destinations is left in place and
  reported as "ambiguous", not moved.
- A single run moves at most 200 files; above that it stops and asks for another run.

## Running it

```
node scripts/drive-sorter/sort.mjs            # dry run: prints the plan, writes nothing
node scripts/drive-sorter/sort.mjs --apply    # does the moves listed by the dry run
node scripts/drive-sorter/sort.mjs --undo <run id>   # puts every file from one run back
```

The dry run prints one line per file: `WOULD MOVE  "Pink Out flyer.pdf"  00 Inbox  ->
02 Events/2026/pink-out-game/  (rule: Flyers and posters)` and a summary count per
destination. `--apply` reuses the plan it just printed (stored as JSON next to the
token) so what you approved is exactly what runs. `--undo` reads the log sheet for
that run id and reverses each move.

## Setup steps

1. In the Google Cloud project owned by `curingwithcare@gmail.com`, enable the Drive
   API and Sheets API, create an OAuth client of type **Desktop app**, download the
   client JSON to `~/.care-drive-sorter/client.json`. Set the OAuth consent screen's
   publishing status to **In production**, as the Journalism client is. Do not leave
   it in Testing: Google expires the refresh tokens of a Testing-mode app after 7
   days, so the sorter would ask for consent again every week. Because the `drive`
   scope is restricted and the app is unverified, Google shows an "unverified app"
   warning on the consent screen; click Advanced and continue. That is acceptable for
   an internal tool used by a few directors, and verification is not worth pursuing.
2. Create the folder skeleton above inside the CARE folder (the sorter can also create it
   from `--init`, after a dry run shows the list).
3. Create the log sheet `CARE Drive sorter log` and put its id in `rules.json`.
4. `npm install googleapis` inside `scripts/drive-sorter/` (its own `package.json`, so
   the website's dependencies do not change).
5. First run: `node sort.mjs` opens the browser once for consent, then prints the plan.
   Read it. Fix rules. Repeat until the plan looks right. Then `--apply`.
6. Add a line to the README handoff section: where the token lives, how to revoke it
   (Google Account → Security → Third-party access) when a director leaves.

## Not in scope, on purpose

- No deletion of any kind, ever, not even emptying `_Trash candidates`.
- No renaming of files. Names are how people recognise their work.
- No changes to sharing or ownership.
- No OCR or AI classification. Rules are plain string and type matches a student can
  read and edit. If a rule needs to be smarter, add a keyword.
- No continuous running. A director runs it when the inbox fills up, reads the plan,
  applies it.

## Open questions for Rishabh

- Which folders count as inboxes beyond `00 Inbox`? (Each director's personal CARE
  folder, if they want it watched, needs their OK.)
- Is the Finance folder the only "never move" area, or should Board be too?
- Who, besides the Director of Technology, should be able to run `--apply`?
