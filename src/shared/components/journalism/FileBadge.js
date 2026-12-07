import Icon from "../Icon";
import { FILE_KINDS, formatBytes } from "../../journalism";

/** "PDF · 2.3 MB" with the matching icon. */
export default function FileBadge({ file, className = "" }) {
  const kind = FILE_KINDS[file?.kind];
  if (!kind) return null;
  const short = file.kind === "docx" ? "DOCX" : file.kind === "pdf" ? "PDF" : file.kind.toUpperCase();
  return (
    <span className={`inline-flex items-center gap-1.5 text-[0.8125rem] font-medium text-care-800 ${className}`}>
      <Icon name={kind.icon} size={16} className="text-care-600" />
      <span>
        {short}
        {file.size ? <span className="text-muted"> · {formatBytes(file.size)}</span> : null}
      </span>
    </span>
  );
}
