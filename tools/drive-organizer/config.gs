/**
 * CARE Drive organizer: settings a non-coder can edit.
 *
 * Everything the organizer knows about CARE lives in this file. Code.gs and matcher.gs
 * never need to change when a department, chapter or keyword changes.
 *
 * !! Before running setupStructure(false) (the real run that creates folders), check the
 * !! CHAPTERS list below against the Director of Chapters' "New All Members List 2026-2027".
 * !! That spreadsheet is the source of truth. This list was copied from data/chapters.js on
 * !! the website repo and then corrected by the Director of Chapters on 2026-12-08.
 *
 * How matching works (details in matcher.gs and README.md):
 *   - Keywords and aliases match whole words only, case-insensitive. "design" never
 *     matches the alias "DE"; "final" never matches "NA".
 *   - Aliases shorter than 3 letters match only when they stand alone as a token
 *     ("DE minutes.pdf" yes, "DE2026.pdf" no).
 *   - A keyword can be a phrase ("social media"). Hyphens, underscores and dots in a
 *     file name are treated as spaces, so "check-in", "check_in" and "check in" all match.
 */

/* ----------------------------------------------------------------- folder names */

var ROOT_FOLDER_NAME = 'CARE';              // the one My Drive folder everything lives in
var INBOX_NAME = '00 Inbox';                // watched: anything dropped here gets sorted
var UNSORTED_NAME = '_Unsorted';            // no match, or two matches: a person files these
var LOG_SPREADSHEET_NAME = 'CARE Drive organizer log';

// The Director of Chapters' "Branch-wide updates 26-27" Google Sheet. When this is set,
// setupStructure puts a shortcut to it in every chapter folder, named LINK_FILE_NAME, so
// people find the sheet where they would otherwise drop a meeting or fundraiser file.
// Leave empty ('') to create no links. Paste the full URL from the browser's address bar.
var BRANCH_UPDATES_SHEET_URL = 'https://docs.google.com/spreadsheets/d/17V2C2Lg63l9_Wj2LW8FyyBkaRkSR2a311WxB_rRqYuA/edit';
var LINK_FILE_NAME = 'Log meetings, events and fundraisers here';

var TOP_LEVEL = {
  departments: 'Departments',
  chapters: 'Branches & Chapters',
  misc: 'Miscellaneous',
};

var DEPARTMENT_SUBFOLDERS = ['Meeting Notes', 'Projects', 'Templates', 'Archive'];
// Chapters keep only files that do not fit in a spreadsheet. Meetings, events and fundraisers
// are logged in the Director of Chapters' "Branch-wide updates 26-27" sheet, and quarterly
// meeting notes live under Departments/Operations.
var CHAPTER_SUBFOLDERS = ['Photos & Flyers', 'Paperwork'];
var MISC_SUBFOLDERS = ['Brand & Logos', 'Org Documents', 'Competitions', 'Past Years'];

/* ----------------------------------------------------------------- timing and limits */

var MIN_FILE_AGE_MINUTES = 15;      // leave files alone until 15 min after their last change
var MAX_MOVES_PER_RUN = 200;        // migrateExisting stops after this many moves
var TIME_BUDGET_MS = 5 * 60 * 1000; // stop cleanly before Apps Script's 6-minute limit
var TRIGGER_EVERY_HOURS = 1;

/* ----------------------------------------------------------------- safety: never move */

// Any file or folder whose name CONTAINS one of these (anywhere, any case) is never moved.
// It is logged on the "Sensitive" tab of the log sheet so a person can decide.
// This is a plain substring match on purpose: wider is safer here. ("Assn" contains "ssn".)
var SENSITIVE_WORDS = [
  'password', 'passwd', 'login', 'credential', 'secret', 'api key', 'apikey', 'api_key',
  'token', 'ssn', 'bank',
];

/* ----------------------------------------------------------------- overrides */

// Checked right after the safety check and BEFORE chapter matching. A file whose name has one
// of these words goes to the given folder even when it also names a chapter. Quarterly
// check-ins ("QMs") are run by Operations, so their files live with Operations' meeting notes.
// path: folder names below the CARE root. keywords: whole words, same rules as everywhere else.
var OVERRIDE_RULES = [
  { label: 'quarterly check-in',
    keywords: ['check in', 'check ins', 'checkin', 'checkins', 'quarterly', 'QM', 'QMs'],
    path: ['Departments', 'Operations', 'Meeting Notes'] },
];

/* ----------------------------------------------------------------- departments */

// name: the folder name under Departments/. keywords: whole words or phrases in a file name
// that mean "this belongs to that department". Keep these to words that identify the
// department itself, not the kind of document (those are SUBFOLDER_RULES below).
var DEPARTMENTS = [
  { name: 'Operations',             keywords: ['operations', 'ops'] },
  { name: 'Marketing',              keywords: ['marketing', 'social media', 'instagram', 'newsletter', 'canva'] },
  { name: 'Finance',                keywords: ['finance', 'financial', 'budget', 'reimbursement', 'invoice', 'receipt', 'receipts', 'treasurer', 'expenses', '990'] },
  { name: 'Tech',                   keywords: ['tech', 'technology', 'website', 'web dev', 'github', 'vercel'] },
  { name: 'Administration',         keywords: ['administration', 'admin', 'board'] },
  { name: 'Chapter Relations',      keywords: ['chapter relations', 'chapter head', 'chapter heads', 'onboarding', 'all members list'] },
  { name: 'Outreach',               keywords: ['outreach', 'partnership', 'partnerships', 'volunteer', 'volunteers', 'hospital', 'hospitals'] },
  { name: 'Journalism',             keywords: ['journalism', 'article', 'articles', 'interview', 'story', 'editorial', 'blog'] },
  { name: 'Research & Development', keywords: ['research', 'r&d', 'research and development', 'rnd'] },
  { name: 'Sponsorships',           keywords: ['sponsorship', 'sponsorships', 'sponsor', 'sponsors', 'grant', 'grants'] },
];

/* ----------------------------------------------------------------- miscellaneous */

// Matched after departments. A file with no chapter and no department but one of these
// words goes to Miscellaneous/<subfolder>.
var MISC = [
  { name: 'Brand & Logos',  keywords: ['logo', 'logos', 'wordmark', 'brand', 'brand kit'] },
  { name: 'Org Documents',  keywords: ['bylaws', '501c3', '501 c 3', 'incorporation', 'org chart', 'ein'] },
  { name: 'Competitions',   keywords: ['competition', 'competitions'] },
  // 'Past Years' has no keywords: it is filled by people, not by the script.
];

/* ----------------------------------------------------------------- chapters */

// branch: folder under Branches & Chapters/. name: the chapter's folder name (usually the
// school). aliases: other ways the chapter is written in file names; the name itself always
// counts. Aliases under 3 letters ("DE", "NA") are matched strictly as standalone tokens.
// Source: data/chapters.js on the website repo, corrected by the Director of Chapters.
// Inactive and removed on 2026-12-08: Archmere Academy, Roanoke High School, Hunterdon Central
// Regional High School, Robbinsville High School (and the Roanoke, VA and New Jersey branches).
var CHAPTERS = [
  { branch: 'Altoona, PA',        name: 'Altoona Area High School',            aliases: ['Altoona', 'AAHS'] },
  { branch: 'Altoona, PA',        name: 'State College Area High School',      aliases: ['State College', 'SCAHS'] },
  { branch: 'Atlanta, GA',        name: 'Walton High School',                  aliases: ['Walton'] },
  { branch: 'Buffalo, NY',        name: 'Williamsville East High School',      aliases: ['Williamsville', 'Williamsville East', 'Will East'] },
  { branch: 'Cincinnati, OH',     name: 'Walnut Hills High School',            aliases: ['Walnut Hills', 'WHHS'] },
  { branch: 'Dubai, UAE',         name: 'GEMS Founders School Al Barsha',      aliases: ['GEMS', 'GEMS Founders', 'Al Barsha', 'Dubai'] },
  { branch: 'Germantown, MD',     name: 'Northwest High School',               aliases: ['Northwest', 'NWHS', 'Germantown'] },
  { branch: 'Houston, TX',        name: 'West Brook High School',              aliases: ['West Brook', 'Westbrook', 'WBHS'] },
  { branch: 'Hyderabad, India',   name: 'Hyderabad',                           aliases: ['HYD'] },
  { branch: 'Milwaukee, WI',      name: 'Brookfield Central High School',      aliases: ['Brookfield', 'Brookfield Central', 'BCHS'] },
  { branch: 'Greater Philadelphia Region', name: 'Downingtown (non-school-affiliated)', aliases: ['Downingtown', 'DE', 'Downingtown East', 'Downingtown STEM'] },
  { branch: 'Ontario, Canada',    name: 'Abbey Park High School',              aliases: ['Abbey Park', 'APHS'] },
  { branch: 'Pittsburgh, PA',     name: 'North Allegheny',                     aliases: ['NA', 'NAHS', 'North Allegheny High School'] },
  { branch: 'Pittsburgh, PA',     name: 'Seneca Valley High School',           aliases: ['Seneca Valley', 'Seneca', 'SVHS', 'SV'] },
  { branch: 'Pittsburgh, PA',     name: 'South Fayette High School',           aliases: ['South Fayette', 'SFHS', 'SF'] },
  { branch: 'Pittsburgh, PA',     name: 'Upper St. Clair High School',         aliases: ['Upper St Clair', 'Upper Saint Clair', 'USC', 'USCHS'] },
  { branch: 'San Jose, CA',       name: 'Branham High School',                 aliases: ['Branham', 'BHS'] },
  { branch: 'San Jose, CA',       name: 'Santa Teresa High School',            aliases: ['Santa Teresa', 'STHS'] },
  { branch: 'Irvine, CA',         name: 'Irvine Community Chapter',            aliases: ['Irvine'] },
  { branch: 'Seattle, WA',        name: 'Interlake High School',               aliases: ['Interlake', 'IHS'] },
  { branch: 'Seattle, WA',        name: 'Jackson High School',                 aliases: ['Jackson', 'JHS'] },
  { branch: 'Seattle, WA',        name: 'Lake Stevens High School',            aliases: ['Lake Stevens', 'LSHS'] },
  { branch: 'Seattle, WA',        name: 'North Creek High School',             aliases: ['North Creek', 'NCHS'] },
  { branch: 'Seattle, WA',        name: 'Redmond High School',                 aliases: ['Redmond', 'RHS'] },
];

/* ----------------------------------------------------------------- uploader email map */

// Used only when the file name names no chapter, department or Miscellaneous folder.
// Key: the Google account email of the person who uploaded the file (Drive records them as the
// file's owner). Value: a department name from DEPARTMENTS or a chapter name from CHAPTERS,
// spelled exactly. Start empty; add people as you learn who uploads what. Example:
//
//   'someone@gmail.com': 'Marketing',
//   'chapterhead@gmail.com': 'North Allegheny',
//
var EMAIL_MAP = {
};

/* ----------------------------------------------------------------- subfolder rules */

// After the destination (a department or chapter) is known, the first rule whose keyword
// appears in the file name picks the subfolder. 'department' / 'chapter' say which subfolder
// to use for each kind of destination; null means "this rule does not apply there" and the
// file lands in the department or chapter root folder.
var SUBFOLDER_RULES = [
  { keywords: ['paperwork', 'roster', 'rosters', 'application', 'applications', 'charter', 'advisor', 'waiver', 'form', 'forms', 'agreement'],
    chapter: 'Paperwork', department: null },
  { keywords: ['photo', 'photos', 'pic', 'pics', 'picture', 'pictures', 'flyer', 'flyers', 'poster', 'posters', 'event', 'events', 'pink out'],
    chapter: 'Photos & Flyers', department: null },
  { keywords: ['minutes', 'agenda', 'meeting', 'meetings', 'attendance', 'sign in', 'sign ins', 'notes'],
    chapter: null, department: 'Meeting Notes' },
  { keywords: ['template', 'templates'],
    chapter: null, department: 'Templates' },
  { keywords: ['project', 'projects', 'proposal', 'plan'],
    chapter: null, department: 'Projects' },
  { keywords: ['archive', 'archived', 'old'],
    chapter: null, department: 'Archive' },
  // Meetings, fundraisers and check-ins have no chapter subfolder on purpose: those are logged
  // in the Branch-wide updates sheet. A chapter file about them lands in the chapter's folder.
];

/* ----------------------------------------------------------------- run settings */

// The Apps Script editor's Run button cannot pass arguments, so the "button" functions in
// Code.gs (apply_migrateExisting, dry_undoRun, ...) read these two values instead.
var MIGRATE_SOURCE_FOLDER_ID = '';   // id of the old folder to migrate: the long string in its Drive URL
var UNDO_RUN_ID = '';                // a run id from the "Run id" column of the log sheet
