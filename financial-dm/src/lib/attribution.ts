/**
 * Lead bookkeeping shared by the lead save and the Leads page: where the
 * visitor said they found John, the status column, outcomes, and the
 * status history stored with each lead.
 */

// ── "Where did you find John?" ──────────────────────

export const FOUND_VIA_OPTIONS = [
  { id: "tiktok", label: "TikTok" },
  { id: "youtube", label: "YouTube" },
  { id: "friend", label: "A friend or family member" },
  { id: "google", label: "Google" },
  { id: "other", label: "Other" },
] as const;

export type FoundVia = (typeof FOUND_VIA_OPTIONS)[number]["id"];

export function foundViaLabel(id: string | undefined | null): string {
  return FOUND_VIA_OPTIONS.find((o) => o.id === id)?.label ?? (id ? String(id) : "");
}

export function isFoundVia(v: unknown): v is FoundVia {
  return FOUND_VIA_OPTIONS.some((o) => o.id === v);
}

// ── Lead outcomes ───────────────────────────────────

/**
 * The dashboard's status column, extended. The first three keep their
 * original names and meanings; the last three are new.
 */
export const LEAD_STATUSES = ["New", "Contacted", "Booked", "Showed", "Sold", "Not a fit"] as const;
export type LeadStatus = (typeof LEAD_STATUSES)[number];

export function isLeadStatus(v: unknown): v is LeadStatus {
  return LEAD_STATUSES.includes(v as LeadStatus);
}

export const NOT_A_FIT_REASONS = [
  { id: "not_ready", label: "Not ready yet" },
  { id: "just_curious", label: "Just curious" },
  { id: "already_covered", label: "Already covered" },
  { id: "outside_area", label: "Outside John's area" },
  { id: "price", label: "Price" },
  { id: "other", label: "Other" },
] as const;
export type NotAFitReason = (typeof NOT_A_FIT_REASONS)[number]["id"];

export const PRODUCT_TYPES = [
  { id: "term_life", label: "Term life" },
  { id: "other", label: "Other" },
] as const;
export type ProductType = (typeof PRODUCT_TYPES)[number]["id"];

export function reasonLabel(id: string | undefined | null): string {
  return NOT_A_FIT_REASONS.find((r) => r.id === id)?.label ?? "";
}

export function productLabel(id: string | undefined | null): string {
  return PRODUCT_TYPES.find((p) => p.id === id)?.label ?? "";
}

export interface StatusChange {
  status: string;
  at: string;
}

/** Parse the stored history, tolerating an empty or damaged value. */
export function parseStatusHistory(raw: unknown): StatusChange[] {
  try {
    const p = JSON.parse(String(raw ?? ""));
    if (!Array.isArray(p)) return [];
    return p
      .map((x) => (x && typeof x === "object" ? { status: String((x as StatusChange).status ?? ""), at: String((x as StatusChange).at ?? "") } : null))
      .filter((x): x is StatusChange => Boolean(x && x.status));
  } catch {
    return [];
  }
}

/** Short text for the source column: any link tags first, then the visitor's own answer. */
export function sourceSummary(lead: { found_via?: string | null; utm_source?: string; utm_medium?: string; utm_campaign?: string }): string {
  const parts: string[] = [];
  const utm = [lead.utm_source, lead.utm_medium, lead.utm_campaign].filter(Boolean).join(" / ");
  if (utm) parts.push(utm);
  if (lead.found_via) parts.push(`Said: ${foundViaLabel(lead.found_via)}`);
  return parts.length ? parts.join(" · ") : "Direct";
}
