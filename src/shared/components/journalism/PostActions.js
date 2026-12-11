import Button from "../Button";
import { FILE_KINDS } from "../../journalism";

/** View (PDFs and images open in the browser) and Download buttons for one post. */
export default function PostActions({ post, size = "md" }) {
  const inline = FILE_KINDS[post.file?.kind]?.inline;
  return (
    <div className="flex flex-wrap gap-2">
      {inline && (
        <Button href={post.file.url} size={size} icon="arrow-up-right" aria-label={`View ${post.title}`}>
          View
        </Button>
      )}
      <Button
        href={post.file.downloadUrl || post.file.url}
        variant={inline ? "secondary" : "primary"}
        size={size}
        icon="download"
        target="_self"
        rel={undefined}
        aria-label={`Download ${post.title}`}
      >
        Download
      </Button>
    </div>
  );
}
