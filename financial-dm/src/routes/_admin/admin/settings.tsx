import { Link, createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import * as armor from "~/lib/armorConfig";
import * as lifeMyths from "~/lib/lifeMyths";
import { MYTH_DECK } from "~/components/life/mythDeck";
import * as wealthProfile from "~/lib/wealthProfile";
import * as armorLoot from "~/lib/armorLoot";
import * as wealthLoot from "~/lib/wealthLoot";
import * as lootPages from "~/lib/lootPages";
import * as brand from "~/lib/brand";
import { REVIEW_ITEMS, flattenConfig, type SettingsViewId } from "~/lib/reviewItems";
import { getSignoffs, setSignoff, type Signoffs } from "~/server/homeState";
import { getMailStatus } from "~/server/mail";
import type { MailStatus } from "~/server/mail.server";
import { MAIL_TEMPLATES } from "~/lib/mailTemplates";
import { errorText } from "~/lib/errorText";
import { fmtDay } from "~/lib/dates";

/**
 * Settings: a hub that points at the config and content other tools own.
 * File-based config is shown read-only with a note on where it changes,
 * placeholders are flagged, and John can mark a view reviewed.
 */
export const Route = createFileRoute("/_admin/admin/settings")({
  validateSearch: (s: Record<string, unknown>): { view?: SettingsViewId } => ({
    view: s.view === "brand" || s.view === "quizzes" || s.view === "loot" || s.view === "flags" || s.view === "email" ? s.view : undefined,
  }),
  component: SettingsPage,
});

const card = "rounded-xl border border-[#24364f] bg-[#111a28]";
const focus = "focus:outline-none focus-visible:ring-2 focus-visible:ring-[#c8a24b]";
const btn = `shrink-0 px-3 py-1.5 rounded-lg border border-[#24364f] text-[#9aa3b2] hover:text-[#e8e4da] hover:border-[#c8a24b]/60 font-display text-xs ${focus}`;
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const linkTo = (to: string, search?: Record<string, string>) => ({ to, search } as any);

/** Picks the plain data exports of a config module: objects, arrays, strings, and numbers, never functions or types. */
function dataExports(mod: Record<string, unknown>, only?: string[]): Array<[string, unknown]> {
  // Sorted by name so the server and the browser render the same order.
  return Object.entries(mod)
    .filter(([k, v]) => (only ? only.includes(k) : true) && v !== null && typeof v !== "function" && typeof v !== "undefined")
    .sort(([a], [b]) => a.localeCompare(b));
}

interface ViewDef {
  id: SettingsViewId;
  title: string;
  where: string;
  sections: Array<{ label: string; data: unknown }>;
  reviewKeys: string[];
}

const VIEWS: ViewDef[] = [
  {
    id: "brand",
    title: "Brand: name, tagline, handle, links, fixed lines, posting mix, colors",
    where: "Everything here lives in one file, src/lib/brand.ts. Change a value there and every page, caption, slide, and prompt follows on the next deploy.",
    sections: dataExports(brand as unknown as Record<string, unknown>).map(([k, v]) => ({ label: k, data: v })),
    reviewKeys: ["brand_values"],
  },
  {
    id: "quizzes",
    title: "Quiz copy and estimate values",
    where: "These live in the quiz config files in the site's code (armorConfig, lifeMyths, wealthProfile). Tell Jen or Claude what to change and it ships with the next deploy.",
    sections: [
      ...dataExports(armor as Record<string, unknown>).filter(([, v]) => typeof v === "object").map(([k, v]) => ({ label: `Life Insurance Quiz · ${k}`, data: v })),
      { label: "Life Insurance Quiz · Myth or Math deck", data: MYTH_DECK },
      ...dataExports(lifeMyths as Record<string, unknown>).filter(([, v]) => typeof v === "object").map(([k, v]) => ({ label: `Life Insurance Quiz myths · ${k}`, data: v })),
      ...dataExports(wealthProfile as Record<string, unknown>, ["STAT_META", "TIER_CONFIG", "TIER_META", "CLASS_META"]).map(([k, v]) => ({ label: `Money Check-Up · ${k}`, data: v })),
    ],
    reviewKeys: ["quiz_life_copy", "quiz_wealth_copy"],
  },
  {
    id: "loot",
    title: "Free guides",
    where: "The Life Insurance Quiz guide pages and the Money Check-Up guides live in the guide config files (armorLoot, lootPages, wealthLoot). Swap a guide by changing its file address there.",
    sections: [
      ...dataExports(armorLoot as Record<string, unknown>).filter(([, v]) => typeof v === "object").map(([k, v]) => ({ label: `Life Insurance Quiz guides · ${k}`, data: v })),
      ...dataExports(lootPages as Record<string, unknown>, ["LOOT_PAGES"]).map(([k, v]) => ({ label: `Guide pages · ${k}`, data: v })),
      ...dataExports(wealthLoot as Record<string, unknown>, ["LOOT_TABLE"]).map(([k, v]) => ({ label: `Money Check-Up guides · ${k}`, data: v })),
    ],
    reviewKeys: ["loot_armor", "loot_wealth_guides"],
  },
  {
    id: "flags",
    title: "Flag word list",
    where: "Every tool scans its draft against these words and warns before you post. The list lives in src/lib/brand.ts as FLAG_WORDS.",
    sections: [{ label: "FLAG_WORDS", data: brand.FLAG_WORDS }],
    reviewKeys: ["flag_words"],
  },
];

const ENTRIES: Array<{ label: string; blurb: string; to?: string; search?: Record<string, string>; view?: SettingsViewId }> = [
  { label: "Brand", blurb: "Your name, tagline, handle, social links, opener and sign off, domain, daily video mix, and colors. One file drives every page.", view: "brand" },
  { label: "Quiz copy and estimate values", blurb: "The Life Insurance Quiz's estimate numbers, tier copy, and myth cards; the Money Check-Up's result copy.", view: "quizzes" },
  { label: "Free guides", blurb: "The guide pages and the ten downloadable PDFs the quizzes hand out.", view: "loot" },
  { label: "Flag word list", blurb: "Words the tools flag before you post: guarantees, hype, anything that sounds like a stock tip.", view: "flags" },
  { label: "How To", blurb: "Every guide in one place: making content, recording, the quizzes and leads, and settings.", to: "/admin/how-to" },
  { label: "Password", blurb: "Change the password for these private tools.", to: "/admin/settings/password" },
  { label: "Email notifications and templates", blurb: "Where John's notifications go, whether sending is set up, and the wording of every email the site can send.", view: "email" },
];

function SettingsPage() {
  const { view } = Route.useSearch();
  const def = VIEWS.find((v) => v.id === view);
  return (
    <main className="min-h-dvh py-6 px-4" style={{ background: "linear-gradient(180deg, #0d1520 0%, #111a28 50%, #0d1520 100%)" }} data-settings>
      <div className="max-w-4xl mx-auto space-y-5">
        <div>
          <h1 className="text-2xl sm:text-3xl font-display text-[#c8a24b]">⚙️ Settings</h1>
          <p className="text-[#9aa3b2] text-xs mt-1">Where everything is set. Each entry opens the screen that owns it; file-based config is shown read-only.</p>
        </div>
        {view === "email" ? <EmailView /> : def ? <ConfigView def={def} /> : <Hub />}
      </div>
    </main>
  );
}

function Hub() {
  return (
    <ul className="space-y-2">
      {ENTRIES.map((e) => (
        <li key={e.label} className={`${card} p-4 flex flex-wrap items-start justify-between gap-3`} data-setting={e.label}>
          <div className="min-w-0">
            <p className="text-[#e8e4da] font-display">{e.label}</p>
            <p className="text-[#9aa3b2] text-xs mt-0.5">{e.blurb}</p>
          </div>
          {e.to && <Link {...linkTo(e.to, e.search)} className={btn}>Open →</Link>}
          {e.view && <Link {...linkTo("/admin/settings", { view: e.view })} className={btn} data-settings-view-link={e.view}>View values →</Link>}
        </li>
      ))}
    </ul>
  );
}

function ConfigView({ def }: { def: ViewDef }) {
  // null while loading, so the review buttons cannot flash "Mark reviewed" before the answer arrives.
  const [signoffs, setSignoffs] = useState<Signoffs | null>(null);
  const [busy, setBusy] = useState("");
  const [loadError, setLoadError] = useState("");
  useEffect(() => {
    getSignoffs()
      .then(setSignoffs)
      .catch((e) => {
        setSignoffs({});
        setLoadError(errorText(e, "Could not load the review marks; they may show as unreviewed until the page is refreshed."));
      });
  }, []);
  const sections = useMemo(() => def.sections.map((s) => ({ ...s, rows: flattenConfig(s.data) })), [def]);
  const placeholders = sections.reduce((t, s) => t + s.rows.filter((r) => r.placeholder).length, 0);
  const reviews = REVIEW_ITEMS.filter((r) => def.reviewKeys.includes(r.key));
  const toggle = async (key: string, signed: boolean) => {
    setBusy(key);
    setLoadError("");
    try {
      const res = await setSignoff({ data: { key, signed } });
      if (!res.ok) setLoadError(res.error || "Could not save that review mark.");
      if (res.ok)
        setSignoffs((prev) => {
          const next = { ...(prev ?? {}) };
          if (signed) next[key] = res.signedAt ?? new Date().toISOString();
          else delete next[key];
          return next;
        });
    } catch (e) {
      setLoadError(errorText(e, "Could not save that review mark."));
    } finally {
      setBusy("");
    }
  };
  return (
    <div className="space-y-4" data-settings-view={def.id}>
      <Link {...linkTo("/admin/settings")} className="text-xs font-display text-[#9aa3b2] hover:text-[#c8a24b]">← All settings</Link>
      <section className={`${card} p-4`}>
        <h2 className="font-display text-[#e8e4da] text-lg">{def.title}</h2>
        <p className="text-[#9aa3b2] text-xs mt-1">Read-only. {def.where}</p>
        <p className={`text-xs mt-2 ${placeholders ? "text-[#e0c080]" : "text-[#7fd08a]"}`} data-placeholder-count={placeholders}>
          {placeholders ? `${placeholders} value${placeholders === 1 ? " looks" : "s look"} like a placeholder. Flagged below.` : "No placeholders found."}
        </p>
        {loadError && <p className="mt-2 text-xs text-red-300" data-signoff-error>{loadError}</p>}
        {reviews.length > 0 && (
          <ul className="mt-3 space-y-1.5" data-review-list>
            {reviews.map((r) => {
              const at = signoffs?.[r.key];
              return (
                <li key={r.key} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[#24364f] px-3 py-2" data-review={r.key} data-signed={at ? "true" : "false"}>
                  <span className="text-sm text-[#e8e4da]">{r.label}{at && <span className="block text-[11px] text-[#7fd08a]">Reviewed by John · {fmtDay(at)}</span>}</span>
                  <button type="button" onClick={() => toggle(r.key, !at)} disabled={busy === r.key || signoffs === null} className={at ? btn : `${btn} bg-[#c8a24b] text-[#0d1520] border-[#c8a24b] hover:text-[#0d1520]`} data-review-toggle>
                    {at ? "Undo" : "✔ Mark reviewed by John"}
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>
      {sections.map((s) => (
        <section key={s.label} className={`${card} overflow-hidden`} data-config-section>
          <h3 className="px-4 py-2 border-b border-[#24364f]/60 font-display text-[#c8a24b] text-sm">{s.label}</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <tbody>
                {s.rows.slice(0, 400).map((r) => (
                  <tr key={r.path} className={`border-b border-[#24364f]/30 ${r.placeholder ? "bg-[#c8a24b]/10" : ""}`} data-placeholder={r.placeholder ? "true" : undefined}>
                    <td className="px-4 py-1.5 text-[#808080] font-mono whitespace-nowrap align-top">{r.path}</td>
                    <td className="px-4 py-1.5 text-[#e8e4da] align-top break-words">{r.placeholder && <span className="mr-2 text-[10px] uppercase tracking-wider text-[#c8a24b] font-display">placeholder</span>}{r.value}</td>
                  </tr>
                ))}
                {s.rows.length > 400 && <tr><td colSpan={2} className="px-4 py-2 text-[#6b7686]">and {s.rows.length - 400} more rows in the file</td></tr>}
              </tbody>
            </table>
          </div>
        </section>
      ))}
    </div>
  );
}

/** Email status and templates, read-only. Templates live in the mail templates file. */
function EmailView() {
  const [status, setStatus] = useState<MailStatus | null>(null);
  const [statusError, setStatusError] = useState("");
  useEffect(() => {
    getMailStatus().then(setStatus).catch((e) => setStatusError(errorText(e, "Could not check the email setup. Refresh to try again.")));
  }, []);
  return (
    <div className="space-y-4" data-settings-view="email">
      <Link {...linkTo("/admin/settings")} className="text-xs font-display text-[#9aa3b2] hover:text-[#c8a24b]">← All settings</Link>
      <section className={`${card} p-4`} data-mail-status data-configured={status?.configured ? "true" : "false"}>
        <h2 className="font-display text-[#e8e4da] text-lg">Email notifications</h2>
        {statusError ? (
          <p className="text-red-300 text-xs mt-1" data-mail-status-error>{statusError}</p>
        ) : !status ? (
          <p className="text-[#9aa3b2] text-xs mt-1">Checking...</p>
        ) : status.configured ? (
          <p className="text-[#7fd08a] text-sm mt-1">Sending is set up. From <span className="text-[#e8e4da]">{status.from}</span> via <span className="text-[#e8e4da]">{status.host}</span>. John's notifications go to <span className="text-[#e8e4da]">{status.notifyTo}</span>.</p>
        ) : (
          <div className="text-sm mt-1 space-y-1">
            <p className="text-[#e0c080]">Sending is not set up yet, so no email goes out. Everything else works normally.</p>
            <p className="text-[#9aa3b2] text-xs">Missing in Vercel: <span className="font-mono text-[#e8e4da]">{status.missing.join(", ")}</span>. Notifications will go to <span className="text-[#e8e4da]">{status.notifyTo}</span> once they do.</p>
          </div>
        )}
        <p className="text-[11px] text-[#6b7686] mt-2">Plain SMTP, so it works with any provider. Set SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM, and optionally NOTIFY_TO.</p>
      </section>
      {MAIL_TEMPLATES.map((t) => {
        const sample = t.sample();
        return (
          <section key={t.id} className={`${card} overflow-hidden`} data-mail-template={t.id}>
            <div className="px-4 py-3 border-b border-[#24364f]/60">
              <h3 className="font-display text-[#c8a24b] text-sm">{t.name}</h3>
              <p className="text-[11px] text-[#9aa3b2] mt-0.5">To: {t.to} · When: {t.when}</p>
            </div>
            <div className="px-4 py-3">
              <p className="text-xs text-[#808080]">Sample subject</p>
              <p className="text-sm text-[#e8e4da]">{sample.subject}</p>
              <p className="text-xs text-[#808080] mt-3">Sample body</p>
              <pre className="text-xs text-[#c9d3e3] whitespace-pre-wrap font-sans mt-1">{sample.text}</pre>
            </div>
          </section>
        );
      })}
      <p className="text-[11px] text-[#6b7686]">Wording lives in the mail templates file. Tell Jen or Claude what to change.</p>
    </div>
  );
}
