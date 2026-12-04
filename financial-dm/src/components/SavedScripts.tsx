import { useState, useEffect, useCallback } from "react";
import {
  initScriptsTable,
  getSavedScripts,
  deleteScript,
  type SavedScript,
} from "~/server/scriptGenerator";
import { HOOK_TYPE_LABELS, buildScriptText, downloadScript, slugify } from "~/lib/scriptUtils";
import { composeFullScript, formatLabel, formatRunTime, prompterParts, seriesLabel } from "~/lib/scriptFormats";

import Prompter from "~/components/prompter/Prompter";
import RecordThisButton from "~/components/studio/RecordThisButton";
import { fmtDay } from "~/lib/dates";

/** The plain text export of a saved script: the full spoken script with the fixed lines in place. */
function textOf(s: SavedScript) {
  return {
    title: s.title,
    topic: s.topic,
    tone: s.tone,
    hookType: s.hookType,
    targetViewer: s.targetViewer,
    painPoint: s.painPoint,
    format: formatLabel(s.format),
    series: seriesLabel(s.series),
    runTime: formatRunTime(s.runTimeSeconds),
    hook: s.hook,
    script: composeFullScript({ hook: s.hook, body: s.script, callToAction: s.callToAction }),
    callToAction: s.callToAction,
    caption: s.caption,
    hashtags: s.hashtags || [],
  };
}

export default function SavedScripts() {
  const [performing, setPerforming] = useState<number | null>(null);
  const [scripts, setScripts] = useState<SavedScript[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [downloadedId, setDownloadedId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [expandedId, setExpandedId] = useState<number | null>(null);
  const [search, setSearch] = useState("");

  const fetchScripts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      await initScriptsTable();
      const data = await getSavedScripts();
      setScripts(data);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchScripts();
  }, [fetchScripts]);

  const handleCopy = (s: SavedScript) => {
    const text = buildScriptText(textOf(s));
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(s.id);
      setTimeout(() => setCopiedId(null), 2000);
    }).catch(() => setError("Could not copy to clipboard."));
  };

  const handleDownload = (s: SavedScript) => {
    const text = buildScriptText(textOf(s));
    downloadScript(`script-${slugify(s.title)}.txt`, text);
    setDownloadedId(s.id);
    setTimeout(() => setDownloadedId(null), 2000);
  };

  const handleDelete = async (id: number) => {
    if (!confirm("Delete this script for good?")) return;
    setDeletingId(id);
    try {
      const res = await deleteScript({ data: { id } });
      if (res.ok) {
        setScripts((prev) => prev.filter((s) => s.id !== id));
      } else {
        setError(res.error || "Could not delete the script.");
      }
    } catch (e) {
      setError(String(e));
    } finally {
      setDeletingId(null);
    }
  };

  const formatDate = (dateStr: string) => fmtDay(dateStr) || dateStr;

  const filtered = search
    ? scripts.filter(
        (s) =>
          s.title.toLowerCase().includes(search.toLowerCase()) ||
          s.topic.toLowerCase().includes(search.toLowerCase()),
      )
    : scripts;

  return (
    <div className="space-y-4">
      {/* Toolbar */}
      <div className="flex flex-wrap gap-2 items-center justify-center">
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search titles or topics..."
          className="px-3 py-2 rounded-lg bg-[#111a28] border border-[#406080]/40 text-[#e0e0e0] placeholder-[#606080] text-xs font-display focus:outline-none focus:border-[#c08020]/50 min-w-[220px]"
        />
        <button
          onClick={fetchScripts}
          disabled={loading}
          className="px-3 py-2 rounded-lg border border-[#406080]/40 text-[#a0a0a0] hover:text-[#e0e0e0] hover:bg-[#204060]/20 transition-all text-xs font-display disabled:opacity-50"
        >
          🔄 Refresh
        </button>
      </div>

      <p className="text-center text-[#606080] text-xs font-display">
        {filtered.length} saved script{filtered.length !== 1 ? "s" : ""}
      </p>

      {error && (
        <div className="text-center p-3 rounded-lg bg-red-900/20 border border-red-700/30 text-red-300 text-sm font-display">
          {error}
        </div>
      )}

      {loading && (
        <div className="flex flex-col items-center gap-3 py-12">
          <div className="w-10 h-10 border-3 border-[#c08020] border-t-transparent rounded-full animate-spin" />
          <p className="text-[#a0a0a0] font-display text-sm">
            Opening the saved scripts...
          </p>
        </div>
      )}

      {!loading && !error && filtered.length === 0 && (
        <div className="text-center py-12">
          <p className="text-[#606080] font-display text-lg">
            {scripts.length === 0
              ? "Nothing saved yet. Make a script and save the best!"
              : "No saved items match your search."}
          </p>
        </div>
      )}

      {!loading && filtered.length > 0 && (
        <div className="space-y-4">
          {filtered.map((s) => {
            const isExpanded = expandedId === s.id;
            return (
              <div
                key={s.id}
                className="rounded-xl border border-[#406080]/30 bg-[#111a28] overflow-hidden"
              >
                {/* Header */}
                <div className="px-4 py-3 border-b border-[#406080]/20 bg-[#204060]/10">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="min-w-0">
                      <span className="text-[#c08020] font-display text-sm font-bold block truncate">
                        📜 {s.title}
                      </span>
                      <span className="text-[#606080] text-xs font-display">
                        {s.topic}
                        {s.painPoint && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-[#406080]/20 text-[#a0a0a0] text-xs">
                            🎯 {s.painPoint}
                          </span>
                        )}
                        {s.format && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-[#2f8f5b]/20 text-[#7fd08a] text-xs" data-saved-format>
                            {formatLabel(s.format)}
                          </span>
                        )}
                        {s.series && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-[#c8a24b]/15 text-[#c8a24b] text-xs" data-saved-series>
                            {seriesLabel(s.series)}
                          </span>
                        )}
                        {s.runTimeSeconds > 0 && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-[#406080]/20 text-[#a0a0a0] text-xs" data-saved-runtime>
                            ⏱ {formatRunTime(s.runTimeSeconds)}
                          </span>
                        )}
                        {s.hookType && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-[#406080]/20 text-[#a0a0a0] text-xs">
                            🪝 {HOOK_TYPE_LABELS[s.hookType] ?? s.hookType}
                          </span>
                        )}
                        {s.tone && (
                          <span className="ml-2 px-1.5 py-0.5 rounded bg-[#406080]/20 text-[#a0a0a0] text-xs">
                            {s.tone}
                          </span>
                        )}
                      </span>
                    </div>
                    <span className="text-[#606080] text-xs font-display whitespace-nowrap">
                      {formatDate(s.createdAt)}
                    </span>
                  </div>
                </div>

                {/* Expanded script body */}
                {isExpanded && (
                  <div className="px-4 py-4 space-y-4">
                    <div className="flex flex-wrap justify-end gap-2">
                      <button type="button" onClick={() => setPerforming(s.id)} className="px-4 py-2 rounded-lg bg-[#E0B45C] hover:bg-[#f0c46c] text-[#0d1520] font-bold transition-all text-sm font-display" data-perform>🎥 Prompter</button>
                      <RecordThisButton
                        handoff={() => ({ source: "script", recruiting: false, title: s.title, topic: s.topic, painPoint: s.painPoint, tone: s.tone, script: prompterParts({ hook: s.hook, body: s.script, callToAction: s.callToAction }), scriptId: s.id })}
                        onError={setError}
                      />
                    </div>
                    {s.hook && (
                      <div className="p-4 rounded-lg border border-[#c08020]/30 bg-[#204060]/10">
                        <p className="text-[#c08020] font-bold font-display text-sm mb-1">
                          🪝 Hook
                        </p>
                        <p className="text-[#e0e0e0] leading-relaxed text-sm font-display whitespace-pre-wrap">
                          {s.hook}
                        </p>
                      </div>
                    )}
                    {s.script && (
                      <div className="p-4 rounded-lg border border-[#406080]/30 bg-[#0d1520]/50">
                        <p className="text-[#c08020] font-bold font-display text-sm mb-1">
                          🎬 Script
                        </p>
                        <p className="text-[#e0e0e0] leading-relaxed text-sm whitespace-pre-wrap" data-saved-script-text>
                          {composeFullScript({ hook: s.hook, body: s.script, callToAction: s.callToAction })}
                        </p>
                        {s.format === "overlay" && s.voiceover.length > 0 && (
                          <ul className="mt-3 space-y-1 text-xs text-[#a0a0a0]">
                            {s.voiceover.map((l, i) => (
                              <li key={i}><span className="text-[#c08020]">On screen:</span> {l.onScreen} <span className="text-[#606080]">· show: {l.broll}</span></li>
                            ))}
                          </ul>
                        )}
                      </div>
                    )}
                    {s.callToAction && (
                      <div className="p-3 rounded-lg border border-[#406080]/30 bg-[#204060]/10">
                        <p className="text-[#c08020] font-bold font-display text-sm mb-1">
                          🎯 Call to Action
                        </p>
                        <p className="text-[#e0e0e0] leading-relaxed text-sm font-display">
                          {s.callToAction}
                        </p>
                      </div>
                    )}
                    {s.caption && (
                      <div className="p-4 rounded-lg border border-[#406080]/30 bg-[#0d1520]/50">
                        <p className="text-[#c08020] font-bold font-display text-sm mb-1">
                          ✍️ Caption
                        </p>
                        <p className="text-[#e0e0e0] leading-relaxed text-sm font-display whitespace-pre-wrap">
                          {s.caption}
                        </p>
                      </div>
                    )}
                    {s.hashtags && s.hashtags.length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {s.hashtags.map((tag) => (
                          <span
                            key={tag}
                            className="inline-block px-2 py-1 rounded-md bg-[#c08020]/10 border border-[#c08020]/30 text-[#c08020] text-sm font-display"
                          >
                            {tag}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Actions */}
                <div className="px-4 py-3 border-t border-[#406080]/20 bg-[#0d1520]/50 flex gap-2 flex-wrap">
                  <button
                    onClick={() =>
                      setExpandedId((prev) => (prev === s.id ? null : s.id))
                    }
                    className="flex-1 px-2 py-2 rounded-lg border text-xs font-display transition-colors bg-[#204060]/30 border-[#406080]/30 text-[#e0e0e0] hover:bg-[#204060]/50"
                  >
                    {isExpanded ? "🙈 Hide" : "👁️ View"}
                  </button>
                  <button
                    onClick={() => handleCopy(s)}
                    className="flex-1 px-2 py-2 rounded-lg bg-[#204060]/30 border border-[#406080]/30 text-[#e0e0e0] hover:bg-[#204060]/50 text-xs font-display transition-colors"
                  >
                    {copiedId === s.id ? "✅ Copied" : "📋 Copy"}
                  </button>
                  <button
                    onClick={() => handleDownload(s)}
                    className="px-2 py-2 rounded-lg bg-[#204060]/30 border border-[#406080]/30 text-[#e0e0e0] hover:bg-[#204060]/50 text-xs font-display transition-colors"
                  >
                    {downloadedId === s.id ? "✅ Downloaded!" : "📥 Download"}
                  </button>
                  <button
                    onClick={() => handleDelete(s.id)}
                    disabled={deletingId === s.id}
                    className="px-2 py-2 rounded-lg bg-red-900/10 border border-red-700/20 text-red-400/60 hover:text-red-400 text-xs font-display transition-colors disabled:opacity-30"
                  >
                    🗑️
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
      {performing !== null && (() => {
        const sc = scripts.find((x) => x.id === performing);
        return sc ? <Prompter parts={prompterParts({ hook: sc.hook, body: sc.script, callToAction: sc.callToAction })} scriptId={sc.id} title={sc.title} onClose={() => setPerforming(null)} /> : null;
      })()}
    </div>
  );
}
