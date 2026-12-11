import { useState } from "react";
import TeamPage from "../../src/shared/components/journalism/TeamPage";
import PostForm from "../../src/shared/components/journalism/PostForm";
import ManagedPost from "../../src/shared/components/journalism/ManagedPost";
import { formatDate } from "../../src/shared/journalism";
import { teamPageProps } from "../../src/server/pages";
import { listPosts } from "../../src/server/store";

export async function getServerSideProps(ctx) {
  return teamPageProps(ctx, "upload", async () => ({
    posts: (await listPosts()).map((p) => ({ ...p, dateLabel: formatDate(p.createdAt) })),
  }));
}

const withLabel = (p) => ({ ...p, dateLabel: formatDate(p.createdAt) });

export default function Manage({ viewer, allowed, signInError, posts: initial = [] }) {
  const [posts, setPosts] = useState(initial);

  return (
    <TeamPage
      title="Post a file"
      path="/journalism/manage"
      heading="Post a file."
      lead="Upload a PDF, Word document or image and it appears on the Journalism page straight away. You can edit or take it down any time."
      viewer={viewer}
      allowed={allowed}
      signInError={signInError}
    >
      <div className="grid gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-12">
        <div className="lg:sticky lg:top-24 lg:self-start">
          <div className="rounded-band bg-white p-6 shadow-card md:p-8">
            <p className="text-eyebrow text-care-700">New post</p>
            <div className="mt-5">
              <PostForm defaultAuthor={viewer?.name || ""} onSaved={(post) => setPosts((all) => [withLabel(post), ...all])} />
            </div>
          </div>
        </div>

        <div>
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-display text-h2 font-semibold text-ink">On the site</h2>
            <span className="text-sm text-muted">
              {posts.length} {posts.length === 1 ? "post" : "posts"}
            </span>
          </div>
          {posts.length === 0 ? (
            <p className="mt-5 rounded-card bg-white p-6 text-ink-2 ring-1 ring-inset ring-line">Nothing posted yet. Your first upload will show up here and on the Journalism page.</p>
          ) : (
            <ul className="mt-5 flex flex-col gap-4">
              {posts.map((post) => (
                <ManagedPost
                  key={post.id}
                  post={post}
                  onChanged={(updated) => setPosts((all) => all.map((p) => (p.id === updated.id ? withLabel(updated) : p)))}
                  onDeleted={(id) => setPosts((all) => all.filter((p) => p.id !== id))}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </TeamPage>
  );
}
