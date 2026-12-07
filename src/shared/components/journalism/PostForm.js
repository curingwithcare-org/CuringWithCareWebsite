import { useRef, useState } from "react";
import { upload } from "@vercel/blob/client";
import Button from "../Button";
import Icon from "../Icon";
import Notice from "./Notice";
import { ACCEPT_ATTRIBUTE, FILE_KINDS, LIMITS, MAX_FILE_LABEL, blobPathFor, fileProblem, formatBytes, kindForName } from "../../journalism";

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
  if (/client token|Failed to retrieve/i.test(msg)) return "We couldn't start the upload. You may no longer have upload access; reload the page to check.";
  if (/content type|not allowed/i.test(msg)) return "That file type isn't allowed. Upload a PDF, Word document (.docx), PNG or JPG.";
  if (/too large|size/i.test(msg)) return `That file is over the ${MAX_FILE_LABEL} limit.`;
  if (/network|fetch/i.test(msg)) return "The connection dropped during the upload. Check your internet and try again.";
  return msg || "Something went wrong. Try again.";
}

/**
 * Create a post (file required) or edit one (file optional; a new file replaces the old).
 * The file goes straight to Vercel Blob with a token from /api/journalism/upload, then the
 * details are saved through /api/journalism/posts.
 */
export default function PostForm({ post, defaultAuthor = "", onSaved, onCancel }) {
  const editing = Boolean(post);
  const [title, setTitle] = useState(post?.title || "");
  const [description, setDescription] = useState(post?.description || "");
  const [author, setAuthor] = useState(post?.author || defaultAuthor);
  const [file, setFile] = useState(null);
  const [stage, setStage] = useState(null); // { label, percent? } while working
  const [error, setError] = useState(null);
  const [done, setDone] = useState(null);
  const fileInput = useRef(null);
  const busy = stage !== null;

  function pick(f) {
    setDone(null);
    setFile(f || null);
    setError(f ? fileProblem(f) : null);
  }

  async function submit(e) {
    e.preventDefault();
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
      }
      setStage({ label: "Saving" });
      const res = await fetch(editing ? `/api/journalism/posts/${post.id}` : "/api/journalism/posts", {
        method: editing ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title, description, author, ...(uploaded ? { file: uploaded } : {}) }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Something went wrong. Try again.");
      onSaved(data.post);
      if (!editing) {
        setTitle("");
        setDescription("");
        setFile(null);
        if (fileInput.current) fileInput.current.value = "";
        setDone(`"${data.post.title}" is up on the Journalism page.`);
      }
    } catch (err) {
      setError(friendly(err));
    } finally {
      setStage(null);
    }
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-5" aria-busy={busy}>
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
        <label
          className={`mt-1.5 flex cursor-pointer items-center gap-4 rounded-xl border border-dashed px-4 py-4 transition-colors focus-within:ring-2 focus-within:ring-care-400 focus-within:ring-offset-2 ${
            file ? "border-care-400 bg-care-50" : "border-care-300 bg-paper hover:bg-white"
          } ${busy ? "pointer-events-none opacity-60" : ""}`}
        >
          <span className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-care-700 ring-1 ring-inset ring-care-200">
            <Icon name={file ? "paperclip" : "upload"} size={20} />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-medium text-ink">{file ? file.name : editing ? "Choose a new file (optional)" : "Choose a file"}</span>
            <span className="block text-sm text-muted">{file ? formatBytes(file.size) : `PDF, Word (.docx), PNG or JPG, up to ${MAX_FILE_LABEL}`}</span>
          </span>
          <input ref={fileInput} type="file" accept={ACCEPT_ATTRIBUTE} className="sr-only" disabled={busy} onChange={(e) => pick(e.target.files?.[0])} />
        </label>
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
        <Button type="submit" disabled={busy} icon={editing ? undefined : "upload"} className="disabled:opacity-60">
          {busy ? "Working…" : editing ? "Save changes" : "Post it"}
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
