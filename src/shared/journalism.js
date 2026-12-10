// Rules for the Journalism uploads that both the browser and the server need to agree on.
// Anything that decides whether a file or an email is acceptable lives here so the two
// sides can never drift apart.

export const MAX_FILE_BYTES = 15 * 1024 * 1024;
export const MAX_FILE_LABEL = "15 MB";

// Where files live inside the Blob store. The server refuses any other path.
export const BLOB_PREFIX = "journalism/files/";

// First-page thumbnails for PDFs, made in the browser at upload time. Small JPEGs only.
export const THUMB_PREFIX = "journalism/thumbs/";
export const MAX_THUMB_BYTES = 400 * 1024;
export const THUMB_MIME = "image/jpeg";

export const FILE_KINDS = {
  pdf: { label: "PDF", mime: "application/pdf", extensions: [".pdf"], inline: true, icon: "file-text" },
  docx: {
    label: "Word document",
    mime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    extensions: [".docx"],
    inline: false,
    icon: "file-text",
  },
  png: { label: "Image", mime: "image/png", extensions: [".png"], inline: true, icon: "image" },
  jpg: { label: "Image", mime: "image/jpeg", extensions: [".jpg", ".jpeg"], inline: true, icon: "image" },
};

export const ALLOWED_EXTENSIONS = Object.values(FILE_KINDS).flatMap((k) => k.extensions);
export const ACCEPT_ATTRIBUTE = ALLOWED_EXTENSIONS.join(",");
export const TYPES_SENTENCE = "a PDF, Word document (.docx), PNG or JPG";

export const LIMITS = { title: 120, description: 600, author: 80 };

/** "report.PDF" -> "pdf"; anything else -> null. */
export function kindForName(name) {
  const lower = String(name || "").toLowerCase();
  const dot = lower.lastIndexOf(".");
  if (dot < 0) return null;
  const ext = lower.slice(dot);
  return Object.keys(FILE_KINDS).find((k) => FILE_KINDS[k].extensions.includes(ext)) || null;
}

/**
 * Checks a File picked in the browser. Returns an error sentence or null when it is fine.
 * The server runs the same limits again, so this is only for a quick, friendly message.
 */
export function fileProblem(file) {
  if (!file) return "Choose a file to upload.";
  const kind = kindForName(file.name);
  if (!kind) return `That file type isn't supported. Upload ${TYPES_SENTENCE}.`;
  // Browsers sometimes report an empty or generic type for .docx; the extension decides then.
  if (file.type && file.type !== "application/octet-stream" && file.type !== FILE_KINDS[kind].mime) {
    return `That file doesn't look like a ${FILE_KINDS[kind].label.toLowerCase()}. Upload ${TYPES_SENTENCE}.`;
  }
  if (file.size === 0) return "That file is empty.";
  if (file.size > MAX_FILE_BYTES) return `That file is ${formatBytes(file.size)}. The limit is ${MAX_FILE_LABEL} per file.`;
  return null;
}

/** A Blob pathname the journalism team is allowed to upload to, or null. */
export function blobPathFor(fileName) {
  const kind = kindForName(fileName);
  if (!kind) return null;
  const base = String(fileName)
    .slice(0, String(fileName).lastIndexOf("."))
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
  return `${BLOB_PREFIX}${base || "file"}${FILE_KINDS[kind].extensions[0]}`;
}

export const isAllowedBlobPath = (pathname) => /^journalism\/files\/[a-z0-9][a-z0-9-]{0,59}(-[a-zA-Z0-9]+)?\.(pdf|docx|png|jpg)$/.test(pathname || "");

/** The thumbnail path that goes with a file path: "journalism/files/x.pdf" -> "journalism/thumbs/x.jpg". */
export function thumbPathFor(fileName) {
  const filePath = blobPathFor(fileName);
  if (!filePath) return null;
  const base = filePath.slice(BLOB_PREFIX.length, filePath.lastIndexOf("."));
  return `${THUMB_PREFIX}${base}.jpg`;
}

export const isAllowedThumbPath = (pathname) => /^journalism\/thumbs\/[a-z0-9][a-z0-9-]{0,59}(-[a-zA-Z0-9]+)?\.jpg$/.test(pathname || "");

/** "file", "thumb" or null: which kind of upload a Blob pathname is. */
export function blobPathKind(pathname) {
  if (isAllowedBlobPath(pathname)) return "file";
  if (isAllowedThumbPath(pathname)) return "thumb";
  return null;
}

export function formatBytes(n) {
  if (!Number.isFinite(n)) return "";
  if (n < 1024 * 1024) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / (1024 * 1024)).toFixed(n < 10 * 1024 * 1024 ? 1 : 0)} MB`;
}

/** Emails are compared trimmed and lowercased everywhere. */
export const normalizeEmail = (value) => (typeof value === "string" ? value.trim().toLowerCase() : "");

export const looksLikeEmail = (value) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);

/** "December 7, 2026" for a timestamp, in CARE's home time zone. */
export function formatDate(iso) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "America/New_York" });
}

export const NO_ACCESS_MESSAGE = "You don't have upload access. Ask the Director of Technology.";
