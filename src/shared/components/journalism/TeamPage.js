import SiteHead from "../SiteHead";
import Icon from "../Icon";
import { Container, Section } from "../Section";
import AccountBar from "./AccountBar";
import SignInCard from "./SignInCard";
import { NO_ACCESS_MESSAGE } from "../../journalism";

const canUpload = (role) => role === "owner" || role === "uploader";

/**
 * The frame around /journalism/manage and /journalism/access: head tags, heading, the
 * signed-in bar, and the three gates (signed out, signed in without access, allowed).
 */
export default function TeamPage({ title, path, eyebrow = "Journalism team", heading, lead, viewer, allowed, signInError, need = "upload", children }) {
  let body;
  if (!viewer) {
    body = <SignInCard error={signInError} />;
  } else if (!allowed) {
    // Someone with no access at all always gets the same sentence, whichever team page they open.
    const ownerOnly = need === "owner" && canUpload(viewer.role);
    body = (
      <div className="max-w-md rounded-band bg-white p-6 shadow-card md:p-8">
        <span className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-care-50 text-care-700">
          <Icon name="lock" size={20} />
        </span>
        <p className="mt-4 text-lg font-medium text-ink">{ownerOnly ? "Only owners can change who posts." : NO_ACCESS_MESSAGE}</p>
        <p className="mt-2 text-[0.9375rem] text-ink-2">
          You’re signed in as <span className="font-medium text-ink">{viewer.email}</span>.
          {ownerOnly ? " Ask the Director of Technology if you think you should be able to." : " If this is the account that should have access, send that address to the Director of Technology."}
        </p>
      </div>
    );
  } else {
    body = children;
  }

  return (
    <>
      <SiteHead title={title} path={path} description="For the Curing with Care journalism team." noindex />
      <Section tone="paper" size="tight" className="pt-10 md:pt-16">
        <Container>
          <p className="text-eyebrow text-care-700">{eyebrow}</p>
          <h1 className="font-display text-h1 mt-3 font-semibold text-ink">{heading}</h1>
          {lead && <p className="text-lead mt-4 max-w-2xl text-ink-2">{lead}</p>}
          {viewer && (
            <div className="mt-8">
              <AccountBar viewer={viewer} />
            </div>
          )}
        </Container>
      </Section>
      <Section tone="paper" className="pt-0 md:pt-0">
        <Container>{body}</Container>
      </Section>
    </>
  );
}
