import { signIn } from "next-auth/react";
import { useRouter } from "next/router";
import { useState } from "react";
import Notice from "./Notice";

function GoogleMark() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48" className="shrink-0">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.5l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.4 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.7c-.6 3-2.3 5.5-4.8 7.2l7.4 5.7c4.3-4 7.2-9.9 7.2-17.4z" />
      <path fill="#FBBC05" d="M10.5 28.7A14.6 14.6 0 0 1 9.5 24c0-1.6.3-3.2.8-4.7l-7.9-6.1A24 24 0 0 0 0 24c0 3.9.9 7.5 2.6 10.8l7.9-6.1z" />
      <path fill="#34A853" d="M24 48c6.3 0 11.7-2.1 15.6-5.7l-7.4-5.7c-2.1 1.4-4.8 2.3-8.2 2.3-6.3 0-11.6-4-13.5-9.6l-7.9 6.1C6.5 42.6 14.6 48 24 48z" />
    </svg>
  );
}

/** Shown on the team pages when nobody is signed in. */
export default function SignInCard({ error }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  return (
    <div className="max-w-md rounded-band bg-white p-6 shadow-card md:p-8">
      <p className="text-eyebrow text-care-700">Journalism team</p>
      <h2 className="font-display text-h3 mt-2 font-semibold text-ink">Sign in to post</h2>
      <p className="mt-2 text-[0.9375rem] text-ink-2">Use the Google account the Director of Technology has on the list. Nothing is shared with Google beyond your name and email.</p>
      <Notice tone="error" className="mt-4">
        {error}
      </Notice>
      <button
        type="button"
        disabled={busy}
        onClick={() => {
          setBusy(true);
          signIn("google", { redirectTo: router.pathname }).catch(() => setBusy(false));
        }}
        className="mt-6 inline-flex min-h-12 w-full items-center justify-center gap-3 rounded-full bg-white px-6 font-semibold text-ink ring-1 ring-inset ring-line transition-colors hover:bg-paper-2 disabled:opacity-60"
      >
        <GoogleMark />
        {busy ? "Opening Google…" : "Continue with Google"}
      </button>
    </div>
  );
}
