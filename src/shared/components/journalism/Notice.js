/** An inline message under a form or list. tone: "error" | "success" | "info". */
export default function Notice({ tone = "info", children, className = "" }) {
  if (!children) return null;
  const tones = {
    error: "bg-[#fdf2f0] text-[#7a2e1f] ring-[#f0cfc7]",
    success: "bg-care-50 text-care-800 ring-care-200",
    info: "bg-paper-2 text-ink-2 ring-line",
  };
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-xl px-4 py-3 text-[0.9375rem] ring-1 ring-inset ${tones[tone]} ${className}`}>
      {children}
    </p>
  );
}
