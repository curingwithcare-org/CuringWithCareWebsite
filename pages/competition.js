import Link from "next/link";
import SiteHead from "../src/shared/components/SiteHead";
import Button from "../src/shared/components/Button";
import Icon from "../src/shared/components/Icon";
import { Container, Section, SectionHeading } from "../src/shared/components/Section";
import { site } from "../src/shared/site";
import competition from "../data/competition";

// The full guidelines document. Swap this one link if a cleaner view-only link comes along.
const GUIDELINES_URL = "https://docs.google.com/document/d/1I3T9FtsYcMReVGc6ha0Lt6Gtt_4s1hJtKhuYLukra_A/edit";

// The registration Google Form. The embed link is what the iframe loads; the plain link is the
// fallback under it. Any host framed here must also be allowed by frame-src in next.config.mjs.
const REGISTRATION_FORM_URL = "https://docs.google.com/forms/d/1jB1rgxa4MuO_r9UJKhT3YNlqBvAJs13-eG9hBJmLYk4/viewform";
const REGISTRATION_EMBED_URL = `${REGISTRATION_FORM_URL}?embedded=true`;
// Tall enough to show most of the form on a desktop screen; the rest scrolls inside the frame.
const FORM_HEIGHT = 1900;

const TITLE = "curingwithCARE International Cancer Literature Review Competition 2027";
const INTRO = "A free cancer literature review competition for high school students around the world, judged by cancer researchers.";

const about = [
  "curingwithCARE is a student-led cancer nonprofit. Since our founding, we have had 45 chapters in different regions and more than 1,000 members.",
  "Together, we have raised around $50,000 for cancer research and awareness.",
  "Each year we host a free cancer literature review competition for high school students around the world, judged by cancer researchers.",
  "Our past three competitions drew over 100 submissions.",
];

const prompt = [
  "Cancer does not affect every community equally. Where a person lives, how much money they have, and whether they can reach good care all change whether their cancer is prevented, caught early, or treated successfully.",
  "Choose one type of cancer and review current research on the gaps in its prevention, screening, diagnosis, or treatment between different populations. You might compare countries, rural and urban areas, income groups, or other communities. Discuss what causes these gaps, evaluate the solutions that have been tried, and identify where future research or policy should focus.",
  "Your paper must be a literature review: a paper that summarizes and critically analyzes existing published research. Original experiments or data collection are not required.",
];

const eligibility = [
  "Open to high school students (grades 9 to 12 or the international equivalent) anywhere in the world.",
  "You may work alone or with one partner (teams of up to two students).",
  "Each student may be part of only one submission.",
  "Entry is free.",
  "If you're working with a partner, only one of you needs to register.",
];

const requirements = [
  ["Length", "1,500 to 2,500 words, not counting the title page and references."],
  ["Formatting", "Times New Roman, 12 pt, double-spaced, 1-inch margins."],
  ["Citations", "APA 7th edition, with in-text citations and a separate References page."],
  ["Sources", "At least 8, peer-reviewed where possible (for example, from PubMed or Google Scholar)."],
  ["File type", "PDF."],
  [
    "Academic honesty",
    "Your paper must be your own work. Spell check and grammar tools like Grammarly are fine for fixing errors, but AI tools that write or rewrite your paper (such as ChatGPT or AI rewrite features) are not allowed. Plagiarized submissions will be disqualified.",
  ],
  ["Blind judging", "Do not put your name, school, or any other identifying information on the paper itself. Names go on the submission form only."],
  ["Figures and tables", "Place them in the text where you discuss them, not at the end."],
  [
    "Submission",
    "The submission form will be released when the competition opens on January 9. It will be emailed to everyone who registers and linked in the guidelines.",
  ],
];

const placeNames = { 1: "First place", 2: "Second place", 3: "Third place" };

function BulletList({ items, className = "" }) {
  return (
    <ul className={`space-y-3 ${className}`}>
      {items.map((item) => (
        <li key={item} className="flex gap-3">
          <Icon name="check" size={20} className="mt-1 shrink-0 text-care-600" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}

/** Top 3 as cards and 4th to 10th as a list, the way the past editions' pages show them. */
function Winners({ winners }) {
  const sorted = [...winners].sort((a, b) => a.place - b.place);
  const top = sorted.filter((w) => w.place <= 3);
  const mentions = sorted.filter((w) => w.place > 3);
  return (
    <Section tone="tint" id="winners" className="scroll-mt-20">
      <Container>
        <SectionHeading eyebrow="Results" title="Winners" />
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {top.map((w) => (
            <div key={w.title} className={`rounded-card bg-white p-6 ring-1 ring-inset ring-line md:p-8 ${w.place === 1 ? "md:col-span-2" : ""}`}>
              <p className="text-eyebrow text-care-700">{placeNames[w.place]}</p>
              <h3 className={`font-display mt-3 font-semibold text-ink ${w.place === 1 ? "text-h2" : "text-h3"}`}>{w.title}</h3>
              <p className="mt-3 text-ink-2">{w.author}</p>
              {w.pdfUrl && (
                <Button href={w.pdfUrl} target="_blank" rel="noopener noreferrer" variant={w.place === 1 ? "primary" : "secondary"} icon="arrow-up-right" className="mt-6">
                  Read the paper (PDF)
                </Button>
              )}
            </div>
          ))}
        </div>
        {mentions.length > 0 && (
          <>
            <h3 className="text-eyebrow mt-12 text-care-700">Honorable mentions</h3>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {mentions.map((w) => (
                <li key={w.title} className="grid gap-1 py-4 md:grid-cols-12 md:gap-6">
                  <p className="font-medium text-ink md:col-span-8">
                    {w.pdfUrl ? (
                      <a href={w.pdfUrl} target="_blank" rel="noopener noreferrer" className="underline-offset-4 hover:underline">
                        {w.title}
                      </a>
                    ) : (
                      w.title
                    )}
                  </p>
                  <p className="text-ink-2 md:col-span-4">{w.author}</p>
                </li>
              ))}
            </ul>
          </>
        )}
      </Container>
    </Section>
  );
}

export default function Competition() {
  const { keyDates, prizes, judges, winners, submissionFormUrl } = competition;

  return (
    <>
      <SiteHead title="Cancer Literature Review Competition 2027" path="/competition" description={INTRO} />

      <Section tone="paper" size="tight" className="pt-10 md:pt-16">
        <Container>
          <Link href="/research" className="inline-flex min-h-11 items-center gap-1.5 text-[0.9375rem] font-medium text-care-700 hover:underline underline-offset-4">
            <Icon name="arrow-left" size={16} />
            Research
          </Link>
          <h1 className="font-display text-h1 mt-4 max-w-4xl font-semibold text-ink">{TITLE}</h1>
          <p className="text-lead mt-6 max-w-2xl text-ink-2">{INTRO}</p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Button href="#register" size="lg">
              Register
            </Button>
            {submissionFormUrl && (
              <Button href={submissionFormUrl} size="lg" icon="arrow-up-right">
                Submit your paper
              </Button>
            )}
            <Button href={GUIDELINES_URL} variant="secondary" size="lg" icon="arrow-up-right">
              Read the full guidelines
            </Button>
          </div>
        </Container>
      </Section>

      {winners.length > 0 && <Winners winners={winners} />}

      <Section tone="white">
        <Container>
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-4">
              <SectionHeading title="About the competition" />
            </div>
            <BulletList items={about} className="text-lg text-ink-2 md:col-span-8" />
          </div>
        </Container>
      </Section>

      <Section tone="tint">
        <Container>
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-4">
              <SectionHeading title="Prompt" />
            </div>
            <div className="space-y-5 border-l-4 border-care-300 pl-5 text-lg leading-relaxed text-ink-2 md:col-span-8 md:pl-7">
              {prompt.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
          </div>
        </Container>
      </Section>

      <Section tone="paper">
        <Container>
          <SectionHeading title="Key dates" />
          <dl className="mt-8 divide-y divide-line border-y border-line">
            {keyDates.map((d) => (
              <div key={d.label} className="grid gap-1 py-4 md:grid-cols-12 md:gap-6">
                <dt className="text-ink-2 md:col-span-5">{d.label}</dt>
                <dd className="font-semibold text-ink md:col-span-7">{d.date}</dd>
              </div>
            ))}
          </dl>
        </Container>
      </Section>

      <Section tone="white">
        <Container>
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-4">
              <SectionHeading title="Eligibility" />
            </div>
            <BulletList items={eligibility} className="text-lg text-ink-2 md:col-span-8" />
          </div>
        </Container>
      </Section>

      <Section tone="paper">
        <Container>
          <SectionHeading title="Paper requirements" />
          <dl className="mt-8 divide-y divide-line border-y border-line">
            {requirements.map(([label, text]) => (
              <div key={label} className="grid gap-1 py-4 md:grid-cols-12 md:gap-6">
                <dt className="font-semibold text-ink md:col-span-3">{label}</dt>
                <dd className="text-ink-2 md:col-span-9">
                  {text}
                  {label === "Submission" && submissionFormUrl && (
                    <span className="mt-4 block">
                      <Button href={submissionFormUrl} icon="arrow-up-right">
                        Submit your paper
                      </Button>
                    </span>
                  )}
                </dd>
              </div>
            ))}
          </dl>
          <a
            href={GUIDELINES_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex min-h-11 items-center gap-1.5 font-semibold text-care-700 hover:underline underline-offset-4"
          >
            Read the full guidelines
            <Icon name="arrow-up-right" size={18} />
          </a>
        </Container>
      </Section>

      <Section tone="tint">
        <Container>
          <SectionHeading title="Prizes" />
          <div className="mt-8 grid gap-6 md:grid-cols-2">
            {prizes.map((prize) => (
              <div key={prize.place} className="rounded-card bg-white p-6 ring-1 ring-inset ring-care-200 md:p-8">
                <h3 className="font-display text-h3 font-semibold text-ink">{prize.place}</h3>
                <BulletList items={prize.items} className="mt-4 text-ink-2" />
              </div>
            ))}
          </div>
        </Container>
      </Section>

      <Section tone="white">
        <Container>
          <div className="grid gap-8 md:grid-cols-12">
            <div className="md:col-span-4">
              <SectionHeading title="Publishing partner" />
            </div>
            <div className="md:col-span-8">
              <p className="font-display text-h3 font-semibold text-ink">Pathways: Stanford Journal of Public Health</p>
              <p className="mt-4 text-lg text-ink-2">
                The top 3 papers are guaranteed publication in Pathways: Stanford Journal of Public Health, Stanford University&apos;s
                undergraduate public health journal, after its peer review. Winners will submit a single-spaced Word version of their
                paper, and Pathways editors will help with any revisions.
              </p>
              <p className="mt-3 text-ink-2">High school issue; submissions expected to open in summer 2027.</p>
            </div>
          </div>
        </Container>
      </Section>

      <Section tone="paper">
        <Container>
          <SectionHeading title="Judges" lead="Papers are scored by a panel of cancer researchers." />
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {judges.map((judge) => (
              <li key={judge.name} className="rounded-card bg-white p-6 ring-1 ring-inset ring-line">
                <p className="font-display text-xl font-semibold text-ink">{judge.name}</p>
                {judge.title && <p className="mt-2 text-[0.9375rem] text-ink-2">{judge.title}</p>}
              </li>
            ))}
          </ul>
        </Container>
      </Section>

      <Section tone="tint" id="register" className="scroll-mt-16 lg:scroll-mt-[4.5rem]">
        <Container size="narrow">
          <SectionHeading title="Register" lead="If you're working with a partner, only one of you needs to register." />
          <div className="mt-8 overflow-hidden rounded-card bg-white ring-1 ring-inset ring-care-200">
            <iframe
              src={REGISTRATION_EMBED_URL}
              title="Registration form for the curingwithCARE International Cancer Literature Review Competition 2027"
              loading="lazy"
              height={FORM_HEIGHT}
              className="block w-full border-0"
            />
          </div>
          <p className="mt-4">
            <a href={REGISTRATION_FORM_URL} target="_blank" rel="noopener noreferrer" className="font-semibold text-care-700 underline underline-offset-4">
              Form not loading? Open it in a new tab
            </a>
          </p>
        </Container>
      </Section>

      <Section tone="paper" size="tight">
        <Container size="narrow">
          <SectionHeading title="Questions" />
          <p className="mt-4 text-lg text-ink-2">
            Email{" "}
            <a href={`mailto:${site.email}`} className="font-semibold text-care-700 underline underline-offset-4">
              {site.email}
            </a>
            .
          </p>
        </Container>
      </Section>
    </>
  );
}
