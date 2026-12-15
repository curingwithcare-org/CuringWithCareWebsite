/**
 * CARE Drive organizer: the matching logic.
 *
 * Pure functions only. Nothing in this file talks to Google, so the same code runs inside
 * Apps Script and in the node tests under test/. Everything it knows comes from config.gs.
 *
 * Vocabulary:
 *   path     an array of folder names below the CARE root, e.g.
 *            ['Branches & Chapters', 'Pittsburgh, PA', 'North Allegheny', 'Photos & Flyers']
 *   decision what decideDestination() returns: { action, path, rule, ... }
 *            action is 'move', 'unsorted' or 'skip-sensitive'.
 */

/* ----------------------------------------------------------------- text helpers */

/** Lowercase, turn every run of punctuation/whitespace into one space, pad with spaces. */
function normalizeName(name) {
  var s = String(name || '').toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim();
  return ' ' + s + ' ';
}

function normalizeKeyword(keyword) {
  return String(keyword || '').toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim();
}

/** True when the keyword is under 3 letters/digits and one word: matched as a strict token. */
function isShortKeyword(keyword) {
  var nk = normalizeKeyword(keyword);
  return nk.indexOf(' ') < 0 && nk.replace(/[^a-z0-9]/g, '').length < 3;
}

/**
 * Whole-word, case-insensitive match of a keyword or phrase inside a file name.
 * "DE" matches "DE minutes.pdf" and "pink-out_DE.jpg" but not "design.pdf" or "DE2026.pdf".
 */
function nameHasKeyword(name, keyword) {
  var nk = normalizeKeyword(keyword);
  if (!nk) return false;
  var nn = normalizeName(name);
  if (isShortKeyword(nk)) {
    var tokens = nn.trim().split(' ');
    for (var i = 0; i < tokens.length; i++) if (tokens[i] === nk) return true;
    return false;
  }
  return nn.indexOf(' ' + nk + ' ') >= 0;
}

/** Returns the first keyword from the list found in the name, or null. */
function firstKeywordIn(name, keywords) {
  for (var i = 0; i < (keywords || []).length; i++) {
    if (nameHasKeyword(name, keywords[i])) return keywords[i];
  }
  return null;
}

function pathToString(path) {
  return (path || []).join('/');
}

/** True for the path of a chapter's own folder (Branches & Chapters/<branch>/<chapter>). */
function isChapterRootPath(path) {
  return !!path && path.length === 3 && path[0] === TOP_LEVEL.chapters;
}

/** The Drive file id inside a Docs/Sheets/Drive URL, or null when there is none. */
function driveIdFromUrl(url) {
  var m = String(url || '').match(/\/d\/([a-zA-Z0-9_-]{10,})/) || String(url || '').match(/[?&]id=([a-zA-Z0-9_-]{10,})/);
  return m ? m[1] : null;
}

/* ----------------------------------------------------------------- safety */

/** Returns the sensitive word found in the name (plain substring, any case), or null. */
function sensitiveWordIn(name) {
  var lower = String(name || '').toLowerCase();
  for (var i = 0; i < SENSITIVE_WORDS.length; i++) {
    var w = String(SENSITIVE_WORDS[i]).toLowerCase();
    if (w && lower.indexOf(w) >= 0) return SENSITIVE_WORDS[i];
  }
  return null;
}

/* ----------------------------------------------------------------- matching tiers */

/** All chapters named in the file name: [{ chapter, keyword }], one entry per chapter. */
function findChapterMatches(name) {
  var out = [];
  for (var i = 0; i < CHAPTERS.length; i++) {
    var ch = CHAPTERS[i];
    var kw = firstKeywordIn(name, [ch.name].concat(ch.aliases || []));
    if (kw) out.push({ chapter: ch, keyword: kw });
  }
  return out;
}

/** All departments whose keywords appear: [{ department, keyword }]. */
function findDepartmentMatches(name) {
  var out = [];
  for (var i = 0; i < DEPARTMENTS.length; i++) {
    var kw = firstKeywordIn(name, [DEPARTMENTS[i].name].concat(DEPARTMENTS[i].keywords || []));
    if (kw) out.push({ department: DEPARTMENTS[i], keyword: kw });
  }
  return out;
}

/** All Miscellaneous folders whose keywords appear: [{ misc, keyword }]. */
function findMiscMatches(name) {
  var out = [];
  for (var i = 0; i < MISC.length; i++) {
    var kw = firstKeywordIn(name, MISC[i].keywords || []);
    if (kw) out.push({ misc: MISC[i], keyword: kw });
  }
  return out;
}

/**
 * Subfolder for a destination of the given kind ('chapter' or 'department').
 * Returns { subfolder, keyword } or null (meaning: the department/chapter root folder).
 */
function pickSubfolder(name, kind) {
  for (var i = 0; i < SUBFOLDER_RULES.length; i++) {
    var rule = SUBFOLDER_RULES[i];
    var target = rule[kind];
    if (!target) continue;
    var kw = firstKeywordIn(name, rule.keywords);
    if (kw) return { subfolder: target, keyword: kw };
  }
  return null;
}

function findChapterByName(chapterName) {
  for (var i = 0; i < CHAPTERS.length; i++) if (CHAPTERS[i].name === chapterName) return CHAPTERS[i];
  return null;
}

function findDepartmentByName(departmentName) {
  for (var i = 0; i < DEPARTMENTS.length; i++) if (DEPARTMENTS[i].name === departmentName) return DEPARTMENTS[i];
  return null;
}

/** EMAIL_MAP lookup: { kind: 'chapter'|'department', chapter|department } or null. */
function lookupEmail(email) {
  if (!email) return null;
  var key = String(email).trim().toLowerCase();
  var keys = Object.keys(EMAIL_MAP);
  for (var i = 0; i < keys.length; i++) {
    if (keys[i].trim().toLowerCase() !== key) continue;
    var value = EMAIL_MAP[keys[i]];
    var dept = findDepartmentByName(value);
    if (dept) return { kind: 'department', department: dept };
    var ch = findChapterByName(value);
    if (ch) return { kind: 'chapter', chapter: ch };
    return null;
  }
  return null;
}

/* ----------------------------------------------------------------- paths */

function chapterPath(chapter, subfolder) {
  var p = [TOP_LEVEL.chapters, chapter.branch, chapter.name];
  if (subfolder) p.push(subfolder);
  return p;
}

function departmentPath(department, subfolder) {
  var p = [TOP_LEVEL.departments, department.name];
  if (subfolder) p.push(subfolder);
  return p;
}

function miscPath(misc) {
  return [TOP_LEVEL.misc, misc.name];
}

function quoteList(names) {
  return names.map(function (n) { return '"' + n + '"'; }).join(' and ');
}

/* ----------------------------------------------------------------- the decision */

/**
 * Decide where an item goes.
 *   input.name        the file or folder name
 *   input.ownerEmail  the uploader's email (Drive's file owner), may be empty
 * Order: sensitive check, OVERRIDE_RULES, chapter, department, Miscellaneous, EMAIL_MAP, else _Unsorted.
 * Two different destinations in the same tier means _Unsorted, never a guess.
 */
function decideDestination(input) {
  var name = input.name || '';
  var sensitive = sensitiveWordIn(name);
  if (sensitive) {
    return { action: 'skip-sensitive', path: null, sensitiveWord: sensitive,
      rule: 'sensitive word "' + sensitive + '" in name: never moved' };
  }

  for (var i = 0; i < OVERRIDE_RULES.length; i++) {
    var okw = firstKeywordIn(name, OVERRIDE_RULES[i].keywords);
    if (okw) {
      return { action: 'move', path: OVERRIDE_RULES[i].path.slice(), rule: 'override "' + OVERRIDE_RULES[i].label + '" via "' + okw + '": always ' + pathToString(OVERRIDE_RULES[i].path) };
    }
  }

  var chapters = findChapterMatches(name);
  if (chapters.length > 1) {
    return unsorted_('ambiguous: names chapters ' + quoteList(chapters.map(function (m) { return m.chapter.name; })));
  }
  if (chapters.length === 1) {
    return place_('chapter', chapters[0].chapter, 'chapter "' + chapters[0].chapter.name + '" via "' + chapters[0].keyword + '"', name);
  }

  var departments = findDepartmentMatches(name);
  if (departments.length > 1) {
    return unsorted_('ambiguous: names departments ' + quoteList(departments.map(function (m) { return m.department.name; })));
  }
  if (departments.length === 1) {
    return place_('department', departments[0].department, 'department "' + departments[0].department.name + '" via "' + departments[0].keyword + '"', name);
  }

  var misc = findMiscMatches(name);
  if (misc.length > 1) {
    return unsorted_('ambiguous: matches Miscellaneous ' + quoteList(misc.map(function (m) { return m.misc.name; })));
  }
  if (misc.length === 1) {
    return { action: 'move', path: miscPath(misc[0].misc), rule: 'Miscellaneous "' + misc[0].misc.name + '" via "' + misc[0].keyword + '"' };
  }

  var byEmail = lookupEmail(input.ownerEmail);
  if (byEmail) {
    var who = String(input.ownerEmail).trim().toLowerCase();
    if (byEmail.kind === 'department') return place_('department', byEmail.department, 'EMAIL_MAP: ' + who + ' is ' + byEmail.department.name, name);
    return place_('chapter', byEmail.chapter, 'EMAIL_MAP: ' + who + ' is ' + byEmail.chapter.name, name);
  }

  return unsorted_('no chapter, department or email rule matched');
}

function place_(kind, target, rule, name) {
  var sub = pickSubfolder(name, kind);
  var path = kind === 'chapter' ? chapterPath(target, sub && sub.subfolder) : departmentPath(target, sub && sub.subfolder);
  if (sub) rule += '; subfolder "' + sub.subfolder + '" via "' + sub.keyword + '"';
  else rule += '; no subfolder keyword, so the ' + kind + ' folder itself';
  return { action: 'move', path: path, rule: rule };
}

function unsorted_(reason) {
  return { action: 'unsorted', path: [UNSORTED_NAME], rule: reason };
}

/* ----------------------------------------------------------------- the folder tree */

/** Every folder path below the CARE root, parents before children, in creation order. */
function buildFolderTree() {
  var paths = [];
  var seen = {};
  function add(p) {
    var key = pathToString(p);
    if (seen[key]) return;
    seen[key] = true;
    paths.push(p);
  }
  add([INBOX_NAME]);
  add([UNSORTED_NAME]);

  add([TOP_LEVEL.departments]);
  DEPARTMENTS.forEach(function (d) {
    add([TOP_LEVEL.departments, d.name]);
    DEPARTMENT_SUBFOLDERS.forEach(function (s) { add([TOP_LEVEL.departments, d.name, s]); });
  });

  add([TOP_LEVEL.chapters]);
  CHAPTERS.forEach(function (c) { add([TOP_LEVEL.chapters, c.branch]); });
  CHAPTERS.forEach(function (c) {
    add([TOP_LEVEL.chapters, c.branch, c.name]);
    CHAPTER_SUBFOLDERS.forEach(function (s) { add([TOP_LEVEL.chapters, c.branch, c.name, s]); });
  });

  add([TOP_LEVEL.misc]);
  MISC_SUBFOLDERS.forEach(function (s) { add([TOP_LEVEL.misc, s]); });
  return paths;
}

/**
 * The planned tree as an indented outline (two spaces per level), root first, with the
 * Branch-wide updates shortcut shown under each chapter when its URL is set, and a count at
 * the end. Pure text: safe to call anywhere.
 */
function formatTreeOutline() {
  var tree = {};
  var paths = buildFolderTree();
  paths.forEach(function (p) {
    var node = tree;
    for (var i = 0; i < p.length; i++) {
      if (!node[p[i]]) node[p[i]] = {};
      node = node[p[i]];
    }
  });
  var lines = [ROOT_FOLDER_NAME];
  var shortcuts = 0;
  function walk(node, depth, path) {
    Object.keys(node).forEach(function (name) {
      var here = path.concat([name]);
      lines.push(indent_(depth) + name);
      if (BRANCH_UPDATES_SHEET_URL && isChapterRootPath(here)) {
        shortcuts++;
        lines.push(indent_(depth + 1) + LINK_FILE_NAME + '  (shortcut to the Branch-wide updates sheet)');
      }
      walk(node[name], depth + 1, here);
    });
  }
  walk(tree, 1, []);
  lines.push('');
  lines.push((paths.length + 1) + ' folders' + (shortcuts ? ', ' + shortcuts + ' shortcuts' : ''));
  return lines.join('\n');
}

function indent_(depth) {
  var s = '';
  for (var i = 0; i < depth; i++) s += '  ';
  return s;
}

/* ----------------------------------------------------------------- config checks */

/** Plain-English problems with config.gs. Empty array means the config is fine. */
function validateConfig() {
  var problems = [];
  var seenChapter = {};
  var aliasOwner = {};
  CHAPTERS.forEach(function (c) {
    if (!c.name || !c.branch) problems.push('CHAPTERS: an entry is missing a name or branch');
    if (seenChapter[c.name]) problems.push('CHAPTERS: "' + c.name + '" is listed twice');
    seenChapter[c.name] = true;
    [c.name].concat(c.aliases || []).forEach(function (a) {
      var k = normalizeKeyword(a);
      if (aliasOwner[k] && aliasOwner[k] !== c.name) problems.push('CHAPTERS: alias "' + a + '" is used by both "' + aliasOwner[k] + '" and "' + c.name + '"');
      aliasOwner[k] = c.name;
    });
  });
  var kwOwner = {};
  DEPARTMENTS.forEach(function (d) {
    [d.name].concat(d.keywords || []).forEach(function (kw) {
      var k = normalizeKeyword(kw);
      if (kwOwner[k] && kwOwner[k] !== d.name) problems.push('DEPARTMENTS: keyword "' + kw + '" is used by both "' + kwOwner[k] + '" and "' + d.name + '"');
      kwOwner[k] = d.name;
    });
  });
  MISC.forEach(function (m) {
    if (MISC_SUBFOLDERS.indexOf(m.name) < 0) problems.push('MISC: "' + m.name + '" is not in MISC_SUBFOLDERS');
  });
  SUBFOLDER_RULES.forEach(function (r) {
    if (!r.chapter && !r.department) problems.push('SUBFOLDER_RULES: the rule with keywords "' + (r.keywords || []).join(', ') + '" has no chapter or department subfolder, so it does nothing');
    if (r.chapter && CHAPTER_SUBFOLDERS.indexOf(r.chapter) < 0) problems.push('SUBFOLDER_RULES: "' + r.chapter + '" is not in CHAPTER_SUBFOLDERS');
    if (r.department && DEPARTMENT_SUBFOLDERS.indexOf(r.department) < 0) problems.push('SUBFOLDER_RULES: "' + r.department + '" is not in DEPARTMENT_SUBFOLDERS');
  });
  Object.keys(EMAIL_MAP).forEach(function (email) {
    var v = EMAIL_MAP[email];
    if (!findDepartmentByName(v) && !findChapterByName(v)) problems.push('EMAIL_MAP: "' + email + '" points to "' + v + '", which is not a department or chapter name');
  });
  var treePaths = {};
  buildFolderTree().forEach(function (p) { treePaths[pathToString(p)] = true; });
  OVERRIDE_RULES.forEach(function (r) {
    if (!r.label || !r.keywords || !r.keywords.length) problems.push('OVERRIDE_RULES: an entry is missing its label or keywords');
    if (!r.path || !treePaths[pathToString(r.path)]) problems.push('OVERRIDE_RULES: "' + (r.label || '?') + '" points to "' + pathToString(r.path) + '", which is not a folder in the tree');
  });
  if (!SENSITIVE_WORDS || !SENSITIVE_WORDS.length) problems.push('SENSITIVE_WORDS is empty');
  if (BRANCH_UPDATES_SHEET_URL && !/^https:\/\//.test(BRANCH_UPDATES_SHEET_URL)) problems.push('BRANCH_UPDATES_SHEET_URL should be a full https:// link or empty');
  if (!LINK_FILE_NAME) problems.push('LINK_FILE_NAME is empty');
  return problems;
}
