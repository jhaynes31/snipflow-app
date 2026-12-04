import { useCallback, useState } from "react";
import { buildPostingKit, type PostingSource } from "~/lib/postingKit";

/**
 * The posting kit for one video or carousel: a TikTok caption and a YouTube
 * title, description, and tags, each with a copy button. The disclaimer is
 * built in, so John never has to remember it.
 */
export default function PostingKitPanel({ source, onError, compact = false }: { source: PostingSource; onError?: (m: string) => void; compact?: boolean }) {
  const kit = buildPostingKit(source);
  const [copied, setCopied] = useState("");
  const copy = useCallback(
    async (key: string, text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        setCopied(key);
        setTimeout(() => setCopied(""), 2000);
      } catch {
        onError?.("Could not copy to clipboard.");
      }
    },
    [onError],
  );
  const rows: Array<{ key: string; label: string; text: string; lines?: number }> = [
    { key: "tiktok", label: "TikTok caption", text: kit.tiktokCaption, lines: 6 },
    { key: "yt-title", label: "YouTube title", text: kit.youtubeTitle, lines: 1 },
    { key: "yt-desc", label: "YouTube description", text: kit.youtubeDescription, lines: 8 },
    { key: "yt-tags", label: "YouTube tags", text: kit.youtubeTags, lines: 2 },
  ];
  return (
    <div className={`rounded-lg border border-[#24364f] bg-[#111a28] ${compact ? "p-3" : "p-4"} space-y-3`} data-posting-kit>
      <p className="text-[#c8a24b] font-bold text-sm">📮 Posting kit</p>
      <p className="text-[#6b7686] text-xs">Ready to paste. The education disclaimer is already on the end.</p>
      {rows.map((r) => (
        <div key={r.key} className="rounded-lg border border-[#24364f]/60 bg-[#0d1520]/50 p-3" data-posting-row={r.key}>
          <div className="flex items-center justify-between gap-2 mb-1">
            <span className="text-[#9aa3b2] text-[11px] uppercase tracking-wider">{r.label}</span>
            <button type="button" onClick={() => copy(r.key, r.text)} className="shrink-0 px-3 py-1 rounded-lg bg-[#162235] border border-[#24364f] text-[#e8e4da] hover:bg-[#1b2b42] transition-all text-xs" data-copy={r.key}>
              {copied === r.key ? "✅ Copied" : "📋 Copy"}
            </button>
          </div>
          <pre className={`text-[#e8e4da] text-xs whitespace-pre-wrap font-body leading-relaxed ${r.lines && r.lines > 2 ? "max-h-40 overflow-y-auto" : ""}`}>{r.text}</pre>
        </div>
      ))}
    </div>
  );
}
