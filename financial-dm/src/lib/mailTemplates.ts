import { BRAND_NAME, BRAND_TAGLINE, siteOrigin } from "./brand";

/**
 * Every email the site can send, as plain text with a light HTML twin.
 * John's notifications carry just enough to act (a name, a quiz, a phone
 * number, a link into the admin), never quiz answers or dollar figures.
 */

export interface MailBody {
  subject: string;
  text: string;
  html: string;
}

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] as string);

const footer = () => `${BRAND_NAME} · ${BRAND_TAGLINE}`;

/** A calm, brand-colored wrapper. Text first; HTML is the same words. */
function wrap(title: string, paragraphs: string[], cta?: { label: string; href: string }): MailBody {
  const text = [title, "", ...paragraphs, ...(cta ? ["", `${cta.label}: ${cta.href}`] : []), "", footer()].join("\n");
  const html = `<div style="font-family:Lora,Georgia,serif;background:#f4efe4;padding:24px"><div style="max-width:560px;margin:0 auto;background:#fbf8f1;border:2px solid #0d1520;border-radius:12px;padding:24px;color:#1b2230"><h1 style="font-family:'Playfair Display',Georgia,serif;color:#0d1520;font-size:22px;margin:0 0 12px">${esc(title)}</h1>${paragraphs.map((p) => `<p style="font-size:16px;line-height:1.5;margin:0 0 12px;white-space:pre-line">${esc(p)}</p>`).join("")}${cta ? `<p style="margin:20px 0 0"><a href="${esc(cta.href)}" style="display:inline-block;background:#c8a24b;color:#1b2230;font-weight:600;padding:12px 20px;border-radius:8px;text-decoration:none">${esc(cta.label)}</a></p>` : ""}<p style="font-size:12px;color:#6b6355;margin:24px 0 0">${esc(footer())}</p></div></div>`;
  return { subject: title, text, html };
}

// ── To John ─────────────────────────────────────────────────────────

export interface NewLeadNotice {
  id: number;
  name: string;
  phone: string;
  email: string;
  quizLabel: string;
  result: string;
  source: string;
}

export function newLeadEmail(l: NewLeadNotice): MailBody {
  return wrap(`New lead: ${l.name}`, [
    `${l.name} just finished the ${l.quizLabel}${l.result ? ` and landed on ${l.result}` : ""}.`,
    [l.phone && `Phone: ${l.phone}`, l.email && `Email: ${l.email}`, l.source && `Found you via: ${l.source}`].filter(Boolean).join("\n"),
    "The full record is in Leads. Answers stay there, not in this email.",
  ], { label: "Open in Leads", href: `${siteOrigin()}/admin/leads?lead=${l.id}` });
}

/** For the Settings view: what each template is, when it goes out, and a sample. */
export const MAIL_TEMPLATES = [
  { id: "new_lead", name: "New lead", to: "John", when: "Someone finishes a quiz and leaves their details.", sample: () => newLeadEmail({ id: 1, name: "Sam Rivera", phone: "316-555-0100", email: "sam@example.com", quizLabel: "Life Insurance Check", result: "Gold", source: "TikTok" }) },
] as const;
