import FileBadge from "./FileBadge";
import PostActions from "./PostActions";

/** One post on the public Journalism page. */
export default function PostCard({ post }) {
  const byline = [post.author, post.dateLabel].filter(Boolean).join(" · ");
  return (
    <article className="flex h-full flex-col rounded-card bg-white p-5 shadow-card md:p-6">
      <FileBadge file={post.file} />
      <h3 className="font-display text-h3 mt-3 font-semibold text-ink">{post.title}</h3>
      {post.description && <p className="mt-2 whitespace-pre-line text-[0.9375rem] text-ink-2">{post.description}</p>}
      <div className="mt-auto pt-5">
        {byline && <p className="text-sm text-muted">{byline}</p>}
        <div className="mt-4">
          <PostActions post={post} />
        </div>
      </div>
    </article>
  );
}
