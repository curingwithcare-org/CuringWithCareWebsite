/**
 * CARE Drive organizer: the functions you run.
 *
 * Runs inside the curingwithcare@gmail.com Google account as an Apps Script project.
 * Settings are in config.gs, matching logic in matcher.gs, instructions in README.md.
 *
 *   setupStructure(dryRun)                  create the CARE folder tree (never duplicates)
 *   sortInbox(dryRun)                       file everything in "00 Inbox" older than 15 min
 *   migrateExisting(sourceFolderId, dryRun) the same, over an old folder tree, 200 moves max
 *   undoRun(runId, dryRun)                  put every move of one run back
 *   installTrigger(dryRun) / removeTrigger() hourly sortInbox
 *   needsOwnerSummary()                     who has to move their own files, and how many
 *   checkConfig()                           plain-English problems with config.gs
 *
 * HARD RULES, enforced here:
 *   - dryRun is true unless you pass exactly false. A dry run moves nothing.
 *   - Nothing is ever deleted, trashed, renamed, or re-shared. The only Drive write is
 *     File.moveTo / Folder.moveTo, plus creating folders in setupStructure.
 *   - Every move and every "would move" is a row in the "CARE Drive organizer log" sheet.
 */

var PROP_ROOT_ID = 'CARE_ROOT_FOLDER_ID';
var PROP_LOG_ID = 'CARE_LOG_SPREADSHEET_ID';

var TAB = { log: 'Log', owner: 'Needs owner', sensitive: 'Sensitive', runs: 'Runs' };
var HEADERS = {};
HEADERS[TAB.log] = ['Timestamp', 'Run id', 'Function', 'Kind', 'Item id', 'Item', 'Link', 'From', 'From id', 'To', 'To id', 'Rule matched', 'Dry run', 'Result', 'Note'];
HEADERS[TAB.owner] = ['Timestamp', 'Run id', 'Owner email', 'Item', 'Link', 'Currently in', 'Should go to', 'Note'];
HEADERS[TAB.sensitive] = ['Timestamp', 'Run id', 'Item', 'Link', 'Currently in', 'Word found', 'Would have gone to'];
HEADERS[TAB.runs] = ['Started', 'Run id', 'Function', 'Dry run', 'Looked at', 'Moved / would move', 'Unsorted', 'Needs owner', 'Sensitive', 'Skipped', 'Errors', 'Stopped because', 'Seconds'];

var TRIGGER_HANDLERS = { dry: 'sortInboxTrigger_DryRun', apply: 'sortInboxTrigger_Apply' };
var SHORTCUT_MIME = 'application/vnd.google-apps.shortcut';

/* ================================================================= public functions */

/** Create the folder tree from config.gs inside the "CARE" root folder. Idempotent. */
function setupStructure(dryRun) {
  dryRun = asDryRun_(dryRun);
  var ctx = startRun_('setupStructure', dryRun);
  try {
    var root = getRootFolder_(ctx, true);
    var paths = buildFolderTree();
    var created = ctx.rootCreated ? 1 : 0, existed = ctx.rootCreated ? 0 : 1, links = 0;
    ctx.lookedAt++;
    for (var i = 0; i < paths.length; i++) {
      if (overBudget_(ctx)) { ctx.stoppedBecause = 'time budget reached; run setupStructure again to finish'; break; }
      var r = ensurePath_(root, paths[i], ctx);
      if (r.created) created++; else existed++;
      ctx.lookedAt++;
      if (BRANCH_UPDATES_SHEET_URL && isChapterRootPath(paths[i]) && ensureChapterLink_(r.folder, paths[i], ctx)) links++;
    }
    ctx.note = created + ' folder(s) ' + (dryRun ? 'would be ' : '') + 'created, ' + existed + ' already there';
    if (BRANCH_UPDATES_SHEET_URL) ctx.note += ', ' + links + ' link(s) to the Branch-wide updates sheet ' + (dryRun ? 'would be ' : '') + 'added';
    else ctx.note += '; BRANCH_UPDATES_SHEET_URL is empty, so no sheet links were added';
    say_(ctx, ctx.note);
  } finally {
    finishRun_(ctx);
  }
  return ctx.note;
}

/** Sort everything in "00 Inbox" that is at least MIN_FILE_AGE_MINUTES old. */
function sortInbox(dryRun) {
  dryRun = asDryRun_(dryRun);
  var ctx = startRun_('sortInbox', dryRun);
  if (!ctx.lock) return 'Another run is in progress; try again in a minute.';
  try {
    var root = getRootFolder_(ctx, false);
    if (!root) { say_(ctx, 'No "' + ROOT_FOLDER_NAME + '" folder yet: run setupStructure first.'); return ctx.summary(); }
    var inbox = getChildFolder_(root, INBOX_NAME);
    if (!inbox) { say_(ctx, 'No "' + INBOX_NAME + '" folder yet: run setupStructure first.'); return ctx.summary(); }

    var folders = inbox.getFolders();
    while (folders.hasNext() && !overBudget_(ctx)) processItem_(folders.next(), true, inbox, root, ctx);
    var files = inbox.getFiles();
    while (files.hasNext() && !overBudget_(ctx)) processItem_(files.next(), false, inbox, root, ctx);
    if (overBudget_(ctx)) ctx.stoppedBecause = 'time budget reached; the next run continues';
  } finally {
    finishRun_(ctx);
  }
  return ctx.summary();
}

/**
 * One-time migration: walk an existing folder (by id), decide a destination for every file
 * with the same rules as the inbox, and move at most MAX_MOVES_PER_RUN. Folders are never
 * moved or deleted by this function; empty ones are left for a person to review.
 * The CARE root itself is never walked.
 */
function migrateExisting(sourceFolderId, dryRun) {
  dryRun = asDryRun_(dryRun);
  if (!sourceFolderId) throw new Error('migrateExisting needs the id of the folder to migrate (the long string in its Drive URL).');
  var ctx = startRun_('migrateExisting', dryRun);
  if (!ctx.lock) return 'Another run is in progress; try again in a minute.';
  try {
    var root = getRootFolder_(ctx, false);
    if (!root) { say_(ctx, 'No "' + ROOT_FOLDER_NAME + '" folder yet: run setupStructure first.'); return ctx.summary(); }
    var source = DriveApp.getFolderById(sourceFolderId);
    if (source.getId() === root.getId()) throw new Error('Refusing to migrate the CARE root into itself.');
    say_(ctx, 'Migrating "' + source.getName() + '" (' + sourceFolderId + ')');

    var stack = [source];
    while (stack.length && !overBudget_(ctx) && ctx.moves < MAX_MOVES_PER_RUN) {
      var folder = stack.pop();
      if (folder.getId() === root.getId()) continue;
      var files = folder.getFiles();
      while (files.hasNext() && !overBudget_(ctx) && ctx.moves < MAX_MOVES_PER_RUN) {
        processItem_(files.next(), false, folder, root, ctx);
      }
      var subs = folder.getFolders();
      while (subs.hasNext()) stack.push(subs.next());
    }
    if (ctx.moves >= MAX_MOVES_PER_RUN) ctx.stoppedBecause = 'reached ' + MAX_MOVES_PER_RUN + ' moves; run migrateExisting again for the rest';
    else if (overBudget_(ctx)) ctx.stoppedBecause = 'time budget reached; run migrateExisting again for the rest';
  } finally {
    finishRun_(ctx);
  }
  return ctx.summary();
}

/** Reverse every real move of one run, using the Log tab. Itself a dry run unless false. */
function undoRun(runId, dryRun) {
  dryRun = asDryRun_(dryRun);
  if (!runId) throw new Error('undoRun needs a run id from the "Run id" column of the log.');
  var ctx = startRun_('undoRun', dryRun);
  if (!ctx.lock) return 'Another run is in progress; try again in a minute.';
  try {
    var sheet = getTab_(TAB.log);
    var values = sheet.getDataRange().getValues();
    var h = HEADERS[TAB.log];
    var col = function (name) { return h.indexOf(name); };
    var rows = [];
    for (var i = 1; i < values.length; i++) {
      var r = values[i];
      if (String(r[col('Run id')]) === String(runId) && r[col('Result')] === 'moved' && r[col('Dry run')] === 'no') rows.push(r);
    }
    say_(ctx, rows.length + ' real move(s) found for run ' + runId);
    for (var j = rows.length - 1; j >= 0 && !overBudget_(ctx); j--) {
      var row = rows[j];
      var kind = row[col('Kind')], id = row[col('Item id')], name = row[col('Item')];
      var fromId = row[col('From id')], toId = row[col('To id')];
      ctx.lookedAt++;
      try {
        var item = kind === 'folder' ? DriveApp.getFolderById(id) : DriveApp.getFileById(id);
        var parent = firstParent_(item);
        if (!parent || parent.getId() !== toId) {
          logRow_(ctx, kind, item, parent, null, 'undo of ' + runId, 'skipped', 'item is no longer where run ' + runId + ' put it');
          ctx.skipped++;
          continue;
        }
        var back = DriveApp.getFolderById(fromId);
        if (!dryRun) item.moveTo(back);
        logRow_(ctx, kind, item, parent, back, 'undo of ' + runId, dryRun ? 'would move' : 'moved', '');
        ctx.moves++;
        say_(ctx, (dryRun ? 'WOULD MOVE BACK ' : 'MOVED BACK ') + '"' + name + '"  ' + parent.getName() + ' -> ' + back.getName());
      } catch (e) {
        ctx.errors++;
        logRow_(ctx, kind, null, null, null, 'undo of ' + runId, 'error', String(e && e.message || e), { id: id, name: name });
        say_(ctx, 'ERROR undoing "' + name + '": ' + (e && e.message || e));
      }
    }
    if (overBudget_(ctx)) ctx.stoppedBecause = 'time budget reached; run undoRun again for the rest';
  } finally {
    finishRun_(ctx);
  }
  return ctx.summary();
}

/**
 * Install the hourly trigger. installTrigger() installs an hourly DRY RUN (log only).
 * installTrigger(false) installs the real thing: hourly sortInbox(false). One trigger at a time.
 */
function installTrigger(dryRun) {
  dryRun = asDryRun_(dryRun);
  removeTrigger();
  var handler = dryRun ? TRIGGER_HANDLERS.dry : TRIGGER_HANDLERS.apply;
  ScriptApp.newTrigger(handler).timeBased().everyHours(TRIGGER_EVERY_HOURS).create();
  var msg = 'Installed: ' + handler + ' every ' + TRIGGER_EVERY_HOURS + ' hour(s)' + (dryRun ? ' (dry run only; nothing moves)' : ' (REAL MOVES)');
  Logger.log(msg);
  return msg;
}

/** Remove the organizer's trigger(s). Other triggers in the project are left alone. */
function removeTrigger() {
  var removed = 0;
  ScriptApp.getProjectTriggers().forEach(function (t) {
    var fn = t.getHandlerFunction();
    if (fn === TRIGGER_HANDLERS.dry || fn === TRIGGER_HANDLERS.apply) { ScriptApp.deleteTrigger(t); removed++; }
  });
  Logger.log('Removed ' + removed + ' trigger(s)');
  return removed;
}

function sortInboxTrigger_DryRun() { sortInbox(true); }
function sortInboxTrigger_Apply() { sortInbox(false); }

/** Count the "Needs owner" rows per owner email and print them, so you know whom to ask. */
function needsOwnerSummary() {
  var sheet = getTab_(TAB.owner);
  var values = sheet.getDataRange().getValues();
  var counts = {};
  for (var i = 1; i < values.length; i++) {
    var email = values[i][2] || '(unknown owner)';
    counts[email] = (counts[email] || 0) + 1;
  }
  var lines = Object.keys(counts).sort(function (a, b) { return counts[b] - counts[a]; })
    .map(function (e) { return counts[e] + '  ' + e; });
  var out = lines.length ? 'Files that need their owner to move them:\n' + lines.join('\n') : 'Nothing on the "Needs owner" tab.';
  Logger.log(out);
  return out;
}

/** Print problems with config.gs, or "config OK". Runs automatically at the start of every run. */
function checkConfig() {
  var problems = validateConfig();
  var out = problems.length ? 'config.gs problems:\n- ' + problems.join('\n- ') : 'config OK: ' + DEPARTMENTS.length + ' departments, ' + CHAPTERS.length + ' chapters, ' + buildFolderTree().length + ' folders below the root';
  Logger.log(out);
  return out;
}

/* ================================================================= one item */

function processItem_(item, isFolder, currentParent, root, ctx) {
  var kind = isFolder ? 'folder' : 'file';
  var name = item.getName();
  ctx.lookedAt++;

  if (!isFolder && item.getMimeType() === SHORTCUT_MIME) {
    ctx.skipped++;
    logRow_(ctx, kind, item, currentParent, null, 'shortcut', 'skipped', 'shortcuts are left where they are');
    return;
  }

  var ageMinutes = (Date.now() - item.getLastUpdated().getTime()) / 60000;
  if (ageMinutes < MIN_FILE_AGE_MINUTES) {
    ctx.skipped++;
    say_(ctx, 'SKIP (changed ' + Math.round(ageMinutes) + ' min ago) "' + name + '"');
    return;
  }

  var ownerEmail = ownerEmail_(item);
  var decision = decideDestination({ name: name, ownerEmail: ownerEmail });

  if (decision.action === 'skip-sensitive') {
    ctx.sensitive++;
    var wouldGo = decideDestination({ name: name.replace(new RegExp(decision.sensitiveWord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'ig'), ' '), ownerEmail: ownerEmail });
    ctx.rows[TAB.sensitive].push([new Date(), ctx.runId, name, item.getUrl(), currentParent.getName(), decision.sensitiveWord, pathToString(wouldGo.path)]);
    logRow_(ctx, kind, item, currentParent, null, decision.rule, 'sensitive, skipped', 'see the Sensitive tab');
    say_(ctx, 'SENSITIVE, SKIPPED "' + name + '"  (' + decision.rule + ')');
    return;
  }

  var dest = ensurePath_(root, decision.path, ctx).folder;
  var destName = pathToString(decision.path);

  if (dest && dest.getId() === currentParent.getId()) {
    ctx.skipped++;
    logRow_(ctx, kind, item, currentParent, dest, decision.rule, 'skipped', 'already in the right place');
    return;
  }

  if (decision.action === 'unsorted') ctx.unsorted++;

  var cap = moveCapability_(item, isFolder, ownerEmail);
  if (!cap.ownedByMe && cap.canMove === false) {
    needsOwner_(ctx, kind, item, currentParent, destName, cap.ownerEmail, decision.rule, 'Drive says this account cannot move it');
    return;
  }

  if (ctx.dryRun) {
    ctx.moves++;
    logRow_(ctx, kind, item, currentParent, dest, decision.rule, 'would move', dest ? '' : 'destination folder would be created first', { toName: destName });
    say_(ctx, 'WOULD MOVE "' + name + '"  ' + currentParent.getName() + ' -> ' + destName + '  (' + decision.rule + ')');
    return;
  }

  try {
    item.moveTo(dest);
    ctx.moves++;
    logRow_(ctx, kind, item, currentParent, dest, decision.rule, 'moved', '');
    say_(ctx, 'MOVED "' + name + '"  ' + currentParent.getName() + ' -> ' + destName + '  (' + decision.rule + ')');
  } catch (e) {
    var msg = String(e && e.message || e);
    if (!cap.ownedByMe) {
      needsOwner_(ctx, kind, item, currentParent, destName, cap.ownerEmail, decision.rule, 'move failed: ' + msg);
    } else {
      ctx.errors++;
      logRow_(ctx, kind, item, currentParent, dest, decision.rule, 'error', msg);
      say_(ctx, 'ERROR moving "' + name + '": ' + msg);
    }
  }
}

function needsOwner_(ctx, kind, item, currentParent, destName, ownerEmail, rule, note) {
  ctx.needsOwner++;
  ctx.rows[TAB.owner].push([new Date(), ctx.runId, ownerEmail || '(unknown)', item.getName(), item.getUrl(), currentParent.getName(), destName, note]);
  logRow_(ctx, kind, item, currentParent, null, rule, 'needs owner to move', (ownerEmail || 'unknown owner') + ': ' + note, { toName: destName });
  say_(ctx, 'NEEDS OWNER (' + (ownerEmail || 'unknown') + ') "' + item.getName() + '"  -> ' + destName);
}

/**
 * Can this account move the item? Uses the Drive API (advanced service) when it is enabled;
 * otherwise ownership from DriveApp and canMove = null (unknown, so we try and catch).
 */
function moveCapability_(item, isFolder, ownerEmail) {
  var out = { ownedByMe: null, canMove: null, ownerEmail: ownerEmail || '' };
  try {
    var me = Session.getEffectiveUser().getEmail().toLowerCase();
    out.ownedByMe = !!ownerEmail && ownerEmail.toLowerCase() === me;
  } catch (e) { /* leave null */ }
  if (typeof Drive === 'undefined' || !Drive.Files) return out;
  try {
    var meta = Drive.Files.get(item.getId(), { fields: 'ownedByMe,capabilities/canMoveItemWithinDrive,owners/emailAddress' });
    if (typeof meta.ownedByMe === 'boolean') out.ownedByMe = meta.ownedByMe;
    if (meta.capabilities && typeof meta.capabilities.canMoveItemWithinDrive === 'boolean') out.canMove = meta.capabilities.canMoveItemWithinDrive;
    if (!out.ownerEmail && meta.owners && meta.owners.length) out.ownerEmail = meta.owners[0].emailAddress || '';
  } catch (e) { /* unknown: fall through to try/catch on moveTo */ }
  return out;
}

function ownerEmail_(item) {
  try {
    var owner = item.getOwner();
    return owner ? (owner.getEmail() || '') : '';
  } catch (e) { return ''; }
}

function firstParent_(item) {
  var parents = item.getParents();
  return parents.hasNext() ? parents.next() : null;
}

/* ================================================================= folders */

/** The "CARE" root folder. Remembers its id in script properties so a rename never confuses it. */
function getRootFolder_(ctx, createIfMissing) {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(PROP_ROOT_ID);
  if (id) {
    try { return DriveApp.getFolderById(id); } catch (e) { say_(ctx, 'Stored root folder id no longer works; searching by name.'); }
  }
  var found = [];
  var it = DriveApp.getRootFolder().getFoldersByName(ROOT_FOLDER_NAME);
  while (it.hasNext()) found.push(it.next());
  if (found.length > 1) throw new Error('More than one "' + ROOT_FOLDER_NAME + '" folder in My Drive. Set the script property ' + PROP_ROOT_ID + ' to the id of the right one (Project Settings > Script properties).');
  if (found.length === 1) { props.setProperty(PROP_ROOT_ID, found[0].getId()); return found[0]; }
  if (!createIfMissing) return null;
  ctx.rootCreated = true;
  if (ctx.dryRun) {
    say_(ctx, 'WOULD CREATE root folder "' + ROOT_FOLDER_NAME + '" in My Drive');
    logRow_(ctx, 'folder', null, null, null, 'setup', 'would create', '', { name: ROOT_FOLDER_NAME });
    return null;
  }
  var root = DriveApp.getRootFolder().createFolder(ROOT_FOLDER_NAME);
  props.setProperty(PROP_ROOT_ID, root.getId());
  logFolderCreated_(ctx, root, null);
  say_(ctx, 'CREATED root folder "' + ROOT_FOLDER_NAME + '"');
  return root;
}

/** The child folder with this exact name, or null. Never creates. Picks the first if duplicates exist. */
function getChildFolder_(parent, name) {
  if (!parent) return null;
  var it = parent.getFoldersByName(name);
  return it.hasNext() ? it.next() : null;
}

/**
 * Make sure a path exists below the root. Returns { folder, created }.
 * In a real run every missing folder on the path is created. In a dry run a missing folder is
 * reported as "would create" and stands in as null; every folder below it is then also
 * "would create" without asking Drive, since its parent does not exist yet. So a dry run on an
 * empty account lists the whole tree, and a dry run on a complete tree lists nothing.
 */
function ensurePath_(root, path, ctx) {
  var key = pathToString(path);
  if (ctx.folderCache[key] !== undefined) return { folder: ctx.folderCache[key], created: false };
  var parent = root;
  var parentMissing = !root;   // only ever true in a dry run: the root itself would be created
  var created = false;
  var soFar = [];
  for (var i = 0; i < path.length; i++) {
    soFar.push(path[i]);
    var k = pathToString(soFar);
    var folder;
    if (ctx.folderCache[k] !== undefined) {
      folder = ctx.folderCache[k];
    } else {
      folder = parentMissing ? null : getChildFolder_(parent, path[i]);
      if (!folder) {
        created = true;
        if (ctx.dryRun) {
          say_(ctx, 'WOULD CREATE folder ' + k);
          logRow_(ctx, 'folder', null, parent, null, 'setup', 'would create', '', { name: k });
        } else {
          folder = parent.createFolder(path[i]);
          logFolderCreated_(ctx, folder, parent);
          say_(ctx, 'CREATED folder ' + k);
        }
      }
      ctx.folderCache[k] = folder;
    }
    if (!folder) parentMissing = true;   // dry run: this one does not exist yet, so nothing below it does
    parent = folder;
  }
  return { folder: parent, created: created };
}

/**
 * Put a shortcut to the Branch-wide updates sheet (or, if the URL holds no file id, a small
 * text file with the link) named LINK_FILE_NAME in a chapter folder. Returns true if one was
 * created or would be created. Never duplicates: an existing file with that name is kept.
 */
function ensureChapterLink_(folder, path, ctx) {
  var label = pathToString(path) + '/' + LINK_FILE_NAME;
  if (folder) {
    var existing = folder.getFilesByName(LINK_FILE_NAME);
    if (existing.hasNext()) return false;
  }
  if (ctx.dryRun || !folder) {
    say_(ctx, 'WOULD ADD link ' + label);
    logRow_(ctx, 'file', null, folder, null, 'setup link', 'would create', BRANCH_UPDATES_SHEET_URL, { name: label });
    return true;
  }
  var targetId = driveIdFromUrl(BRANCH_UPDATES_SHEET_URL);
  var file;
  if (targetId && typeof Drive !== 'undefined' && Drive.Files) {
    var meta = Drive.Files.create({ name: LINK_FILE_NAME, mimeType: SHORTCUT_MIME, parents: [folder.getId()], shortcutDetails: { targetId: targetId } });
    file = DriveApp.getFileById(meta.id);
  } else if (targetId) {
    file = folder.createShortcut(targetId).setName(LINK_FILE_NAME);
  } else {
    file = folder.createFile(LINK_FILE_NAME + '.txt', 'Meetings, events and fundraisers are logged in the Branch-wide updates sheet:\n' + BRANCH_UPDATES_SHEET_URL + '\n', MimeType.PLAIN_TEXT);
  }
  logRow_(ctx, 'file', file, folder, null, 'setup link', 'created', BRANCH_UPDATES_SHEET_URL);
  say_(ctx, 'ADDED link ' + label);
  return true;
}

function logFolderCreated_(ctx, folder, parent) {
  logRow_(ctx, 'folder', folder, parent, null, 'setup', 'created', '');
}

/* ================================================================= runs and logging */

function asDryRun_(v) { return v !== false; }

function startRun_(fn, dryRun) {
  var problems = validateConfig();
  if (problems.length) throw new Error('Fix config.gs first:\n- ' + problems.join('\n- '));
  var lock = null;
  try { lock = LockService.getScriptLock(); if (!lock.tryLock(30000)) lock = null; } catch (e) { lock = null; }
  var ctx = {
    fn: fn, dryRun: dryRun, started: Date.now(), lock: lock,
    runId: Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyyMMdd-HHmmss') + '-' + Math.random().toString(36).slice(2, 6),
    lookedAt: 0, moves: 0, unsorted: 0, needsOwner: 0, sensitive: 0, skipped: 0, errors: 0,
    stoppedBecause: '', note: '', folderCache: {}, lines: [], rows: {},
  };
  Object.keys(TAB).forEach(function (k) { ctx.rows[TAB[k]] = []; });
  ctx.summary = function () {
    return [
      (dryRun ? 'DRY RUN ' : 'REAL RUN ') + fn + '  run id ' + ctx.runId,
      'looked at ' + ctx.lookedAt + ', ' + (dryRun ? 'would move ' : 'moved ') + ctx.moves + ' (' + ctx.unsorted + ' to ' + UNSORTED_NAME + '), needs owner ' + ctx.needsOwner + ', sensitive ' + ctx.sensitive + ', skipped ' + ctx.skipped + ', errors ' + ctx.errors,
      ctx.stoppedBecause ? 'stopped: ' + ctx.stoppedBecause : 'finished',
      'log: ' + logUrl_(),
    ].join('\n');
  };
  say_(ctx, (dryRun ? 'DRY RUN' : 'REAL RUN') + ' ' + fn + ' starting, run id ' + ctx.runId);
  return ctx;
}

function finishRun_(ctx) {
  try {
    var secs = Math.round((Date.now() - ctx.started) / 1000);
    ctx.rows[TAB.runs].push([new Date(ctx.started), ctx.runId, ctx.fn, ctx.dryRun ? 'yes' : 'no', ctx.lookedAt, ctx.moves, ctx.unsorted, ctx.needsOwner, ctx.sensitive, ctx.skipped, ctx.errors, ctx.stoppedBecause || ctx.note || '', secs]);
    flushRows_(ctx);
    Logger.log(ctx.summary());
  } finally {
    if (ctx.lock) { try { ctx.lock.releaseLock(); } catch (e) { /* ignore */ } }
  }
}

function overBudget_(ctx) { return Date.now() - ctx.started > TIME_BUDGET_MS; }

function say_(ctx, line) { ctx.lines.push(line); Logger.log(line); }

/**
 * One Log row. item/fromFolder/toFolder may be null; extra = { id, name, toName } fills in what
 * a null item or folder cannot.
 */
function logRow_(ctx, kind, item, fromFolder, toFolder, rule, result, note, extra) {
  extra = extra || {};
  ctx.rows[TAB.log].push([
    new Date(), ctx.runId, ctx.fn, kind,
    item ? item.getId() : (extra.id || ''),
    item ? item.getName() : (extra.name || ''),
    item ? item.getUrl() : '',
    fromFolder ? fromFolder.getName() : '', fromFolder ? fromFolder.getId() : '',
    toFolder ? toFolder.getName() : (extra.toName || ''), toFolder ? toFolder.getId() : '',
    rule, ctx.dryRun ? 'yes' : 'no', result, note || '',
  ]);
  if (ctx.rows[TAB.log].length >= 50) flushRows_(ctx);
}

function flushRows_(ctx) {
  Object.keys(ctx.rows).forEach(function (tabName) {
    var rows = ctx.rows[tabName];
    if (!rows.length) return;
    var sheet = getTab_(tabName);
    sheet.getRange(sheet.getLastRow() + 1, 1, rows.length, rows[0].length).setValues(rows);
    ctx.rows[tabName] = [];
  });
}

/** The log spreadsheet, created once and remembered in script properties. */
function getLogSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty(PROP_LOG_ID);
  if (id) { try { return SpreadsheetApp.openById(id); } catch (e) { /* fall through */ } }
  var it = DriveApp.getFilesByName(LOG_SPREADSHEET_NAME);
  while (it.hasNext()) {
    var f = it.next();
    if (f.getMimeType() === MimeType.GOOGLE_SHEETS && !f.isTrashed()) { props.setProperty(PROP_LOG_ID, f.getId()); return SpreadsheetApp.openById(f.getId()); }
  }
  var ss = SpreadsheetApp.create(LOG_SPREADSHEET_NAME);
  props.setProperty(PROP_LOG_ID, ss.getId());
  try {
    var rootId = props.getProperty(PROP_ROOT_ID);
    if (rootId) DriveApp.getFileById(ss.getId()).moveTo(DriveApp.getFolderById(rootId));
  } catch (e) { /* leaving it in My Drive is fine */ }
  return ss;
}

function getTab_(name) {
  var ss = getLogSpreadsheet_();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    // Reuse the empty default "Sheet1" for the first tab instead of leaving it around.
    var first = ss.getSheets()[0];
    if (first && first.getName() === 'Sheet1' && first.getLastRow() === 0) { first.setName(name); sheet = first; }
    else sheet = ss.insertSheet(name);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(HEADERS[name]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, HEADERS[name].length).setFontWeight('bold');
  }
  return sheet;
}

function logUrl_() {
  try { return getLogSpreadsheet_().getUrl(); } catch (e) { return '(log sheet not available: ' + (e && e.message || e) + ')'; }
}

/* ================================================================= buttons */
// The editor's Run button cannot pass arguments. Pick one of these from the function dropdown.
// "dry_" functions move nothing. "apply_" functions move files for real. Nothing else does.

function dry_setupStructure()   { return setupStructure(true); }
function apply_setupStructure() { return setupStructure(false); }

function dry_sortInbox()   { return sortInbox(true); }
function apply_sortInbox() { return sortInbox(false); }

function dry_migrateExisting()   { return migrateExisting(MIGRATE_SOURCE_FOLDER_ID, true); }
function apply_migrateExisting() { return migrateExisting(MIGRATE_SOURCE_FOLDER_ID, false); }

function dry_undoRun()   { return undoRun(UNDO_RUN_ID, true); }
function apply_undoRun() { return undoRun(UNDO_RUN_ID, false); }

function install_hourly_DryRun()  { return installTrigger(true); }
function install_hourly_ForReal() { return installTrigger(false); }

/** Log the planned folder tree as an indented outline, to paste into a message. No Drive calls. */
function dry_printTree() {
  var out = formatTreeOutline();
  Logger.log(out);
  return out;
}
