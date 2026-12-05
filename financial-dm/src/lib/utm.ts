/**
 * Campaign tags from the address bar (utm_source and friends), kept in
 * sessionStorage so they survive a refresh mid-quiz. Shared by both quizzes.
 */
export interface Utm {
  utm_source: string;
  utm_medium: string;
  utm_campaign: string;
}
const EMPTY: Utm = { utm_source: "", utm_medium: "", utm_campaign: "" };

export function readUtm(storageKey: string): Utm {
  if (typeof window === "undefined") return EMPTY;
  const params = new URLSearchParams(window.location.search);
  const utm = { utm_source: params.get("utm_source") || "", utm_medium: params.get("utm_medium") || "", utm_campaign: params.get("utm_campaign") || "" };
  try {
    if (utm.utm_source || utm.utm_medium || utm.utm_campaign) sessionStorage.setItem(storageKey, JSON.stringify(utm));
  } catch {
    /* ignore */
  }
  return utm;
}

export function storedUtm(storageKey: string): Utm {
  if (typeof window === "undefined") return EMPTY;
  try {
    const stored = sessionStorage.getItem(storageKey);
    if (stored) {
      const p = JSON.parse(stored);
      return { utm_source: p.utm_source || "", utm_medium: p.utm_medium || "", utm_campaign: p.utm_campaign || "" };
    }
  } catch {
    /* ignore */
  }
  return EMPTY;
}
