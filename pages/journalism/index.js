import Link from "next/link";
import SiteHead from "../../src/shared/components/SiteHead";
import Reveal from "../../src/shared/components/Reveal";
import CtaBand from "../../src/shared/components/CtaBand";
import PostCard from "../../src/shared/components/journalism/PostCard";
import { Container, Section } from "../../src/shared/components/Section";
import { formatDate } from "../../src/shared/journalism";
import { listPosts } from "../../src/server/store";
import photos from "../../src/shared/photos";

export async function getStaticProps() {
  // Built once, then rebuilt on demand by the API routes after every upload, edit or delete.
  // If Redis is down this throws on purpose: better a failed build than a page that quietly says
  // "no posts yet" while the posts exist.
  // Only what the cards show. The full record (who posted it, the storage path) stays on the
  // team pages; whatever is returned here ends up in the page's HTML for anyone to read.
  const posts = (await listPosts()).map((p) => ({
    id: p.id,
    title: p.title,
    description: p.description || "",
    author: p.author || "",
    dateLabel: formatDate(p.createdAt),
    file: { name: p.file.name, kind: p.file.kind, size: p.file.size, url: p.file.url, downloadUrl: p.file.downloadUrl },
    thumbnail: p.thumbnail?.url || null,
  }));
  return { props: { posts }, revalidate: 3600 };
}

export default function Journalism({ posts }) {
  return (
    <>
      <SiteHead
        title="Journalism"
        path="/journalism"
        description="Stories, interviews and reporting on cancer awareness, research and care, published by Curing with Care's student journalism team."
      />

      <Section tone="paper" size="tight" className="pt-12 md:pt-20">
        <Container>
          <p className="text-eyebrow text-care-700">Journalism</p>
          <h1 className="font-display text-display mt-4 max-w-4xl font-semibold text-ink">Stories from the CARE community.</h1>
          <p className="text-lead mt-6 max-w-2xl text-ink-2">
            Interviews, reporting and personal pieces on cancer awareness, research and care, written by our student journalism team.
          </p>
        </Container>
      </Section>

      <Section tone="paper" className="pt-0 md:pt-0">
        <Container>
          {posts.length === 0 ? (
            <div className="rounded-card bg-white p-8 ring-1 ring-inset ring-line md:p-10">
              <p className="text-eyebrow text-care-700">Coming soon</p>
              <p className="mt-2 text-lg text-ink">The first stories from the journalism team will be posted here.</p>
            </div>
          ) : (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {posts.map((post, i) => (
                <Reveal as="li" key={post.id} delay={(i % 3) * 60}>
                  <PostCard post={post} />
                </Reveal>
              ))}
            </ul>
          )}
          <p className="mt-10 text-sm text-muted">
            On the journalism team?{" "}
            <Link href="/journalism/manage" className="font-medium text-care-700 hover:underline underline-offset-4">
              Sign in to post
            </Link>
            .
          </p>
        </Container>
      </Section>

      <CtaBand
        photo={photos.letters}
        eyebrow="Write with us"
        title="Have a story about cancer care?"
        text="Patients, families, researchers and students: the journalism team wants to hear from you."
        primary={{ label: "Contact us", href: "/contact" }}
        secondary={{ label: "Meet the team", href: "/team" }}
      />
    </>
  );
}
