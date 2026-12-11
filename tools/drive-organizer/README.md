# CARE Drive organizer

A small Google Apps Script that keeps the CARE Google Drive tidy. It lives inside the
`curingwithcare@gmail.com` account, wakes up once an hour, looks at everything people have
dropped into the **00 Inbox** folder, and files each item under the department or chapter it
belongs to. It can also migrate the old Drive into the new structure, once, in batches.

It is organized **by owner** (which department or chapter a file belongs to), not by what
kind of file it is. That is what the Director of Administration asked for.

What it never does: delete, trash, rename, or change who can see a file. It only moves
things, it logs every move to a Google Sheet, and every move can be undone.

Files in this folder:

| File | What it is |
|---|---|
| `config.gs` | Every setting a non-coder edits: departments, chapters, aliases, keywords, email map |
| `matcher.gs` | The matching rules. Pure logic, no Google calls, tested with node |
| `Code.gs` | The functions you run in Apps Script: setup, sort, migrate, undo, trigger |
| `appsscript.json` | The project manifest: V8 runtime, Drive API, permission scopes |
| `test/` | Node tests for the matching rules, and for setup against a fake Drive, plus a sample dry run. `npm run drive-organizer:test` |

## The folder structure it creates

```
CARE/                            the one My Drive folder, shared with the board
  00 Inbox/                      drop anything here; it is sorted within the hour
  _Unsorted/                     the script could not decide; a person files these
  Departments/
    <each department>/           Meeting Notes, Projects, Templates, Archive
  Branches & Chapters/
    <each branch>/
      <each chapter>/            Photos & Flyers, Paperwork, and a shortcut to the
                                 Branch-wide updates sheet (once its URL is set)
  Miscellaneous/
    Brand & Logos/  Org Documents/  Competitions/  Past Years/
```

Departments: Operations, Marketing, Finance, Tech, Administration, Chapter Relations,
Outreach, Journalism, Research & Development, Sponsorships. Branches and chapters come from
`CHAPTERS` in `config.gs`.

Chapter folders are deliberately small. The Director of Chapters already tracks meetings,
events and fundraisers in the **"Branch-wide updates 26-27"** Google Sheet, and quarterly
meeting notes live under `Departments/Operations`. A chapter folder is for the files that do
not fit in a sheet: photos and flyers, and paperwork (rosters, applications, charters,
advisor agreements). `BRANCH_UPDATES_SHEET_URL` in `config.gs` holds that sheet's link, and
`setupStructure` drops a shortcut named **"Log meetings, events and fundraisers here"** into
every chapter folder, pointing at it. Quarterly check-ins ("QMs") are run by Operations, so
any file about one goes to `Departments/Operations/Meeting Notes`, even when it names a
chapter.

## How a file gets sorted

For each item in **00 Inbox** that has not been changed in the last 15 minutes:

1. **Safety check.** If the name contains `password`, `passwd`, `login`, `credential`,
   `secret`, `api key`, `token`, `ssn` or `bank`, it is never moved. It is listed on the
   **Sensitive** tab of the log so a person can decide what to do with it.
2. **Overrides.** `check-in`, `check in`, `quarterly`, `QM` or `QMs` in the name means
   `Departments/Operations/Meeting Notes`, whatever else the name says. (`OVERRIDE_RULES` in
   `config.gs`; this is the only one so far.)
3. **Chapter.** A chapter name or alias in the file name wins ("NA Pink Out photos" goes to
   North Allegheny). Two different chapters in one name means `_Unsorted`.
4. **Department.** Otherwise a department keyword ("budget" means Finance). Two
   departments means `_Unsorted`.
5. **Miscellaneous.** Otherwise words like "logo" or "bylaws".
6. **Uploader.** Otherwise, if the uploader's email is in `EMAIL_MAP`, their department or
   chapter.
7. Otherwise `_Unsorted`.

Then a **subfolder** is picked from words in the name. For a chapter: photo, flyer, poster
or event go to Photos & Flyers; roster, application, charter, advisor, waiver or form go to
Paperwork. For a department: minutes, agenda or meeting go to Meeting Notes, template to
Templates, project or plan to Projects, archive or old to Archive. No such word means the
department or chapter folder itself. A chapter file about a meeting or fundraiser lands in
the chapter's own folder; those things are logged in the Branch-wide updates sheet, so they
have no subfolder on purpose. Check-in files never reach a chapter: see the override above.

Words match **whole words only**, in any case, and hyphens, underscores and dots count as
spaces. So "DE" matches `DE minutes.pdf` and `pink-out_DE.jpg` but not `design.pdf`, and
"NA" does not match `final.docx`. A folder dropped in the inbox is matched on its name and
moved whole, so a set of photos stays together.

## Setup in 10 steps

You need the password for `curingwithcare@gmail.com`. Nothing is installed on your computer.

1. Signed in as `curingwithcare@gmail.com`, open <https://script.google.com>, click **New
   project**, and name it `CARE Drive organizer` (click "Untitled project" at the top).
2. Click the gear (**Project Settings**) and tick **Show "appsscript.json" manifest file in
   editor**. Go back to the editor (the `<>` icon).
3. Click `appsscript.json`, select everything in it, and paste in the contents of this
   folder's `appsscript.json`.
4. Click `Code.gs`, select everything, and paste in this folder's `Code.gs`. Then click the
   **+** next to Files, choose **Script**, name it `config` and paste in `config.gs`. Do the
   same for `matcher`. Press Ctrl+S (Cmd+S) to save all three.
5. In `config.gs`, check the `CHAPTERS` list against the Director of Chapters' **"New All
   Members List 2026-2027"** spreadsheet. Fix any chapter that has opened or closed. Save.
6. In the toolbar, pick `checkConfig` from the function dropdown and click **Run**. The first
   run asks for permission: click **Review permissions**, choose the CARE account, click
   **Advanced**, then **Go to CARE Drive organizer (unsafe)** (it says unsafe because Google
   has not reviewed it; it is our own script), then **Allow**. The Execution log at the
   bottom should say `config OK`.
7. Run `dry_printTree` to see the planned tree as an indented outline (147 folders and the 24
   sheet shortcuts); this makes no Drive calls and is handy to paste into a message to the
   board. Then run `dry_setupStructure`. On a fresh account its log lists every one of those
   folders as WOULD CREATE and ends with "147 folder(s) would be created, 0 already there".
   Nothing is created yet. Read it.
8. Run `apply_setupStructure`. It creates the `CARE` folder in My Drive and the whole tree
   inside it, plus the log spreadsheet **CARE Drive organizer log**. If it stops early with
   "time budget reached", run it again; it never duplicates a folder. It also puts the
   "Log meetings, events and fundraisers here" shortcut (to the sheet named in
   `BRANCH_UPDATES_SHEET_URL`) into every chapter folder; rerunning only adds missing ones.
9. In Google Drive, share the **CARE** folder with the board as Editors. Share **only the
   root folder**, nothing inside it, so every file inside has the same access. Send the board
   the "How to file things" paragraph at the end of this page.
10. Run `install_hourly_DryRun`. For a week the script logs what it *would* do every hour
    without moving anything. When the log looks right, run `install_hourly_ForReal`. Done.

Steps 1 to 4 take about ten minutes.

## Dry run, log, apply, undo

**Everything is a dry run unless you say otherwise.** The `dry_` functions and the plain
functions with no argument (`sortInbox()`, `migrateExisting(id)`, `undoRun(id)`) move
nothing. Only the `apply_` functions, or passing `false` as the dryRun argument, move files.

**Dry run.** Run `dry_sortInbox`. The Execution log prints one line per item:

```
WOULD MOVE "NA Pink Out photos 2026.zip"  00 Inbox -> Branches & Chapters/Pittsburgh, PA/North Allegheny/Photos & Flyers  (chapter "North Allegheny" via "NA"; subfolder "Photos & Flyers" via "photos")
SENSITIVE, SKIPPED "Instagram login info.txt"  (sensitive word "login" in name: never moved)
NEEDS OWNER (someone@gmail.com) "Old flyer.pdf"  -> Departments/Marketing
```

and ends with a summary and the link to the log sheet.

**Reading the log.** The spreadsheet **CARE Drive organizer log** sits inside the CARE
folder and has four tabs:

- **Log**: one row per item per run: timestamp, run id, function, kind (file/folder), item
  id, name, link, from, to (names and folder ids), the rule that matched, dry run yes/no,
  result (`would move`, `moved`, `skipped`, `sensitive, skipped`, `needs owner to move`,
  `error`) and a note. Filter the Result column to see what actually moved.
- **Needs owner**: files this account cannot move, with the owner's email, where the file
  is and where it should go. See "Files the CARE account does not own" below.
- **Sensitive**: files skipped by the safety check, with the word found and where the file
  would otherwise have gone.
- **Runs**: one row per run with counts and why it stopped.

**Apply.** Run `apply_sortInbox` once by hand, check the Log tab, then leave it to the hourly
trigger. The trigger runs `sortInbox(false)` every hour and writes to the same log.

**Undo.** Copy a run id from the Log tab's "Run id" column (for example
`20261215-140302-k3f9`). In `config.gs` set `UNDO_RUN_ID = 'that id'` and save. Run
`dry_undoRun` to see what would move back, then `apply_undoRun`. It moves every file that
run moved back to where it came from, skipping any file that has since been moved by a
person. The undo is itself logged under a new run id, so it can be undone too.

**Migrating the old Drive.** Copy the old folder's id from its URL
(`drive.google.com/drive/folders/THIS-PART`). In `config.gs` set
`MIGRATE_SOURCE_FOLDER_ID` to it and save. Run `dry_migrateExisting`, read the log, fix
aliases or keywords in `config.gs`, repeat until it looks right, then `apply_migrateExisting`.
Each run moves at most 200 files and then stops; run it again until the summary says
`finished`. It moves files only. Old folders are left in place, empty, for a person to review
and remove by hand. The script never deletes a folder. Files whose destination is the folder
they are already in are skipped.

**If two runs overlap** (you click Run while the hourly trigger is running), the second one
prints "Another run is in progress" and does nothing.

## Files the CARE account does not own

A file someone else uploads to the CARE Drive stays **owned by them**. The CARE account can
still move it as long as the file sits in a folder CARE owns, which is why the inbox works
for everyone. Three things follow from this:

- **If an officer deletes their Google account, their files go with it**, even the ones
  sitting in the CARE Drive. For anything important (bylaws, financial records, the master
  member list, logos), make a copy that the CARE account owns: open the file while signed in
  as `curingwithcare@gmail.com` and use **File > Make a copy** into the right folder, or
  create such documents from the CARE account in the first place.
- **Moving a file changes who can see it.** A file takes the sharing of the folder it is in.
  When the migration moves a file from someone's personal folder into the CARE tree, the
  board gains access to it, and people who only had access through the old folder lose it.
  This is why only the CARE root folder should be shared: then every move inside the tree
  keeps the same access. Say this to anyone whose old folder you migrate.
- **Some files cannot be moved by this account**: files in folders CARE does not own, or
  files whose owner has restricted them. Drive refuses the move. The script does not fail; it
  logs the file on the **Needs owner** tab with the owner's email. Run `needsOwnerSummary`
  to print how many files each person needs to move, then ask them to drag their files into
  **00 Inbox** (or straight into the right folder). The script sorts them from there.

## Adding a department, chapter, keyword or person

All of this is in `config.gs`. Edit it in the Apps Script editor, save, and run
`checkConfig`; it reports duplicates and typos in plain English. Folders for a new department
or chapter are created the next time `apply_setupStructure` runs (or on the fly, the first
time a file is filed there).

- **A department:** add a line to `DEPARTMENTS`:
  `{ name: 'Grants', keywords: ['grant', 'grants'] },`. Keywords are whole words or phrases
  that mean "this file belongs to that department". Keep them to words that name the
  department, not kinds of documents. A keyword must not appear in two departments.
- **A chapter:** add a line to `CHAPTERS` with its branch (the folder under Branches &
  Chapters), its name, and the ways people write it in file names:
  `{ branch: 'Seattle, WA', name: 'Example High School', aliases: ['Example', 'EHS'] },`.
  An alias under 3 letters (like `DE`) only matches when it stands alone in the name.
  Each alias may belong to one chapter only.
- **A chapter that closes:** remove its line. Its folder stays in Drive; move it by hand into
  `Miscellaneous/Past Years` if you like. The script never deletes folders.
- **A keyword for a subfolder** (for example "slides" should go to Meeting Notes): add it to
  the matching entry in `SUBFOLDER_RULES`. A rule says which chapter subfolder and which
  department subfolder it picks; `null` on one side means the file stays in that kind of
  folder's root.
- **A rule that beats everything** (like check-ins going to Operations): add an entry to
  `OVERRIDE_RULES` with a label, its keywords and the folder path, for example
  `{ label: 'audit', keywords: ['audit'], path: ['Departments', 'Finance', 'Archive'] }`.
  `checkConfig` makes sure the path is a real folder in the tree.
- **The Branch-wide updates sheet moves or is renamed:** update `BRANCH_UPDATES_SHEET_URL`
  and run `apply_setupStructure`. Existing shortcuts keep working because they point at the
  file, not the URL; a chapter folder that already has one is left alone.
- **A person:** add their Google account email to `EMAIL_MAP` with the exact name of their
  department or chapter: `'name@gmail.com': 'Marketing',`. It is only used when the file name
  itself says nothing.
- **A sensitive word:** add it to `SENSITIVE_WORDS`. It matches anywhere in the name.

After changing `config.gs`, also update the copy in this repo (`tools/drive-organizer/`) so
the two stay the same. Run `npm run drive-organizer:test` here; the tests read `config.gs`
directly and catch a broken list.

## Handing off to the next Director of Technology or Administration

Nothing to hand over but the account. The script, its trigger, its settings and its log all
live inside `curingwithcare@gmail.com`, so whoever has that login has the organizer. For the
new director:

1. Sign in as `curingwithcare@gmail.com` and open <https://script.google.com>. The project is
   **CARE Drive organizer**. The **Triggers** page (clock icon) shows the hourly trigger and
   its recent runs; the **Executions** page shows every run and its log.
2. The log spreadsheet is **CARE Drive organizer log**, inside the CARE folder.
3. The code in Drive should match `tools/drive-organizer/` in the website repo. If someone
   edited only one side, copy it to the other.
4. Read `config.gs` once a semester against the "New All Members List" and update
   `CHAPTERS`.
5. If the CARE account's password changes, nothing else changes: the script runs as the
   account, not as a person.
6. To pause everything, run `removeTrigger`. To stop for good, also delete the Apps Script
   project (Drive files are untouched).

Script properties (gear icon > Script properties) hold two ids the script remembers:
`CARE_ROOT_FOLDER_ID` and `CARE_LOG_SPREADSHEET_ID`. Delete them only if you rebuild the tree
from scratch; the script finds the folders again by name.

**Optional, for developers: clasp.** [clasp](https://github.com/google/clasp) pushes these
files from the repo instead of pasting. `npm i -g @google/clasp`, `clasp login` as the CARE
account, then in `tools/drive-organizer/` run `clasp clone <script id>` once (the id is in
Project Settings) and `clasp push` after each change. Do not commit the `.clasp.json` it
creates with the script id, nor `.clasprc.json`. Pasting works just as well.

## Limits worth knowing

A free Google account allows an Apps Script run to last 6 minutes and triggered runs to use
90 minutes a day in total. The hourly inbox run takes seconds. `setupStructure` and
`migrateExisting` watch the clock and stop cleanly at 5 minutes with "time budget reached";
run them again to continue. The CARE account is a consumer account, so there is no Shared
Drive; everything is a normal My Drive folder.

## How to file things (send this to the board)

> Our Google Drive is now organized by who owns the work: **Departments** (one folder per
> department), **Branches & Chapters** (one folder per branch, then per chapter), and
> **Miscellaneous** (logos, org documents, competitions, past years). Each chapter folder
> has just **Photos & Flyers** and **Paperwork** (rosters, applications, official
> documents); meetings, events and fundraisers are logged in the "Branch-wide updates
> 26-27" sheet, which has a shortcut in every chapter folder, and quarterly check-in files
> go to Operations. To file something, either put
> it straight into the right folder, or drop it into **00 Inbox** with the chapter or
> department in the file name and a word for what it is, like `NA Pink Out photos 2026.zip`,
> `Seneca Valley roster 2026-27.csv`, or `Finance budget FY26.xlsx`. Within the hour it is
> moved to the right place, and anything the script cannot place goes to **_Unsorted** for a
> person to file. Nothing is ever deleted or renamed. Please never put passwords, logins or
> bank details in a file name or in the shared Drive at all; such files are left alone and
> flagged. Note that files you upload stay owned by you, so if you leave CARE and close your
> Google account, they disappear; for anything important, make a copy from the CARE
> account.
