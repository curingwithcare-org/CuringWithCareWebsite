import { useEffect, useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import Button from "../Button";
import Icon from "../Icon";
import Notice from "./Notice";
import { renderPdfThumbnail } from "./pdfThumbnail";
import { ACCEPT_ATTRIBUTE, FILE_KINDS, LIMITS, MAX_FILE_LABEL, THUMB_MIME, blobPathFor, fileProblem, formatBytes, kindForName, thumbPathFor } from "../../journalism";

const inputClass =
  "mt-1.5 block w-full rounded-xl bg-paper px-4 py-3 text-ink ring-1 ring-inset ring-line placeholder:text-muted focus:bg-white focus:ring-care-500 focus-visible:outline-none";

function Field({ label, hint, children }) {
  return (
    <label className="block text-[0.9375rem] font-medium text-ink">
      <span className="flex items-baseline justify-between gap-3">
        {label}
        {hint && <span className="text-xs font-normal text-muted">{hint}</span>}
      </span>
      {children}
    </label>
  );
}

/** Turns an error from the upload SDK or our API into a sentence a person can act on. */
function friendly(err) {
  const msg = err?.message || "";
  if (/thumbnail/i.test(msg)) return msg; // the server's own sentences about the preview picture
  if (/client token|Failed to retrieve/i.test(msg)) return "We couldn't start the upload. You may no longer have upload access; reload the page to check.";
  if (/content type|not allowed/i.test(msg)) return "That file type isn't allowed. Upload a PDF, Word document (.docx), PNG or JPG.";
  if (/too large|size/i.test(msg)) return `That file is over the ${MAX_FILE_LABEL} limit.`;
  if (/network|fetch/i.test(msg)) return "The connection dropped during the upload. Check your internet and try again.";
  return msg || "Something went wrong. Try again.";
}

const hasFiles = (e) => Array.from(e.dataTransfer?.types || []).includes("Files");

/**
 * The file picker: a dashed box that takes a dropped file or opens the normal picker on
 * click, Enter or Space. Dropped and picked files go through the same checks.
 */
function DropZone({ file, editing, disabled, onPick }) {
  const input = useRef(null);
  const depth = useRef(0); // drag enter/leave fire for every child; count them
  const [dragging, setDragging] = useState(false);

  // A file dropped outside the box would otherwise open in the tab and lose the form.
  useEffect(() => {
    const block = (e) => {
      if (hasFiles(e)) e.preventDefault();
    };
    window.addEventListener("dragover", block);
    window.addEventListener("drop", block);
    return () => {
      window.removeEventListener("dragover", block);
      window.removeEventListener("drop", block);
    };
  }, []);

  const open = () => {
    if (!disabled) input.current?.click();
  };

  return (
    <>
      <div
        role="button"
        tabIndex={disabled ? -1 : 0}
        aria-disabled={disabled || undefined}
        aria-label={file ? `${file.name} chosen. Drag a file here or click to choose a different one.` : "Drag a file here or click to choose."}
        onClick={open}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            open();
          }
        }}
        onDragEnter={(e) => {
          if (!hasFiles(e) || disabled) return;
          e.preventDefault();
          depth.current += 1;
          setDragging(true);
        }}
        onDragOver={(e) => {
          if (!hasFiles(e) || disabled) return;
          e.preventDefault();
          e.dataTransfer.dropEffect = "copy";
        }}
        onDragLeave={() => {
          depth.current = Math.max(0, depth.current - 1);
          if (depth.current === 0) setDragging(false);
        }}
        onDrop={(e) => {
          e.preventDefault();
          depth.current = 0;
          setDragging(false);
          if (disabled) return;
          const files = Array.from(e.dataTransfer?.files || []);
          if (files.length) onPick(files[0], files.length > 1 ? "Only one file per post: the first one was taken." : null);
        }}
        className={`mt-1.5 flex cursor-pointer select-none items-center gap-4 rounded-xl border-2 border-dashed px-4 py-5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-care-700 ${
          dragging ? "border-care-600 bg-care-100" : file ? "border-care-400 bg-care-50" : "border-care-300 bg-paper hover:bg-white"
        } ${disabled ? "pointer-events-none opacity-60" : ""}`}
      >
        <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-care-700 ring-1 ring-inset ring-care-200">
          <Icon name={file ? "paperclip" : "upload"} size={20} />
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-medium text-ink">{dragging ? "Drop it here" : file ? file.name : "Drag a file here or click to choose."}</span>
          <span className="block text-sm text-muted">
            {file ? `${formatBytes(file.size)} · drop or click to change it` : `${editing ? "Optional. " : ""}PDF, Word (.docx), PNG or JPG, up to ${MAX_FILE_LABEL}`}
          </span>
        </span>
      </div>
      <input
        ref={input}
        type="file"
        accept={ACCEPT_ATTRIBUTE}
        tabIndex={-1}
        aria-hidden="true"
        className="sr-only"
        disabled={disabled}
        onChange={(e) => {
          onPick(e.target.files?.[0] || null, null);
          e.target.value = ""; // so picking the same file again still fires a change
        }}
      />
    </>
  );
}

/** What the picked file looks like: image, first PDF page, or a labelled icon for Word. */
function Preview({ file, preview }) {
  if (!file || !preview) return null;
  const kind = FILE_KINDS[preview.kind];
  const label = `${kind?.label || "File"} · ${formatBytes(file.size)}`;
  return (
    <div className="mt-3 flex items-start gap-4 rounded-xl bg-paper p-3 ring-1 ring-inset ring-line" aria-live="polite">
      {preview.url ? (
        // A plain img on purpose: object URLs and Blob files should not go through Vercel's paid image optimizer.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={preview.url}
          alt={preview.kind === "pdf" ? `First page of ${file.name}` : `Preview of ${file.name}`}
          className="max-h-48 w-28 shrink-0 rounded-lg bg-white object-cover object-top ring-1 ring-line sm:w-36"
        />
      ) : (
        <span className="inline-flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-white text-care-700 ring-1 ring-inset ring-care-200">
          <Icon name={kind?.icon || "file-text"} size={28} />
        </span>
      )}
      <div className="min-w-0 text-sm">
        <p className="truncate font-medium text-ink">{file.name}</p>
        <p className="mt-0.5 text-muted">{label}</p>
        {preview.kind === "pdf" && preview.busy && <p className="mt-1 text-ink-2">Making a first-page preview…</p>}
        {preview.kind === "pdf" && !preview.busy && !preview.url && <p className="mt-1 text-ink-2">No preview could be made; the card will show a PDF icon.</p>}
        {preview.kind === "pdf" && preview.url && <p className="mt-1 text-ink-2">This first page becomes the card picture.</p>}
        {preview.kind === "docx" && <p className="mt-1 text-ink-2">Word files show as an icon on the card.</p>}
      </div>
    </div>
  );
}

/**
 * Create a post (file required) or edit one (file optional; a new file replaces the old).
 * The file goes straight to Vercel Blob with a token from /api/journalism/upload, a PDF's
 * first-page thumbnail follows it, then the details are saved through /api/journalism/posts.
 */
export default function PostForm({ post, defaultAuthor = "", onSaved, onCancel }) {
  const editing = Boolean(post);
  const [title, setTitle] = useState(post?.title || "");
  const [description, setDescription] = useState(post?.description || "");
  const [author, setAuthor] = useState(post?.author || defaultAuthor);
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState(null); // { kind, url?, thumb?, busy? }
  const [note, setNote] = useState(null);
  const [stage, setStage] = useState(null); // { label, percent? } while working
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);
  const previewUrl = useRef(null);
  const pickCount = useRef(0);
  const busy = stage !== null; // uploading or saving
  const preparing = Boolean(preview?.busy); // drawing a PDF's first page; typing is still fine

  function dropPreviewUrl() {
    if (previewUrl.current) URL.revokeObjectURL(previewUrl.current);
    previewUrl.current = null;
  }
  useEffect(
    () => () => {
      pickCount.current += 1; // a render still in flight must not create an object URL after unmount
      dropPreviewUrl();
    },
    []
  );

  async function pick(f, dropNote) {
    const token = (pickCount.current += 1);
    setDone(null);
    setNote(dropNote);
    setFile(f || null);
    dropPreviewUrl();
    const problem = f ? fileProblem(f) : null;
    setError(problem);
    if (!f || problem) return setPreview(null);
    const kind = kindForName(f.name);
    if (kind === "png" || kind === "jpg") {
      previewUrl.current = URL.createObjectURL(f);
      return setPreview({ kind, url: previewUrl.current });
    }
    if (kind !== "pdf") return setPreview({ kind });
    setPreview({ kind, busy: true });
    const thumb = await renderPdfThumbnail(f);
    if (token !== pickCount.current) return; // another file was picked meanwhile
    if (thumb) previewUrl.current = URL.createObjectURL(thumb);
    setPreview({ kind, url: previewUrl.current, thumb });
  }

  async function submit(e) {
    e.preventDefault();
    if (preparing) return;
    setError(null);
    setDone(null);
    if (!title.trim()) return setError("Add a title.");
    if (!author.trim()) return setError("Add the author's name.");
    if (!editing || file) {
      const problem = fileProblem(file);
      if (problem) return setError(problem);
    }
    try {
      let uploaded = null;
      let thumbnail = null;
      if (file) {
        setStage({ label: "Uploading", percent: 0 });
        const blob = await upload(blobPathFor(file.name), file, {
          access: "public",
          handleUploadUrl: "/api/journalism/upload",
          contentType: FILE_KINDS[kindForName(file.name)].mime,
          multipart: file.size > 5 * 1024 * 1024,
          onUploadProgress: ({ percentage }) => setStage({ label: "Uploading", percent: Math.round(percentage) }),
        });
        uploaded = { url: blob.url, name: file.name };
        if (preview?.thumb) {
          // A post without a thumbnail is fine (the card shows a PDF icon), so this never fails the post.
          setStage({ label: "Saving the preview" });
          try {
            const thumbBlob = await upload(thumbPathFor(file.name), preview.thumb, { access: "public", handleUploadUrl: "/api/journalism/upload", contentType: THUMB_MIME });
            thumbnail = { url: thumbBlob.url };
          } catch (err) {
            console.warn("journalism: thumbnail upload failed:", err?.message || err);
          }
        }
      }
      setStage({ label: "Saving" });
      const res = await fetch(editing ? `/api/journalism/posts/${post.id}` : "/api/journalism/posts", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, author, ...(uploaded ? { file: uploaded, thumbnail } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
      onSaved(data.post);
      if (!editing) {
        setTitle("");
        setDescription("");
        pick(null, null);
        setDone(`"${data.post.title}" is up on the Journalism page.`);
      }
    } catch (err) {
      setError(friendly(err));
    } finally {
      setStage(null);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" aria-busy={busy || preparing}>
      <Field label="Title" hint={`${title.length}/${LIMITS.title}`}>
        <input className={inputClass} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={LIMITS.title} required disabled={busy} placeholder="A nurse's day at Hillman" />
      </Field>
      <Field label="Short description" hint="optional">
        <textarea
          className={`${inputClass} min-h-24 resize-y`}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          maxLength={LIMITS.description}
          disabled={busy}
          placeholder="One or two sentences about what this is."
        />
      </Field>
      <Field label="Author">
        <input className={inputClass} value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={LIMITS.author} required disabled={busy} placeholder="Who wrote or made it" />
      </Field>

      <div>
        <p className="text-[0.9375rem] font-medium text-ink">{editing ? "Replace the file" : "File"}</p>
        <DropZone file={file} editing={editing} disabled={busy} onPick={pick} />
        {note && (
          <p role="status" className="mt-2 text-sm text-ink-2">
            {note}
          </p>
        )}
        <Preview file={file} preview={preview} />
        {editing && post.file && !file && (
          <p className="mt-2 text-sm text-muted">
            Currently: {post.file.name} ({formatBytes(post.file.size)})
          </p>
        )}
      </div>

      <Notice tone="error">{error}</Notice>
      <Notice tone="success">{done}</Notice>

      {stage && (
        <div role="progressbar" aria-label={stage.label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={stage.percent ?? undefined}>
          <div className="flex justify-between text-sm text-ink-2">
            <span>{stage.label}…</span>
            {stage.percent !== undefined && <span>{stage.percent}%</span>}
          </div>
          <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-care-100">
            <div className="h-full rounded-full bg-care-600 transition-[width] duration-200" style={{ width: `${stage.percent ?? 100}%` }} />
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-3">
        <Button type="submit" disabled={busy || preparing} icon={editing ? undefined : "upload"} className="disabled:opacity-60">
          {busy ? "Working…" : preparing ? "Preparing…" : editing ? "Save changes" : "Post it"}
        </Button>
        {onCancel && (
          <Button variant="ghost" onClick={onCancel} disabled={busy}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}
