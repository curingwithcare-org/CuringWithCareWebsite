import { useState } from "react";
import Button from "../../src/shared/components/Button";
import Icon from "../../src/shared/components/Icon";
import Notice from "../../src/shared/components/journalism/Notice";
import TeamPage from "../../src/shared/components/journalism/TeamPage";
import { looksLikeEmail, normalizeEmail } from "../../src/shared/journalism";
import { ownerEmails } from "../../src/server/access";
import { teamPageProps } from "../../src/server/pages";
import { getUploaders } from "../../src/server/store";

export async function getServerSideProps(ctx) {
  return teamPageProps(ctx, "owner", async () => ({ owners: ownerEmails(), uploaders: await getUploaders() }));
}

const inputClass =
  "block w-full rounded-xl bg-paper px-4 py-3 text-ink ring-1 ring-inset ring-line placeholder:text-muted focus:bg-white focus:ring-care-500 focus-visible:outline-none";

export default function Access({ viewer, allowed, signInError, owners = [], uploaders: initial = [] }) {
  const [uploaders, setUploaders] = useState(initial);
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(null); // email being changed, "add" or "cleanup"
  const [error, setError] = useState(null);
  const [note, setNote] = useState(null);

  async function change(method, address) {
    setError(null);
    setNote(null);
    const target = normalizeEmail(address);
    if (!looksLikeEmail(target)) return setError("That doesn't look like an email address.");
    setBusy(method === "POST" ? "add" : target);
    try {
      const res = await fetch("/api/journalism/uploaders", { method, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: target }) });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Couldn't save that. Try again.");
      setUploaders(data.uploaders);
      if (method === "POST") {
        setEmail("");
        setNote(`${target} can post now. They sign in at curingwithcare.org/journalism/manage with that Google account.`);
      } else {
        setNote(`${target} can no longer post. Their files stay on the site.`);
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  }

  async function cleanup() {
    setError(null);
    setNote(null);
    setBusy("cleanup");
    try {
      const res = await fetch("/api/journalism/cleanup", { method: "POST" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Cleanup didn't run. Try again.");
      setNote(data.deleted === 0 ? `Checked ${data.scanned} files. Nothing to remove.` : `Removed ${data.deleted} unused ${data.deleted === 1 ? "file" : "files"} out of ${data.scanned}.`);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <TeamPage
      title="Who can post"
      path="/journalism/access"
      heading="Who can post."
      lead="Anyone on this list can sign in with that Google account and upload, edit or delete journalism posts. Changes apply the next time they load the page."
      viewer={viewer}
      allowed={allowed}
      signInError={signInError}
      need="owner"
    >
      <div className="grid gap-8 lg:grid-cols-2 lg:gap-12">
        <section className="rounded-band bg-white p-6 shadow-card md:p-8">
          <p className="text-eyebrow text-care-700">Uploaders</p>
          <h2 className="font-display text-h3 mt-2 font-semibold text-ink">The journalism team</h2>

          <form
            className="mt-5 flex flex-col gap-3 sm:flex-row"
            onSubmit={(e) => {
              e.preventDefault();
              change("POST", email);
            }}
          >
            <label className="sr-only" htmlFor="new-uploader">
              Google email address
            </label>
            <input
              id="new-uploader"
              type="email"
              className={inputClass}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="name@gmail.com"
              autoComplete="off"
              disabled={busy === "add"}
              required
            />
            <Button type="submit" icon="plus" disabled={busy === "add"} className="shrink-0 disabled:opacity-60">
              {busy === "add" ? "Adding…" : "Add"}
            </Button>
          </form>

          <Notice tone="error" className="mt-4">
            {error}
          </Notice>
          <Notice tone="success" className="mt-4">
            {note}
          </Notice>

          {uploaders.length === 0 ? (
            <p className="mt-5 text-[0.9375rem] text-ink-2">Nobody yet besides the owners. Add the Director of Journalism’s Google email above.</p>
          ) : (
            <ul className="mt-5 divide-y divide-line">
              {uploaders.map((u) => (
                <li key={u} className="flex items-center justify-between gap-4 py-2.5">
                  <span className="min-w-0 truncate text-[0.9375rem] text-ink">{u}</span>
                  <button
                    type="button"
                    onClick={() => change("DELETE", u)}
                    disabled={busy === u}
                    aria-label={`Remove ${u}`}
                    className="inline-flex min-h-11 shrink-0 items-center gap-1.5 rounded-full px-3 text-[0.9375rem] font-medium text-alert-700 hover:bg-alert-50 disabled:opacity-60"
                  >
                    <Icon name="x" size={16} />
                    {busy === u ? "Removing…" : "Remove"}
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <div className="flex flex-col gap-6">
          <section className="rounded-band bg-white p-6 ring-1 ring-inset ring-line md:p-8">
            <p className="text-eyebrow text-care-700">Owners</p>
            <h2 className="font-display text-h3 mt-2 font-semibold text-ink">Who can edit this list</h2>
            <ul className="mt-4 flex flex-col gap-1.5 text-[0.9375rem] text-ink">
              {owners.map((o) => (
                <li key={o}>{o}</li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-muted">Owners are set by the OWNER_EMAILS variable in the Vercel project, so changing them is a job for the Director of Technology.</p>
          </section>

          <section className="rounded-band bg-care-50 p-6 md:p-8">
            <p className="text-eyebrow text-care-700">Handing off</p>
            <h2 className="font-display text-h3 mt-2 font-semibold text-ink">When a new journalism lead starts</h2>
            <ol className="mt-4 list-decimal space-y-1.5 pl-5 text-[0.9375rem] text-ink-2">
              <li>Add the new lead’s Google email above.</li>
              <li>Remove the outgoing lead’s email.</li>
              <li>Send the new lead the link: curingwithcare.org/journalism/manage.</li>
            </ol>
          </section>

          <section className="rounded-band bg-white p-6 ring-1 ring-inset ring-line md:p-8">
            <p className="text-eyebrow text-care-700">Housekeeping</p>
            <h2 className="font-display text-h3 mt-2 font-semibold text-ink">Unused files</h2>
            <p className="mt-2 text-[0.9375rem] text-ink-2">If someone uploads a file and closes the tab before saving, the file stays in storage. This removes anything over an hour old that no post uses.</p>
            <Button variant="secondary" className="mt-4 disabled:opacity-60" onClick={cleanup} disabled={busy === "cleanup"} icon="trash">
              {busy === "cleanup" ? "Checking…" : "Remove unused files"}
            </Button>
          </section>
        </div>
      </div>
    </TeamPage>
  );
}
