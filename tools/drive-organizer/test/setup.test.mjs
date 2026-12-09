// setupStructure and the printable outline, run against a fake Drive. Run with:
//   node --test tools/drive-organizer/test/
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { loadOrganizer } from "./load.mjs";
import { fakeGoogle } from "./fake-google.mjs";

const TREE_SIZE = 147;   // the CARE root + 146 folders below it
const CHAPTER_COUNT = 24;

function fresh(overrides = {}) {
  const g = fakeGoogle();
  const o = loadOrganizer(overrides, { withCode: true, globals: g.globals });
  return { g, o };
}

const expectedPaths = (o) => ["CARE", ...o.buildFolderTree().map((p) => o.pathToString(p))];

describe("dry_setupStructure on an empty account", () => {
  const { g, o } = fresh();
  const note = o.setupStructure(true);

  test("summary says the whole tree would be created and nothing exists", () => {
    assert.match(note, new RegExp(`^${TREE_SIZE} folder\\(s\\) would be created, 0 already there`));
    assert.match(note, new RegExp(`${CHAPTER_COUNT} link\\(s\\) to the Branch-wide updates sheet would be added`));
  });
  test("every folder of the tree is listed as WOULD CREATE, each once", () => {
    const listed = g.lines("WOULD CREATE").map((l) => l.replace(/^WOULD CREATE (folder |root folder ")/, "").replace(/" in My Drive$/, ""));
    assert.equal(listed.length, TREE_SIZE);
    assert.deepEqual(listed.sort(), expectedPaths(o).sort());
  });
  test("children of a folder that would be created are listed too", () => {
    const listed = g.lines("WOULD CREATE");
    assert.ok(listed.some((l) => l.endsWith("Departments/Operations/Meeting Notes")));
    assert.ok(listed.some((l) => l.endsWith("Branches & Chapters/Pittsburgh, PA/North Allegheny/Paperwork")));
    assert.ok(listed.some((l) => l.endsWith("Miscellaneous/Past Years")));
  });
  test("a shortcut would be added in every chapter folder", () => {
    assert.equal(g.lines("WOULD ADD link").length, CHAPTER_COUNT);
  });
  test("Drive is untouched: no folders, no moves, only the log spreadsheet", () => {
    assert.equal(g.drive.foldersCreated, 0);
    assert.equal(g.drive.moves, 0);
    assert.equal(g.drive.myDrive.allFolders().length, 0);
    assert.equal(g.drive.myDrive.allFiles().length, 1, "the log spreadsheet itself");
  });
  test("the Log tab has one 'would create' row per folder, all marked dry run", () => {
    const rows = g.logSheet().rowsOf("Log");
    const wouldCreate = rows.filter((r) => r[13] === "would create" && r[11] === "setup");
    assert.equal(wouldCreate.length, TREE_SIZE);
    assert.ok(rows.every((r) => r[12] === "yes"));
    assert.equal(g.logSheet().rowsOf("Runs").length, 1);
  });
});

describe("dry_setupStructure on a partly built account", () => {
  const { g, o } = fresh();
  const care = g.drive.myDrive.createFolder("CARE");
  care.createFolder("Departments").createFolder("Operations");
  g.drive.foldersCreated = 0;
  const note = o.setupStructure(true);

  test("counts the three existing folders and lists the rest", () => {
    assert.match(note, new RegExp(`^${TREE_SIZE - 3} folder\\(s\\) would be created, 3 already there`));
    const listed = g.lines("WOULD CREATE");
    assert.equal(listed.length, TREE_SIZE - 3);
    assert.ok(listed.some((l) => l.endsWith("Departments/Operations/Meeting Notes")), "child of an existing folder");
    assert.ok(listed.some((l) => l.endsWith("Departments/Marketing/Archive")), "grandchild of a would-be folder");
    assert.ok(!listed.some((l) => l.endsWith(" Departments") || l.endsWith("Departments/Operations")));
    assert.equal(g.drive.foldersCreated, 0);
  });
});

describe("apply_setupStructure", () => {
  const { g, o } = fresh();
  const note = o.setupStructure(false);

  test("creates the whole tree and the shortcuts", () => {
    assert.match(note, new RegExp(`^${TREE_SIZE} folder\\(s\\) created, 0 already there, ${CHAPTER_COUNT} link\\(s\\)`));
    assert.equal(g.drive.myDrive.allFolders().length, TREE_SIZE);
    const names = g.drive.myDrive.allFolders().map((f) => {
      const parts = [];
      for (let x = f; x && x.name !== "My Drive"; x = x.parent) parts.unshift(x.name);
      return parts.join("/");
    });
    assert.deepEqual(names.sort(), expectedPaths(o).map((p) => (p === "CARE" ? p : `CARE/${p}`)).sort());
    const shortcuts = g.drive.myDrive.allFiles().filter((f) => f.name === o.LINK_FILE_NAME);
    assert.equal(shortcuts.length, CHAPTER_COUNT);
    assert.ok(shortcuts.every((f) => f.targetId === "17V2C2Lg63l9_Wj2LW8FyyBkaRkSR2a311WxB_rRqYuA"));
    assert.equal(g.props.get("CARE_ROOT_FOLDER_ID"), g.drive.myDrive.getFoldersByName("CARE").next().getId());
  });
  test("the log spreadsheet lives inside the CARE folder", () => {
    const care = g.drive.myDrive.getFoldersByName("CARE").next();
    assert.ok(care.files.some((f) => f.name === o.LOG_SPREADSHEET_NAME));
  });
  test("a second dry run finds everything in place", () => {
    const before = g.drive.foldersCreated;
    const again = o.setupStructure(true);
    assert.match(again, new RegExp(`^0 folder\\(s\\) would be created, ${TREE_SIZE} already there, 0 link\\(s\\)`));
    assert.equal(g.drive.foldersCreated, before);
  });
  test("a second real run creates nothing: no duplicates", () => {
    const again = o.setupStructure(false);
    assert.match(again, new RegExp(`^0 folder\\(s\\) created, ${TREE_SIZE} already there, 0 link\\(s\\)`));
    assert.equal(g.drive.myDrive.allFolders().length, TREE_SIZE);
    assert.equal(g.drive.myDrive.allFiles().filter((f) => f.name === o.LINK_FILE_NAME).length, CHAPTER_COUNT);
  });
});

describe("formatTreeOutline / dry_printTree", () => {
  test("is pure: works with no Google services at all", () => {
    const o = loadOrganizer();
    const out = o.formatTreeOutline();
    const lines = out.split("\n");
    assert.equal(lines[0], "CARE");
    assert.equal(lines[1], "  00 Inbox");
    assert.equal(lines.at(-1), `${TREE_SIZE} folders, ${CHAPTER_COUNT} shortcuts`);
    const folderLines = lines.filter((l) => l.trim() && !l.includes("(shortcut") && !/^\d+ folders/.test(l));
    assert.equal(folderLines.length, TREE_SIZE);
  });
  test("chapters sit under their branch, subfolders under their chapter", () => {
    const lines = loadOrganizer().formatTreeOutline().split("\n");
    const i = lines.indexOf("    Greater Philadelphia Region");
    assert.ok(i > 0);
    assert.equal(lines[i + 1], "      Downingtown (non-school-affiliated)");
    assert.equal(lines[i + 2], "        Log meetings, events and fundraisers here  (shortcut to the Branch-wide updates sheet)");
    assert.equal(lines[i + 3], "        Photos & Flyers");
    assert.equal(lines[i + 4], "        Paperwork");
    const j = lines.indexOf("    Operations");
    assert.equal(lines[j + 1], "      Meeting Notes");
  });
  test("without a sheet URL there are no shortcut lines", () => {
    const o = loadOrganizer({ BRANCH_UPDATES_SHEET_URL: "" });
    const out = o.formatTreeOutline();
    assert.ok(!out.includes("(shortcut"));
    assert.ok(out.endsWith(`${TREE_SIZE} folders`));
  });
  test("dry_printTree logs the same outline and touches nothing", () => {
    const { g, o } = fresh();
    const out = o.dry_printTree();
    assert.equal(out, o.formatTreeOutline());
    assert.equal(g.logLines.at(-1), out);
    assert.equal(g.drive.foldersCreated, 0);
    assert.equal(g.drive.spreadsheets.size, 0, "no log sheet is created");
  });
});
