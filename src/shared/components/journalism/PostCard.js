import Icon from "../Icon";
import FileBadge from "./FileBadge";
import PostActions from "./PostActions";
import { FILE_KINDS } from "../../journalism";

/**
 * The picture at the top of a card: the image itself for PNG and JPG, the first page for a
 * PDF that has a thumbnail, otherwise a file-type icon. Pictures link to the file.
 */
function CardMedia({ post }) {
  const { file, thumbnail, title } = post;
  const isImage = file.kind === "png" || file.kind === "jpg";
  const src = isImage ? file.url : file.kind === "pdf" ? thumbnail : null;
  const frame = "block aspect-[16/10] w-full overflow-hidden rounded-xl bg-care-50 ring-1 ring-inset ring-care-100";
  if (!src) {
    return (
      <div className={`${frame} flex items-center justify-center`} aria-hidden="true">
        <span className="inline-flex h-14 w-14 items-center justify-center rounded-full bg-white text-care-700 ring-1 ring-inset ring-care-200">
          <Icon name={FILE_KINDS[file.kind]?.icon || "file-text"} size={26} />
        </span>
      </div>
    );
  }
  return (
    <a href={file.url} target="_blank" rel="noopener noreferrer" aria-label={`Open ${title}`} className={`${frame} group focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-care-700`}>
      {/* A plain img on purpose: these files live in Blob, and next/image would send every one through Vercel's paid image optimizer. */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt="" // the link around it is already named "Open <title>"
        loading="lazy"
        decoding="async"
        width={640}
        height={400}
        className="h-full w-full object-cover object-top transition-transform duration-300 group-hover:scale-[1.02]"
      />
    </a>
  );
}

/** One post on the public Journalism page. */
export default function PostCard({ post }) {
  const byline = [post.author, post.dateLabel].filter(Boolean).join(" · ");
  return (
    <article className="flex h-full flex-col rounded-card bg-white p-4 shadow-card md:p-5">
      <CardMedia post={post} />
      <div className="mt-4">
        <FileBadge file={post.file} />
      </div>
      <h3 className="font-display text-h3 mt-2 font-semibold text-ink">{post.title}</h3>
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
