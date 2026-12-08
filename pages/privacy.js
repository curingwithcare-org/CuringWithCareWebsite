import SiteHead from "../src/shared/components/SiteHead";
import { Container, Section } from "../src/shared/components/Section";
import { site } from "../src/shared/site";

// Google requires a privacy policy URL before an OAuth app can leave Testing mode. This page
// says plainly what the site does and does not collect; keep it true when anything changes.

const sections = [
  {
    title: "Visiting the site",
    text: "Pages are static and set no cookies. We use Vercel Analytics, which counts page views without cookies or any identifier that follows you across sites. We do not run ads or sell data.",
  },
  {
    title: "Signing in with Google",
    text: "Only members of the CARE team who post to the Journalism section sign in. Google tells us your name, email address and profile picture link, nothing else. We keep a session cookie so you stay signed in, and we keep your email address only to decide whether you may post. We never post to your Google account or read anything in it.",
  },
  {
    title: "What is published",
    text: "Journalism posts, the author name typed on them and their files are public. The email address of whoever posted is kept privately so the team can see who added what; it is never shown on the site.",
  },
  {
    title: "Forms and email",
    text: "The Start a Branch and Join forms are Google Forms run by the chapters team; what you enter goes to the CARE board. Email you send us stays with the board.",
  },
  {
    title: "Removing your data",
    text: `Email ${site.email} to have your sign-in or anything you posted removed.`,
  },
];

export default function Privacy() {
  return (
    <>
      <SiteHead title="Privacy" path="/privacy" description="What the Curing with Care website collects, which is very little, and how the team sign-in works." />

      <Section tone="paper" size="tight" className="pt-12 md:pt-20">
        <Container>
          <p className="text-eyebrow text-care-700">Privacy</p>
          <h1 className="font-display text-display mt-4 max-w-2xl font-semibold text-ink">We collect almost nothing.</h1>
          <p className="text-lead mt-6 max-w-2xl text-ink-2">
            Curing with Care is a student-run nonprofit. This page says what the website keeps about you and why. Last updated 8 December 2026.
          </p>
        </Container>
      </Section>

      <Section tone="white">
        <Container>
          <dl className="max-w-2xl space-y-8">
            {sections.map((s) => (
              <div key={s.title}>
                <dt className="font-display text-xl font-semibold text-ink">{s.title}</dt>
                <dd className="mt-2 text-[1.0625rem] leading-relaxed text-ink-2">{s.text}</dd>
              </div>
            ))}
          </dl>
          <p className="mt-10 text-sm text-muted">
            Questions? Write to{" "}
            <a href={`mailto:${site.email}?subject=Privacy`} className="font-medium text-care-700 underline-offset-4 hover:underline">
              {site.email}
            </a>
            .
          </p>
        </Container>
      </Section>
    </>
  );
}
