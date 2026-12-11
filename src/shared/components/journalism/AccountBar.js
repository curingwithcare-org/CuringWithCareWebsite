import Link from "next/link";
import { signOut } from "next-auth/react";
import { useRouter } from "next/router";
import Icon from "../Icon";

const tabs = [
  { href: "/journalism/manage", label: "Posts", owner: false },
  { href: "/journalism/access", label: "Who can post", owner: true },
];

/** Who is signed in, the team-page tabs, and sign out. */
export default function AccountBar({ viewer }) {
  const router = useRouter();
  return (
    <div className="flex flex-col gap-4 rounded-card bg-white px-5 py-4 ring-1 ring-inset ring-line sm:flex-row sm:items-center sm:justify-between">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-2">
        {tabs
          .filter((t) => !t.owner || viewer.role === "owner")
          .map((t) => {
            const active = router.pathname === t.href;
            return (
              <Link
                key={t.href}
                href={t.href}
                aria-current={active ? "page" : undefined}
                className={`inline-flex min-h-11 items-center border-b-2 text-[0.9375rem] font-semibold ${active ? "border-care-600 text-care-800" : "border-transparent text-ink-2 hover:text-ink"}`}
              >
                {t.label}
              </Link>
            );
          })}
      </div>
      <div className="flex items-center justify-between gap-4 text-sm text-muted sm:justify-end">
        <span className="min-w-0 truncate">
          {viewer.email}
          {viewer.role === "owner" && <span className="ml-2 rounded-full bg-care-50 px-2 py-0.5 text-xs font-semibold text-care-800">owner</span>}
        </span>
        <button
          type="button"
          onClick={() => signOut({ redirectTo: "/journalism" })}
          className="inline-flex min-h-11 shrink-0 items-center gap-1.5 font-medium text-ink-2 hover:text-ink"
        >
          <Icon name="log-out" size={16} />
          Sign out
        </button>
      </div>
    </div>
  );
}
