// Unit tests for the matching logic. Run with:  node --test tools/drive-organizer/test/
import { test, describe } from "node:test";
import assert from "node:assert/strict";
import { loadOrganizer } from "./load.mjs";

const o = loadOrganizer();
const where = (name, ownerEmail = "") => o.decideDestination({ name, ownerEmail });
const pathOf = (name, ownerEmail = "") => o.pathToString(where(name, ownerEmail).path);

describe("config.gs", () => {
  test("has no problems", () => {
    assert.equal(o.validateConfig().length, 0, o.validateConfig().join("; "));
  });
  test("lists the ten departments, with Chapter Relations instead of Chapters", () => {
    const names = o.DEPARTMENTS.map((d) => d.name);
    assert.equal(names.length, 10);
    assert.ok(names.includes("Chapter Relations"));
    assert.ok(!names.includes("Chapters"));
  });
  test("inactive chapters are gone", () => {
    const text = JSON.stringify(o.CHAPTERS);
    for (const gone of ["Archmere", "Roanoke", "Hunterdon", "Robbinsville", "New Jersey", "Downingtown STEM Academy"]) {
      assert.ok(!text.includes(gone), `${gone} should not be in CHAPTERS`);
    }
  });
  test("Downingtown is a community chapter under Greater Philadelphia Region", () => {
    const d = o.findChapterByName("Downingtown (non-school-affiliated)");
    assert.ok(d);
    assert.equal(d.branch, "Greater Philadelphia Region");
    assert.equal(JSON.stringify([...d.aliases]), JSON.stringify(["Downingtown", "DE", "Downingtown East", "Downingtown STEM"]));
  });
  test("the Branch-wide updates URL is set, parses to a file id, and a bad URL is reported", () => {
    assert.equal(o.BRANCH_UPDATES_SHEET_URL, "https://docs.google.com/spreadsheets/d/17V2C2Lg63l9_Wj2LW8FyyBkaRkSR2a311WxB_rRqYuA/edit");
    assert.equal(o.driveIdFromUrl(o.BRANCH_UPDATES_SHEET_URL), "17V2C2Lg63l9_Wj2LW8FyyBkaRkSR2a311WxB_rRqYuA");
    assert.equal(o.LINK_FILE_NAME, "Log meetings, events and fundraisers here");
    const bad = loadOrganizer({ BRANCH_UPDATES_SHEET_URL: "docs.google.com/spreadsheets/d/abc" });
    assert.match(bad.validateConfig().join("\n"), /BRANCH_UPDATES_SHEET_URL should be a full https/);
    assert.deepEqual([...loadOrganizer({ BRANCH_UPDATES_SHEET_URL: "https://docs.google.com/spreadsheets/d/1AbC_dEf-GhIjK/edit#gid=0" }).validateConfig()], []);
  });
  test("driveIdFromUrl reads the id out of Sheets and Drive links", () => {
    assert.equal(o.driveIdFromUrl("https://docs.google.com/spreadsheets/d/1AbC_dEf-GhIjK/edit#gid=0"), "1AbC_dEf-GhIjK");
    assert.equal(o.driveIdFromUrl("https://drive.google.com/open?id=1AbC_dEf-GhIjK"), "1AbC_dEf-GhIjK");
    assert.equal(o.driveIdFromUrl("https://example.com/not-a-drive-link"), null);
    assert.equal(o.driveIdFromUrl(""), null);
  });
  test("a rule with no subfolder on either side is reported", () => {
    const bad = loadOrganizer();
    bad.SUBFOLDER_RULES = [...bad.SUBFOLDER_RULES, { keywords: ["fundraiser"], chapter: null, department: null }];
    assert.match(bad.validateConfig().join("\n"), /has no chapter or department subfolder/);
  });
  test("isChapterRootPath", () => {
    assert.equal(o.isChapterRootPath(["Branches & Chapters", "Seattle, WA", "Redmond High School"]), true);
    assert.equal(o.isChapterRootPath(["Branches & Chapters", "Seattle, WA", "Redmond High School", "Paperwork"]), false);
    assert.equal(o.isChapterRootPath(["Departments", "Tech", "Projects"]), false);
  });
  test("a bad EMAIL_MAP value is reported", () => {
    const bad = loadOrganizer({ EMAIL_MAP: { "x@example.com": "Marketng" } });
    assert.match(bad.validateConfig().join("\n"), /EMAIL_MAP: "x@example.com" points to "Marketng"/);
  });
  test("an alias shared by two chapters is reported", () => {
    const bad = loadOrganizer();
    bad.CHAPTERS = bad.CHAPTERS.map((c) => (c.name === "Redmond High School" ? { ...c, aliases: [...c.aliases, "NA"] } : c));
    assert.match(bad.validateConfig().join("\n"), /alias "NA" is used by both/);
  });
});

describe("folder tree", () => {
  const paths = o.buildFolderTree().map(o.pathToString);
  test("has the expected shape: 2 root items + 51 department + 88 chapter + 5 misc = 146 folders", () => {
    assert.equal(paths.length, 146);
    assert.equal(new Set(paths).size, paths.length, "no duplicate paths");
  });
  test("root level", () => {
    assert.ok(paths.includes("00 Inbox"));
    assert.ok(paths.includes("_Unsorted"));
    assert.ok(paths.includes("Departments"));
    assert.ok(paths.includes("Branches & Chapters"));
    assert.ok(paths.includes("Miscellaneous"));
  });
  test("every department has its four subfolders", () => {
    for (const d of o.DEPARTMENTS) for (const s of ["Meeting Notes", "Projects", "Templates", "Archive"]) {
      assert.ok(paths.includes(`Departments/${d.name}/${s}`), `Departments/${d.name}/${s}`);
    }
  });
  test("every chapter has its two subfolders, 15 branches, 24 chapters", () => {
    const branches = new Set(o.CHAPTERS.map((c) => c.branch));
    assert.equal(branches.size, 15);
    assert.equal(o.CHAPTERS.length, 24);
    for (const c of o.CHAPTERS) for (const s of ["Photos & Flyers", "Paperwork"]) {
      assert.ok(paths.includes(`Branches & Chapters/${c.branch}/${c.name}/${s}`), `${c.name}/${s}`);
    }
    assert.ok(paths.includes("Branches & Chapters/Greater Philadelphia Region/Downingtown (non-school-affiliated)/Photos & Flyers"));
    assert.ok(!paths.some((p) => /Meetings & Attendance|Events & Photos|Fundraisers|Quarterly Check-ins/.test(p)), "old chapter subfolders are gone");
  });
  test("miscellaneous", () => {
    for (const s of ["Brand & Logos", "Org Documents", "Competitions", "Past Years"]) assert.ok(paths.includes(`Miscellaneous/${s}`));
  });
  test("parents come before children", () => {
    const seen = new Set();
    for (const p of o.buildFolderTree()) {
      if (p.length > 1) assert.ok(seen.has(o.pathToString(p.slice(0, -1))), `parent of ${o.pathToString(p)} listed first`);
      seen.add(o.pathToString(p));
    }
  });
});

describe("whole-word matching", () => {
  test("short aliases never match inside words", () => {
    assert.equal(o.nameHasKeyword("design.pdf", "DE"), false);
    assert.equal(o.nameHasKeyword("Design brief for the new website.pdf", "DE"), false);
    assert.equal(o.nameHasKeyword("final.docx", "NA"), false);
    assert.equal(o.nameHasKeyword("Final budget FY26.xlsx", "NA"), false);
    assert.equal(o.nameHasKeyword("Nationals results.pdf", "NA"), false);
    assert.equal(o.nameHasKeyword("DE2026.pdf", "DE"), false);
    assert.equal(o.nameHasKeyword("code.de", "DE"), true, "a standalone token still counts, whatever the case");
  });
  test("short aliases match as standalone tokens, any case, any separator", () => {
    assert.equal(o.nameHasKeyword("DE minutes.pdf", "DE"), true);
    assert.equal(o.nameHasKeyword("pink-out_DE.jpg", "DE"), true);
    assert.equal(o.nameHasKeyword("de q2 check-in", "DE"), true);
    assert.equal(o.nameHasKeyword("NA Pink Out photos 2026.zip", "NA"), true);
    assert.equal(o.nameHasKeyword("(NA) attendance", "NA"), true);
  });
  test("longer keywords are whole words too", () => {
    assert.equal(o.nameHasKeyword("remarketing.pdf", "marketing"), false);
    assert.equal(o.nameHasKeyword("Marketing plan.pdf", "marketing"), true);
    assert.equal(o.nameHasKeyword("techno party.jpg", "tech"), false);
    assert.equal(o.nameHasKeyword("Tech-team notes", "tech"), true);
    assert.equal(o.nameHasKeyword("Northwest flyer", "North Creek"), false);
  });
  test("phrases ignore punctuation differences and case", () => {
    assert.equal(o.nameHasKeyword("Social-Media calendar.xlsx", "social media"), true);
    assert.equal(o.nameHasKeyword("social_media_plan", "social media"), true);
    assert.equal(o.nameHasKeyword("Q2 CHECK-IN.docx", "check in"), true);
    assert.equal(o.nameHasKeyword("R&D rubric.pdf", "r&d"), true);
  });
  test("the chapter's own name matches, not only aliases", () => {
    assert.equal(o.findChapterMatches("Seneca Valley High School charter.pdf")[0].chapter.name, "Seneca Valley High School");
  });
});

describe("sensitive names are never moved", () => {
  for (const name of ["Instagram login info.txt", "NA bank deposit slip.pdf", "PASSWORDS.xlsx", "api_key.env", "Vercel token.txt", "SSN form.pdf", "shared credentials", "secret santa list.docx"]) {
    test(name, () => {
      const d = where(name);
      assert.equal(d.action, "skip-sensitive");
      assert.equal(d.path, null);
    });
  }
  test("ordinary names are not flagged", () => {
    for (const name of ["Pink Out photos.zip", "Bake sale sign-ups", "Lake Stevens attendance"]) {
      assert.notEqual(where(name).action, "skip-sensitive", name);
    }
  });
});

describe("decideDestination", () => {
  test("chapter alias + subfolder keyword", () => {
    assert.equal(pathOf("NA Pink Out photos 2026.zip"), "Branches & Chapters/Pittsburgh, PA/North Allegheny/Photos & Flyers");
    assert.equal(pathOf("Redmond Pink Out flyer.png"), "Branches & Chapters/Seattle, WA/Redmond High School/Photos & Flyers");
    assert.equal(pathOf("Interlake event poster.pdf"), "Branches & Chapters/Seattle, WA/Interlake High School/Photos & Flyers");
  });
  test("Downingtown aliases all land in the community chapter", () => {
    const base = "Branches & Chapters/Greater Philadelphia Region/Downingtown (non-school-affiliated)";
    assert.equal(pathOf("DE Q3 attendance.xlsx"), base, "no subfolder keyword, so the chapter folder itself");
    assert.equal(pathOf("Downingtown East bake sale fundraiser totals.xlsx"), base, "fundraisers too");
    assert.equal(pathOf("Downingtown STEM meeting minutes 10-3"), base, "meetings too");
    assert.equal(pathOf("Downingtown East bake sale flyer.pdf"), `${base}/Photos & Flyers`);
    assert.equal(pathOf("downingtown roster.csv"), `${base}/Paperwork`);
    assert.equal(pathOf("Downingtown advisor agreement.pdf"), `${base}/Paperwork`);
    assert.equal(pathOf("Downingtown charter application 2027.docx"), `${base}/Paperwork`);
    assert.equal(pathOf("Downingtown.pdf"), base, "no subfolder keyword: the chapter folder itself");
  });
  test("quarterly check-ins go to Operations/Meeting Notes before any chapter match", () => {
    const ops = "Departments/Operations/Meeting Notes";
    for (const name of ["DE Q2 check-in.docx", "North Allegheny QM notes", "Seneca Valley quarterly check in Oct.gdoc", "QMs schedule spring.xlsx", "Redmond checkin photos.zip", "Marketing check-in.gdoc"]) {
      const d = where(name);
      assert.equal(o.pathToString(d.path), ops, name);
      assert.match(d.rule, /^override "quarterly check-in" via/);
    }
  });
  test("QM is a strict token: it does not fire inside other words", () => {
    assert.equal(pathOf("Redmond QMX roster.pdf"), "Branches & Chapters/Seattle, WA/Redmond High School/Paperwork");
    assert.equal(pathOf("Interlake q2 photos.zip"), "Branches & Chapters/Seattle, WA/Interlake High School/Photos & Flyers", "q2 alone is not a check-in word");
    assert.equal(where("Instagram login check-in.txt").action, "skip-sensitive", "the safety check still runs first");
  });
  test("an override pointing at a folder that is not in the tree is reported", () => {
    const bad = loadOrganizer();
    bad.OVERRIDE_RULES = [{ label: "x", keywords: ["foo"], path: ["Departments", "Nope"] }];
    assert.match(bad.validateConfig().join("; "), /OVERRIDE_RULES: "x" points to "Departments\/Nope"/);
  });
  test("a chapter match beats a department keyword", () => {
    assert.equal(pathOf("Marketing flyer DE.pdf"), "Branches & Chapters/Greater Philadelphia Region/Downingtown (non-school-affiliated)/Photos & Flyers");
  });
  test("'DE' inside 'design' and 'NA' inside 'final' do not route to chapters", () => {
    assert.equal(pathOf("design brief for the new website.pdf"), "Departments/Tech");
    assert.equal(pathOf("Final budget FY26.xlsx"), "Departments/Finance");
  });
  test("department + subfolder", () => {
    assert.equal(pathOf("Board meeting minutes Nov 2026"), "Departments/Administration/Meeting Notes");
    assert.equal(pathOf("Sponsorship deck template.pptx"), "Departments/Sponsorships/Templates");
    assert.equal(pathOf("Website redesign plan.docx"), "Departments/Tech/Projects");
    assert.equal(pathOf("Old ops handbook 2023"), "Departments/Operations/Archive");
  });
  test("Chapter Relations department does not collide with chapter matching", () => {
    assert.equal(pathOf("Chapter Relations onboarding checklist.pdf"), "Departments/Chapter Relations");
    assert.equal(where("Chapters overview.pdf").action, "unsorted", "'chapters' alone is not a keyword");
  });
  test("chapter-only keywords fall to the department root, and department-only ones to the chapter root", () => {
    assert.equal(pathOf("Marketing event flyer.pdf"), "Departments/Marketing");
    assert.equal(pathOf("Seneca Valley meeting agenda.gdoc"), "Branches & Chapters/Pittsburgh, PA/Seneca Valley High School");
    assert.equal(pathOf("Seneca Valley template.docx"), "Branches & Chapters/Pittsburgh, PA/Seneca Valley High School");
  });
  test("miscellaneous", () => {
    assert.equal(pathOf("CARE logo wordmark.svg"), "Miscellaneous/Brand & Logos");
    assert.equal(pathOf("Bylaws 2024.pdf"), "Miscellaneous/Org Documents");
    assert.equal(pathOf("Essay competition rules.docx"), "Miscellaneous/Competitions");
  });
  test("department beats miscellaneous", () => {
    assert.equal(pathOf("Research competition rubric.pdf"), "Departments/Research & Development");
  });
  test("two chapters means _Unsorted, not a guess", () => {
    const d = where("Interlake x Redmond joint event.jpg");
    assert.equal(d.action, "unsorted");
    assert.equal(o.pathToString(d.path), "_Unsorted");
    assert.match(d.rule, /ambiguous: names chapters "Interlake High School" and "Redmond High School"/);
  });
  test("two departments means _Unsorted", () => {
    const d = where("Finance and marketing sync.gdoc");
    assert.equal(d.action, "unsorted");
    assert.match(d.rule, /ambiguous: names departments/);
  });
  test("nothing matches means _Unsorted", () => {
    const d = where("IMG_4521.HEIC");
    assert.equal(d.action, "unsorted");
    assert.equal(d.rule, "no chapter, department or email rule matched");
  });
  test("EMAIL_MAP is the last resort and is case-insensitive", () => {
    const m = loadOrganizer({ EMAIL_MAP: { "Head@Example.com": "Branham High School", "mkt@example.com": "Marketing" } });
    const p = (name, email) => m.pathToString(m.decideDestination({ name, ownerEmail: email }).path);
    assert.equal(p("IMG_4521.HEIC", "head@example.com"), "Branches & Chapters/San Jose, CA/Branham High School");
    assert.equal(p("meeting notes.gdoc", "head@example.com"), "Branches & Chapters/San Jose, CA/Branham High School");
    assert.equal(p("untitled.pdf", "mkt@example.com"), "Departments/Marketing");
    assert.equal(p("NA attendance.xlsx", "mkt@example.com"), "Branches & Chapters/Pittsburgh, PA/North Allegheny", "a name match wins over the email");
    assert.equal(m.decideDestination({ name: "untitled.pdf", ownerEmail: "nobody@example.com" }).action, "unsorted");
  });
  test("every path in a move decision is a path from buildFolderTree", () => {
    const tree = new Set(o.buildFolderTree().map(o.pathToString));
    for (const name of ["NA Pink Out photos.zip", "Finance budget", "CARE logo", "Downingtown.pdf", "Tech template", "Hyderabad fundraiser"]) {
      const d = where(name);
      assert.equal(d.action, "move", name);
      assert.ok(tree.has(o.pathToString(d.path)), `${name} -> ${o.pathToString(d.path)} exists in the tree`);
    }
  });
});
