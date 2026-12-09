# Google Drive organizer: design

Status: built on branch `feat/drive-organizer`, under `tools/drive-organizer/`. Owner:
Director of Technology, on behalf of the Director of Administration. Target: in use by late
December 2026.

This replaces the earlier proposal for a Node script run from a laptop that sorted files by
content type. The Director of Administration asked for the Drive to be organized **by
owner** (department or chapter) instead, and for sorting to keep happening after the
Director of Technology changes.

## The problem

The CARE Drive collects files from dozens of chapter heads, directors and interns: meeting
notes, event photos, flyers, spreadsheets, forms. Most land in the root or in someone's
personal "CARE stuff" folder and are never filed. Finding last year's Pink Out flyer means
asking around.

## What was decided

1. **A fresh structure, by owner.** Top level: `Departments`, `Branches & Chapters`,
   `Miscellaneous`, plus `00 Inbox` and `_Unsorted`. Each department gets Meeting Notes,
   Projects, Templates, Archive. Each chapter gets only Photos & Flyers and Paperwork,
   because the Director of Chapters already logs meetings, events and fundraisers in the
   "Branch-wide updates 26-27" sheet and quarterly meeting notes live under Operations; that
   sheet's URL is in `config.gs`, and setup drops a shortcut named "Log meetings, events and
   fundraisers here" into every chapter folder. Miscellaneous gets Brand & Logos, Org
   Documents, Competitions, Past Years. The old "care department folders" are not reused;
   their contents are migrated into the new tree.
2. **Google Apps Script inside `curingwithcare@gmail.com`, not a Node script.** It runs on an
   hourly time-driven trigger. There is no Google Cloud project to keep alive, no OAuth
   client, no token on anyone's laptop, and it survives officer handoff because it belongs
   to the account, not a person. The code is versioned in this repo under
   `tools/drive-organizer/` and pasted into script.google.com (or pushed with clasp).
3. **People can still file by hand.** The script only touches `00 Inbox` (hourly) and, on
   purpose and in batches, the folder you point `migrateExisting` at. Files put directly into
   the right folder are never moved.
4. **Dry run by default.** Every function moves nothing unless `dryRun=false` is passed
   explicitly. The hourly trigger can be installed in dry-run mode first and switched to real
   moves after a week of reading the log.

## Hard rules, enforced in code

- Never delete, trash, rename, or change sharing or ownership. The only Drive writes are
  `moveTo` and, in setup, `createFolder`.
- Log every move and every "would move" to the Google Sheet **CARE Drive organizer log**:
  timestamp, run id, file name and link, from and to (names and folder ids), rule matched,
  dry run yes/no, result. Four tabs: Log, Needs owner, Sensitive, Runs.
- Files or folders whose name contains `password`, `passwd`, `login`, `credential`,
  `secret`, `api key`, `token`, `ssn` or `bank` are never moved and are listed on the
  Sensitive tab.
- A file the script cannot place, or that matches two destinations, goes to `_Unsorted`.
  The script never guesses.
- A file changed in the last 15 minutes is left alone (someone may still be uploading).
- Every run can be reversed with `undoRun(runId)` from the log.
- At most 200 moves per migration run, and every run stops cleanly before Apps Script's
  6-minute limit.

## Matching rules

Order: sensitive check, overrides, chapter, department, Miscellaneous, uploader email,
`_Unsorted`. The one override so far: `check-in`, `check in`, `quarterly`, `QM` or `QMs` in
the name means `Departments/Operations/Meeting Notes`, even when the name also has a
chapter, because Operations runs the quarterly check-ins. Within a tier, two different
matches mean `_Unsorted`. A chapter match beats a department keyword, so "Marketing flyer
DE.pdf" is a Downingtown chapter file.

Keywords and aliases match **whole words only**, case-insensitive; hyphens, underscores
and dots in a name count as spaces. Aliases under three letters (`DE`, `NA`, `SV`, `SF`)
match only as standalone tokens, so `design.pdf` and `final.docx` never route to a chapter.
The subfolder is chosen by the first matching entry of `SUBFOLDER_RULES`: for chapters,
roster/application/charter/advisor to Paperwork and photo/flyer/poster/event to Photos &
Flyers; for departments, minutes/agenda/meeting to Meeting Notes, then templates, projects,
archive. No match means the department or chapter folder itself. Chapter files about
meetings, fundraisers or check-ins land in the chapter folder on purpose; those are logged
in the Branch-wide updates sheet.

All of these lists live in `config.gs` and are documented in the README. The matching code
in `matcher.gs` has no Google calls and is covered by node tests in `test/`, which load the
real `config.gs`, so a broken list fails the tests.

## File ownership: what Apps Script can and cannot move

Files uploaded by other people stay owned by them. Google's rule for `File.moveTo` is that
the account running the script must own the file **or have edit access to the file's
current parent folder**. Consequences:

- The inbox works for everyone. `00 Inbox` is owned by the CARE account, so it can move
  anything dropped there, whoever owns it.
- Migration will hit files CARE cannot move: files in folders CARE does not own (a
  director's personal folder shared as viewer) or files their owner has locked down. The
  Drive web UI silently creates a shortcut in that case; the script does not. It checks the
  Drive API's `ownedByMe` and `capabilities.canMoveItemWithinDrive` before each move and, if
  the move is not possible or fails, logs the file as **needs owner to move** with the
  owner's email. `needsOwnerSummary()` counts them per person so we can ask people to drag
  their own files into the inbox.
- A move changes inherited sharing. A file takes the sharing of its folder, so migrating a
  file from a private folder into the CARE tree gives the board access and removes access
  people had only through the old folder. Mitigation: share only the CARE root with the
  board, never individual subfolders, so moves within the tree never change access. This is
  stated in the README and in the note to the board.
- If an officer deletes their Google account, the files they own vanish from the CARE Drive.
  Important documents should exist as copies owned by the CARE account.

Ownership cannot be transferred between gmail.com accounts, so the script does not try.

## Rollout

1. Paste the three files into a new Apps Script project in the CARE account; run
   `checkConfig`, then `dry_setupStructure`, then `apply_setupStructure` (README, steps 1 to 8).
2. Share the CARE root folder with the board as Editors. Send the board the "How to file
   things" paragraph.
3. `install_hourly_DryRun` for a week. Read the Log tab, fix aliases and keywords.
4. `install_hourly_ForReal`.
5. Migration, one old folder at a time: `dry_migrateExisting`, read, adjust, repeat;
   `apply_migrateExisting` until the summary says finished (200 moves per run). Ask the
   people on the Needs owner tab to move their own files. Review and hand-remove the empty
   old folders. Nothing is deleted by the script.

## Not in scope, on purpose

- No deletion or trashing of any kind, including empty folders after migration.
- No renaming. Names are how people recognize their work.
- No sharing or ownership changes.
- No OCR or AI classification. Rules are plain word lists a student can read and edit.
- No Shared Drive: the CARE account is a consumer account. If CARE later gets Google
  Workspace for Nonprofits, the same tree can be moved into a Shared Drive and the script
  needs only the `supportsAllDrives` flags added to its Drive API calls.
- No matching on branch names ("Pittsburgh"), only on chapters. Branch-level files are rare
  and go to `_Unsorted` for a person.

## Known limits

- A free Google account allows 6 minutes per run and 90 trigger-minutes a day. The hourly
  inbox run takes seconds; setup and migration stop at 5 minutes and are rerun.
- The uploader of a file is, to Drive, its owner. `EMAIL_MAP` keys on that. Files the CARE
  account itself created have no uploader to map.
- The sensitive-word check is a plain substring match, so "Assn" (contains `ssn`) is
  flagged. Wider is safer here; a person files those.
- The `CHAPTERS` list in `config.gs` was copied from `data/chapters.js` and corrected by the
  Director of Chapters on 2026-12-08. The "New All Members List 2026-2027" remains the source
  of truth; check it before `apply_setupStructure` and once a semester after that.
