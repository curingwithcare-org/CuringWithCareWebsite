// A small in-memory stand-in for the Google services Code.gs uses: DriveApp (folders, files,
// shortcuts), SpreadsheetApp (the log sheet), PropertiesService, LockService, Session,
// Utilities and Logger. Enough to run setupStructure and sortInbox under node and look at
// what they would have done to Drive. Nothing here talks to Google.

const iter = (items) => {
  let i = 0;
  return { hasNext: () => i < items.length, next: () => items[i++] };
};

export const MIME = {
  FOLDER: "application/vnd.google-apps.folder",
  SHORTCUT: "application/vnd.google-apps.shortcut",
  GOOGLE_SHEETS: "application/vnd.google-apps.spreadsheet",
  PLAIN_TEXT: "text/plain",
};

class FakeFile {
  constructor(drive, name, parent, mimeType, owner) {
    this.drive = drive;
    this.id = drive.nextId("file");
    this.name = name;
    this.parent = parent;
    this.mimeType = mimeType;
    this.owner = owner || drive.me;
    this.lastUpdated = new Date(0);
    drive.byId.set(this.id, this);
  }
  getId() { return this.id; }
  getName() { return this.name; }
  setName(n) { this.name = n; return this; }
  getUrl() { return `https://drive.google.com/file/d/${this.id}`; }
  getMimeType() { return this.mimeType; }
  getLastUpdated() { return this.lastUpdated; }
  getOwner() { return { getEmail: () => this.owner }; }
  getParents() { return iter(this.parent ? [this.parent] : []); }
  isTrashed() { return false; }
  moveTo(folder) {
    if (this.parent) this.parent.files = this.parent.files.filter((f) => f !== this);
    folder.files.push(this);
    this.parent = folder;
    this.drive.moves++;
    return this;
  }
}

class FakeFolder {
  constructor(drive, name, parent) {
    this.drive = drive;
    this.id = drive.nextId("folder");
    this.name = name;
    this.parent = parent;
    this.folders = [];
    this.files = [];
    this.lastUpdated = new Date(0);
    drive.byId.set(this.id, this);
  }
  getId() { return this.id; }
  getName() { return this.name; }
  getUrl() { return `https://drive.google.com/drive/folders/${this.id}`; }
  getLastUpdated() { return this.lastUpdated; }
  getOwner() { return { getEmail: () => this.drive.me }; }
  getParents() { return iter(this.parent ? [this.parent] : []); }
  getFolders() { return iter([...this.folders]); }
  getFiles() { return iter([...this.files]); }
  getFoldersByName(n) { return iter(this.folders.filter((f) => f.name === n)); }
  getFilesByName(n) { return iter(this.files.filter((f) => f.name === n)); }
  createFolder(n) {
    const f = new FakeFolder(this.drive, n, this);
    this.folders.push(f);
    this.drive.foldersCreated++;
    return f;
  }
  createFile(name, content, mimeType) {
    const f = new FakeFile(this.drive, name, this, mimeType || MIME.PLAIN_TEXT);
    f.content = content;
    this.files.push(f);
    return f;
  }
  createShortcut(targetId) {
    const f = new FakeFile(this.drive, "shortcut", this, MIME.SHORTCUT);
    f.targetId = targetId;
    this.files.push(f);
    return f;
  }
  moveTo(folder) {
    if (this.parent) this.parent.folders = this.parent.folders.filter((f) => f !== this);
    folder.folders.push(this);
    this.parent = folder;
    this.drive.moves++;
    return this;
  }
  /** All folders below this one, depth first. */
  allFolders() { return this.folders.flatMap((f) => [f, ...f.allFolders()]); }
  allFiles() { return [...this.files, ...this.folders.flatMap((f) => f.allFiles())]; }
}

class FakeSheet {
  constructor(name) { this.name = name; this.rows = []; }
  getName() { return this.name; }
  setName(n) { this.name = n; return this; }
  getLastRow() { return this.rows.length; }
  appendRow(r) { this.rows.push([...r]); return this; }
  setFrozenRows() { return this; }
  getRange(row, col, numRows) {
    return {
      setValues: (vals) => { for (let i = 0; i < vals.length; i++) this.rows[row - 1 + i] = [...vals[i]]; },
      setFontWeight: () => {},
    };
  }
  getDataRange() { return { getValues: () => this.rows.map((r) => [...r]) }; }
}

class FakeSpreadsheet {
  constructor(id, name) { this.id = id; this.name = name; this.sheets = [new FakeSheet("Sheet1")]; }
  getId() { return this.id; }
  getUrl() { return `https://docs.google.com/spreadsheets/d/${this.id}`; }
  getSheets() { return [...this.sheets]; }
  getSheetByName(n) { return this.sheets.find((s) => s.name === n) || null; }
  insertSheet(n) { const s = new FakeSheet(n); this.sheets.push(s); return s; }
  /** Rows of one tab without the header, as plain arrays. */
  rowsOf(tabName) { const s = this.getSheetByName(tabName); return s ? s.rows.slice(1) : []; }
}

/** Build a fresh fake Google account. `me` is the account the script runs as. */
export function fakeGoogle({ me = "care@example.com" } = {}) {
  const drive = { me, byId: new Map(), counter: 0, foldersCreated: 0, moves: 0, spreadsheets: new Map() };
  drive.nextId = (kind) => `${kind}-${++drive.counter}`;
  drive.myDrive = new FakeFolder(drive, "My Drive", null);
  const props = new Map();
  const logLines = [];

  const DriveApp = {
    getRootFolder: () => drive.myDrive,
    getFolderById: (id) => {
      const f = drive.byId.get(id);
      if (!(f instanceof FakeFolder)) throw new Error(`No folder with id ${id}`);
      return f;
    },
    getFileById: (id) => {
      const f = drive.byId.get(id);
      if (!(f instanceof FakeFile)) throw new Error(`No file with id ${id}`);
      return f;
    },
    getFilesByName: (n) => iter(drive.myDrive.allFiles().filter((f) => f.name === n)),
  };

  const SpreadsheetApp = {
    create: (name) => {
      const file = new FakeFile(drive, name, drive.myDrive, MIME.GOOGLE_SHEETS);
      drive.myDrive.files.push(file);
      const ss = new FakeSpreadsheet(file.id, name);
      drive.spreadsheets.set(ss.id, ss);
      return ss;
    },
    openById: (id) => {
      const ss = drive.spreadsheets.get(id);
      if (!ss) throw new Error(`No spreadsheet with id ${id}`);
      return ss;
    },
  };

  const globals = {
    DriveApp,
    SpreadsheetApp,
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => props.get(k) ?? null, setProperty: (k, v) => { props.set(k, v); } }) },
    LockService: { getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }) },
    Session: { getScriptTimeZone: () => "UTC", getEffectiveUser: () => ({ getEmail: () => me }) },
    Utilities: { formatDate: () => "20260101-000000" },
    Logger: { log: (x) => { logLines.push(String(x)); } },
    MimeType: MIME,
    // No `Drive` advanced service on purpose: Code.gs must cope without it.
  };

  return {
    globals,
    drive,
    props,
    logLines,
    /** Lines of the execution log that start with the given prefix. */
    lines: (prefix) => logLines.filter((l) => l.startsWith(prefix)),
    /** The log spreadsheet, once a run has created it. */
    logSheet: () => [...drive.spreadsheets.values()][0] || null,
    FakeFolder,
    FakeFile,
  };
}
