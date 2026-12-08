import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import Button from "./Button";
import Icon from "./Icon";

/**
 * Every chapter as a logo tile, A to Z. Clicking one opens a small dialog with the school, its
 * branch, chapter heads and recent events. A chapter without a logo (most of them, for now) gets
 * the CARE logo on a green tile; to swap it, drop a square PNG into public/chapters/ and set
 * `logo` on the chapter in data/chapters.js. `chapters` comes from getStaticProps on /branches.
 */
export default function ChapterLogoGrid({ chapters }) {
  const [openId, setOpenId] = useState(null);
  const dialogRef = useRef(null);
  const openerRef = useRef(null);
  const active = openId ? chapters.find((c) => c.id === openId) || null : null;

  // The native <dialog> gives us focus trapping, Escape and a backdrop without a library.
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    if (active && !dialog.open) dialog.showModal();
    if (!active && dialog.open) dialog.close();
    document.body.style.overflow = active ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [active]);

  const open = (event, id) => {
    openerRef.current = event.currentTarget;
    setOpenId(id);
  };
  const close = () => {
    setOpenId(null);
    openerRef.current?.focus();
  };

  return (
    <>
      <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8">
        {chapters.map((chapter) => (
          <li key={chapter.id}>
            <button
              type="button"
              onClick={(e) => open(e, chapter.id)}
              aria-haspopup="dialog"
              aria-label={`${chapter.school}, ${chapter.region}`}
              className="group flex h-full w-full flex-col items-center gap-2 rounded-card bg-white p-3 ring-1 ring-inset ring-line transition-colors hover:bg-care-50 hover:ring-care-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-care-700"
            >
              <LogoTile chapter={chapter} />
              <span className="line-clamp-2 text-center text-xs font-medium leading-tight text-ink">{chapter.school}</span>
            </button>
          </li>
        ))}
      </ul>

      {/* Closing: Escape fires onClose; a click on the backdrop lands on the <dialog> itself. */}
      <dialog
        ref={dialogRef}
        onClose={close}
        onClick={(e) => e.target === e.currentTarget && close()}
        aria-labelledby="chapter-dialog-title"
        className="m-auto max-h-[90svh] w-[min(92vw,32rem)] overflow-y-auto rounded-band bg-white p-0 text-ink shadow-card backdrop:bg-care-900/60"
      >
        {active && <ChapterDetails chapter={active} onClose={close} />}
      </dialog>
    </>
  );
}

function LogoTile({ chapter }) {
  return (
    <span className="relative block aspect-square w-full overflow-hidden rounded-xl bg-paper-2">
      {chapter.logo ? (
        <Image src={chapter.logo} alt="" fill sizes="(min-width: 1024px) 12vw, (min-width: 640px) 25vw, 33vw" className="object-contain p-2" />
      ) : (
        <span className="absolute inset-0 flex items-center justify-center bg-linear-to-br from-care-100 to-care-200">
          <span className="relative block h-1/2 w-1/2 rounded-full bg-white shadow-sm">
            <Image src="/logo.png" alt="" fill sizes="96px" className="object-contain p-1.5" />
          </span>
        </span>
      )}
    </span>
  );
}

function ChapterDetails({ chapter, onClose }) {
  const heads = chapter.heads || [];
  const events = chapter.events || [];
  return (
    <div className="p-6 md:p-8">
      <div className="flex items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="text-eyebrow text-care-700">{chapter.region}</p>
          <h2 id="chapter-dialog-title" className="font-display text-h3 mt-2 flex flex-wrap items-center gap-2 font-semibold text-ink">
            {chapter.school}
            {chapter.is_new && <span className="rounded-full bg-care-200 px-2 py-0.5 text-xs font-semibold text-care-800">New</span>}
          </h2>
          <p className="mt-1 text-sm text-muted">
            {chapter.state}
            {chapter.note ? ` · ${chapter.note}` : ""}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className="-mr-2 -mt-2 inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-ink-2 hover:bg-paper-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-care-700"
        >
          <Icon name="x" size={20} />
        </button>
      </div>

      <dl className="mt-5 space-y-4 text-[0.9375rem]">
        <div>
          <dt className="font-medium text-ink">{heads.length === 1 ? "Chapter head" : "Chapter heads"}</dt>
          <dd className="mt-0.5 text-ink-2">{heads.length ? heads.join(", ") : "To be announced"}</dd>
        </div>
        <div>
          <dt className="font-medium text-ink">Recent events</dt>
          <dd className="mt-0.5 text-ink-2">
            {events.length ? (
              <ul className="space-y-1">
                {events.map((event) => (
                  <li key={event.slug}>
                    <Link href={`/events?branch=${encodeURIComponent(chapter.eventsSlug)}#${event.slug}`} className="font-medium text-care-700 hover:underline underline-offset-4">
                      {event.title}
                    </Link>
                    {event.year ? <span className="text-muted"> · {event.year}</span> : null}
                  </li>
                ))}
              </ul>
            ) : (
              `Nothing posted for ${chapter.region} yet.`
            )}
          </dd>
        </div>
      </dl>

      <div className="mt-6 flex flex-wrap gap-3">
        {chapter.slug && (
          <Button href={`/branches/${chapter.slug}`} variant="secondary" icon="arrow-right">
            Branch page
          </Button>
        )}
        <Button href="/start-a-branch#join" variant="ghost">
          Join a chapter
        </Button>
      </div>
    </div>
  );
}
