import { useState } from "react";
import Icon from "../Icon";
import FileBadge from "./FileBadge";
import Notice from "./Notice";
import PostActions from "./PostActions";
import PostForm from "./PostForm";

/** One post in the manage list, with edit (inline form) and a two-step delete. */
export default function ManagedPost({ post, onChanged, onDeleted }) {
  const [mode, setMode] = useState("view"); // view | edit | confirm
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  async function remove() {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/journalism/posts/${post.id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't delete it. Try again.");
      onDeleted(post.id);
    } catch (err) {
      setError(err.message);
      setBusy(false);
      setMode("view");
    }
  }

  const byline = [post.author, post.dateLabel].filter(Boolean).join(" · ");
  const action = "inline-flex min-h-11 items-center gap-1.5 rounded-full px-3.5 text-[0.9375rem] font-medium transition-colors";

  return (
    <li className="rounded-card bg-white p-5 shadow-card md:p-6">
      {mode === "edit" ? (
        <>
          <p className="text-eyebrow text-care-700">Editing</p>
          <div className="mt-4">
            <PostForm
              post={post}
              onCancel={() => setMode("view")}
              onSaved={(updated) => {
                onChanged(updated);
                setMode("view");
              }}
            />
          </div>
        </>
      ) : (
        <>
          <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-2">
            <div className="min-w-0 flex-1">
              <FileBadge file={post.file} />
              <h3 className="font-display text-h3 mt-2 font-semibold text-ink">{post.title}</h3>
              {post.description && <p className="mt-1.5 whitespace-pre-line text-[0.9375rem] text-ink-2">{post.description}</p>}
              {byline && <p className="mt-2 text-sm text-muted">{byline}</p>}
            </div>
            <PostActions post={post} size="md" />
          </div>

          <Notice tone="error" className="mt-4">
            {error}
          </Notice>

          <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-line pt-4">
            {mode === "confirm" ? (
              <>
                <span role="alert" className="mr-2 text-[0.9375rem] text-ink-2">Delete this post and its file? This can’t be undone.</span>
                <button type="button" onClick={remove} disabled={busy} className={`${action} bg-alert-600 text-white hover:bg-alert-700 disabled:opacity-60`}>
                  {busy ? "Deleting…" : "Yes, delete"}
                </button>
                <button type="button" onClick={() => setMode("view")} disabled={busy} className={`${action} text-ink-2 hover:bg-paper-2`}>
                  Keep it
                </button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setMode("edit")} aria-label={`Edit ${post.title}`} className={`${action} text-care-800 hover:bg-care-50`}>
                  <Icon name="pencil" size={16} />
                  Edit
                </button>
                <button type="button" onClick={() => setMode("confirm")} aria-label={`Delete ${post.title}`} className={`${action} text-alert-700 hover:bg-alert-50`}>
                  <Icon name="trash" size={16} />
                  Delete
                </button>
              </>
            )}
          </div>
        </>
      )}
    </li>
  );
}
