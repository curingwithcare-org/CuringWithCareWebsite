// Prints what sortInbox would do for a list of realistic file names, in the same wording the
// real dry run writes to the log. No Google account needed:  node tools/drive-organizer/test/sample-dry-run.mjs
import { loadOrganizer } from "./load.mjs";

// One mapped uploader, to show the EMAIL_MAP rule. The checked-in EMAIL_MAP is empty.
const o = loadOrganizer({ EMAIL_MAP: { "chapterhead@example.com": "Branham High School" } });

const samples = [
  ["NA Pink Out photos 2026.zip"],
  ["DE Q2 check-in.docx"],
  ["Downingtown East bake sale fundraiser totals.xlsx"],
  ["Downingtown STEM meeting minutes 10-3"],
  ["design brief for the new website.pdf"],
  ["Final budget FY26.xlsx"],
  ["Board meeting minutes Nov 2026"],
  ["Instagram login info.txt"],
  ["NA bank deposit slip.pdf"],
  ["Interlake x Redmond joint event.jpg"],
  ["CARE logo wordmark.svg"],
  ["Seneca Valley roster 2026-27.csv"],
  ["Sponsorship deck template.pptx"],
  ["IMG_4521.HEIC", "chapterhead@example.com"],
  ["Redmond Pink Out flyer.png"],
];

const from = o.INBOX_NAME;
for (const [name, ownerEmail = ""] of samples) {
  const d = o.decideDestination({ name, ownerEmail });
  const who = ownerEmail ? `  [uploaded by ${ownerEmail}]` : "";
  if (d.action === "skip-sensitive") {
    console.log(`SENSITIVE, SKIPPED "${name}"${who}\n    ${d.rule}\n`);
  } else {
    console.log(`WOULD MOVE "${name}"${who}\n    ${from} -> ${o.pathToString(d.path)}\n    rule: ${d.rule}\n`);
  }
}
