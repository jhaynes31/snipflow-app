import { useEffect, useState } from "react";
import type { GuideBlock, GuidePage as Guide } from "~/lib/guides";
import { GUIDE_CTA, GUIDE_FOOTER, guidePdfUrl } from "~/lib/guides";
import { BRAND_NAME } from "~/lib/brand";

/**
 * The one guide page template: header band, John's intro, the body blocks,
 * the follow box with a QR code, and the footer with the disclaimer. On
 * screen it sits on the navy background with Download and Print buttons. In
 * print (and in the PDF, printed from this same page) only the cream sheet
 * remains. Nothing on the page is ever submitted or saved.
 */
export default function GuidePage({ page }: { page: Guide }) {
  const [qr, setQr] = useState<string>("");
  useEffect(() => {
    let alive = true;
    import("qrcode")
      .then((m) => m.toString(GUIDE_CTA.url, { type: "svg", margin: 0, color: { dark: "#1b2230", light: "#0000" } }))
      .then((svg) => alive && setQr(svg))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  return (
    <main className="guide-page min-h-dvh py-6 px-3 sm:px-6" style={{ background: "linear-gradient(180deg, #0d1520 0%, #111a28 50%, #0d1520 100%)" }}>
      <style>{PRINT_CSS}</style>
      <div className="guide-toolbar max-w-3xl mx-auto mb-4 flex flex-wrap items-center justify-between gap-3">
        <a href="/" className="text-[#9aa3b2] hover:text-[#e8e4da] text-sm font-display">
          ← {BRAND_NAME}
        </a>
        <div className="flex gap-2">
          <a href={guidePdfUrl(page.id)} download className="px-4 py-2 rounded-lg bg-[#c8a24b] hover:bg-[#a98430] text-[#0d1520] font-bold font-display text-sm">
            ⬇️ Download PDF
          </a>
          <button type="button" onClick={() => window.print()} className="px-4 py-2 rounded-lg border border-[#24364f] text-[#e8e4da] hover:border-[#c8a24b] font-display text-sm">
            🖨️ Print
          </button>
        </div>
      </div>

      <article className="guide-sheet max-w-3xl mx-auto rounded-xl border border-[#c8a24b]/50 shadow-2xl shadow-black/40 text-[#1b2230]" style={{ background: "#f4efe4" }}>
        <div className="guide-inner px-5 py-6 sm:px-10 sm:py-8">
          <header className="flex items-center gap-4 border-b-2 border-[#c8a24b]/60 pb-4">
            <div className="shrink-0 w-14 h-14 rounded-full bg-[#0d1520] text-3xl flex items-center justify-center" aria-hidden="true">
              {page.icon}
            </div>
            <div className="min-w-0">
              <p className="guide-kicker font-body text-[#a98430] text-[11px] tracking-[0.25em] uppercase">
                {GUIDE_FOOTER.brand} · {GUIDE_FOOTER.agentTitle} · Free guide
              </p>
              <h1 className="font-display text-[#0d1520] text-2xl sm:text-3xl leading-tight mt-0.5">{page.title}</h1>
              <p className="text-[#4a5262] italic text-sm sm:text-base mt-1">{page.subtitle}</p>
            </div>
          </header>

          <p className="guide-john mt-4 rounded-r-lg border-l-4 border-[#c8a24b] bg-white/60 px-4 py-2.5 text-[15px] leading-relaxed">
            <span className="font-display text-[#a98430]">John says: </span>
            {page.intro}
          </p>

          <div className="mt-2">
            {page.body.map((block, i) => (
              <Block key={i} block={block} />
            ))}
          </div>

          <div className="guide-cta mt-5 rounded-lg border border-dashed border-[#a98430] bg-white/60 px-4 py-3 flex items-center gap-4">
            <div className="flex-1 min-w-0">
              <p className="font-display text-[#0d1520] text-base leading-snug">{GUIDE_CTA.text}</p>
              <a href={GUIDE_CTA.url} className="text-[#a98430] underline underline-offset-2 text-sm break-all">
                {GUIDE_CTA.url.replace(/^https?:\/\//, "")}
              </a>
            </div>
            <div className="shrink-0 w-[68px] h-[68px]" aria-label="QR code for John's channel" role="img" dangerouslySetInnerHTML={{ __html: qr }} />
          </div>

          <footer className="mt-4 border-t border-[#c8a24b]/60 pt-3 text-[#4a5262]">
            <p className="font-display text-[#0d1520] text-sm">
              {GUIDE_FOOTER.brand} · {GUIDE_FOOTER.agentTitle}
            </p>
            <p className="text-[11px] leading-snug mt-1">{GUIDE_FOOTER.disclaimer}</p>
          </footer>
        </div>
      </article>
    </main>
  );
}

function Block({ block }: { block: GuideBlock }) {
  const heading = "heading" in block && block.heading ? <h2 className="font-display text-[#a98430] text-lg mt-4 mb-1.5 tracking-wide">{block.heading}</h2> : null;
  const th = "border border-[#a98430]/50 bg-[#c8a24b]/15 font-display font-normal text-[#1b2230] text-left px-2 py-1.5";
  const td = "border border-[#a98430]/50 bg-white/50 px-2 py-1";
  switch (block.type) {
    case "paragraph":
      return <p className="mt-3 text-[14px] leading-relaxed">{block.text}</p>;
    case "note":
      return (
        <p className={`mt-4 rounded-lg px-4 py-3 text-[14px] leading-relaxed ${block.tone === "safety" ? "guide-safety border-2 border-[#8b2020]/60 bg-white/70 font-medium" : "border border-[#a98430]/50 bg-white/60"}`} data-note={block.tone ?? "info"}>
          {block.tone === "safety" && <span aria-hidden="true">⚠️ </span>}
          {block.text}
        </p>
      );
    case "checklist":
      return (
        <div>
          {heading}
          <ul className="guide-check list-none pl-0 space-y-1.5">
            {block.items.map((item) => (
              <li key={item} className="relative pl-8 text-[14px] leading-relaxed">
                <span aria-hidden="true" className="absolute left-0 top-[3px] w-[16px] h-[16px] rounded-[3px] border-[1.5px] border-[#a98430] bg-white/70" />
                {item}
              </li>
            ))}
          </ul>
        </div>
      );
    case "steps":
      return (
        <div>
          {heading}
          <ol className="list-decimal pl-5 space-y-1.5">
            {block.items.map((item) => (
              <li key={item} className="text-[14px] leading-relaxed">
                {item}
              </li>
            ))}
          </ol>
        </div>
      );
    case "questions":
      return (
        <div>
          {heading}
          <ol className="list-decimal pl-5 space-y-3">
            {block.items.map((item) => (
              <li key={item} className="text-[14px] leading-relaxed">
                {item}
                {Array.from({ length: block.lines ?? 1 }).map((_, i) => (
                  <div key={i} className="guide-line" aria-hidden="true" />
                ))}
              </li>
            ))}
          </ol>
        </div>
      );
    case "table":
      return (
        <div>
          {heading}
          <table className="guide-table w-full border-collapse text-[13px]">
            <thead>
              <tr>
                {block.columns.map((c) => (
                  <th key={c} className={th}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {Array.from({ length: block.rows }).map((_, r) => (
                <tr key={r}>
                  {block.columns.map((c) => (
                    <td key={c} className={`${td} h-[34px]`} />
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "filled":
      return (
        <div>
          {heading}
          <table className="guide-table w-full border-collapse text-[13px]">
            <thead>
              <tr>
                {block.columns.map((c) => (
                  <th key={c} className={th}>
                    {c}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, r) => (
                <tr key={r}>
                  {row.map((cell, c) => (
                    <td key={c} className={td}>
                      {cell}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
    case "fields":
      return (
        <div className="guide-fields">
          {heading}
          <div className="space-y-2">
            {block.items.map((label) => (
              <div key={label} className="flex items-end gap-2 text-[14px]">
                <span className="shrink-0 text-[#1b2230]">{label}</span>
                <span className="guide-line flex-1" aria-hidden="true" />
              </div>
            ))}
          </div>
        </div>
      );
    case "pagebreak":
      return <div className="guide-pagebreak" aria-hidden="true" />;
    case "facts":
      return (
        <div>
          {heading}
          <ul className="list-disc pl-5 space-y-1">
            {block.items.map((item) => (
              <li key={item} className="text-[14px] leading-relaxed">
                {item}
              </li>
            ))}
          </ul>
        </div>
      );
  }
}

/** Fill-in lines tall enough to write on by hand, and the print layout: only the sheet, edge to edge, 0.6in of padding. */
const PRINT_CSS = `
.guide-sheet { font-family: Lora, Georgia, 'Times New Roman', serif; }
.guide-line { display: block; height: 0.32in; border-bottom: 1px solid rgba(169,132,48,.8); }
.guide-fields .guide-line { height: 0.28in; }
@media (max-width: 480px) { .guide-kicker { letter-spacing: 0.12em; } }
.guide-pagebreak { height: 0; }
@media print {
  @page { size: Letter; margin: 0; }
  html, body { background: #f4efe4 !important; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  .guide-page { background: #f4efe4 !important; padding: 0 !important; min-height: 0 !important; }
  .guide-toolbar { display: none !important; }
  .guide-sheet { max-width: none !important; border: 0 !important; border-radius: 0 !important; box-shadow: none !important; font-size: 12.5px; }
  .guide-inner { padding: 0.45in 0.55in !important; }
  .guide-sheet p, .guide-sheet li, .guide-sheet td, .guide-sheet th, .guide-sheet dd, .guide-sheet dt { font-size: 12.5px !important; line-height: 1.4 !important; }
  .guide-table td { height: 24px !important; }
  .guide-line { height: 0.26in !important; }
  .guide-fields .guide-line { height: 0.24in !important; }
  header { padding-bottom: 6px !important; }
  header h1 { font-size: 24px !important; }
  header p { margin-top: 0 !important; }
  .guide-check li, ul.list-disc li { margin-top: 2px !important; }
  ol.list-decimal li { margin-top: 3px !important; margin-bottom: 3px !important; }
  .guide-john { margin-top: 8px !important; padding-top: 6px !important; padding-bottom: 6px !important; }
  h2 { margin-top: 9px !important; margin-bottom: 3px !important; font-size: 15px !important; }
  .guide-cta { margin-top: 9px !important; padding-top: 6px !important; padding-bottom: 6px !important; }
  .guide-cta [role="img"] { width: 56px !important; height: 56px !important; }
  footer { margin-top: 8px !important; padding-top: 6px !important; }
  footer p:last-child { font-size: 10px !important; line-height: 1.3 !important; }
  [data-note] { margin-top: 8px !important; padding: 6px 10px !important; }
  .guide-table, .guide-cta, .guide-john, .guide-safety, .guide-fields { break-inside: avoid; }
  .guide-pagebreak { break-before: page; height: 0; }
  h2 { break-after: avoid; }
}
`;
