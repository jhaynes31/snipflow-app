import { createServerFn } from "@tanstack/react-start";
import { sql } from "~/db";
import { requireAdmin } from "~/server/auth";
import { ensureLeadsTable, quizTypeLabel } from "~/server/leads";
import { parseStatusHistory } from "~/lib/attribution";
import { SHELL_CONFIG } from "~/lib/adminShell";
import { EMPTY_CARD, clockTime, daysUntil, dayWord, isCold, todayYmd, waitingFor, weekStartIso, ymdInZone, type HomeCard, type HomeItem } from "~/lib/home";
import { calendlyAvailable, upcomingAppointments } from "~/server/calendly.server";
import { isDismissed, loadDismissals, type Dismissals } from "~/server/homeState";

/**
 * Home, data side. One small server function per card so the page loads
 * them in parallel and shows each as it arrives. Every query is capped.
 * Read-only: nothing here changes a record, and nothing goes to an AI
 * model. Cards show names and which quiz, never dollar figures or
 * individual answers.
 */

const LIMIT = SHELL_CONFIG.cardItemLimit;
/** Rows fetched per card before dismissals are applied, so the count stays honest at John's volumes. */
const WINDOW = 50;
const n = (v: unknown) => Number(v ?? 0);
const s = (v: unknown) => String(v ?? "");

/** Drops dismissed items (whose state has not changed) and builds the card from what is left. */
function finish(items: HomeItem[], href: string, d: Dismissals, extra?: Record<string, unknown>): HomeCard & Record<string, unknown> {
  const live = items.filter((it) => !isDismissed(d, it.key, it.sig));
  if (!live.length) return { ...EMPTY_CARD, ...(extra ?? {}) };
  return { count: live.length, href, items: live.slice(0, LIMIT), ...(extra ?? {}) };
}

/** Leads at New, newest first. */
export const getHomeNewLeads = createServerFn()
  .middleware([requireAdmin])
  .handler(async (): Promise<HomeCard> => {
    const [d] = await Promise.all([loadDismissals(), ensureLeadsTable()]);
    const rows = (await sql()`SELECT id, name, quiz_type, quiz_result, created_at FROM leads WHERE status = 'New' ORDER BY created_at DESC LIMIT ${WINDOW}`) as Array<Record<string, unknown>>;
    const now = new Date();
    return finish(
      rows.map((r) => ({
        id: n(r.id),
        title: s(r.name),
        meta: [quizTypeLabel(s(r.quiz_type)), s(r.quiz_result), `waiting ${waitingFor(s(r.created_at), now)}`].filter(Boolean).join(" · "),
        href: `/admin/leads?lead=${n(r.id)}`,
        key: `lead:${n(r.id)}`,
        sig: `New|${s(r.created_at)}`,
      })),
      "/admin/leads",
      d,
    );
  });

/** Leads at Contacted with no status change for the cold threshold. Oldest first. */
export const getHomeColdLeads = createServerFn()
  .middleware([requireAdmin])
  .handler(async (): Promise<HomeCard> => {
    const [d] = await Promise.all([loadDismissals(), ensureLeadsTable()]);
    const rows = (await sql()`SELECT id, name, quiz_type, status_history, created_at FROM leads WHERE status = 'Contacted' ORDER BY created_at ASC LIMIT ${WINDOW * 4}`) as Array<Record<string, unknown>>;
    const now = new Date();
    const items: HomeItem[] = [];
    for (const r of rows) {
      const hist = parseStatusHistory(r.status_history);
      const last = hist.length ? hist[hist.length - 1].at : s(r.created_at);
      if (!isCold(last, now)) continue;
      items.push({
        id: n(r.id),
        title: s(r.name),
        meta: `${quizTypeLabel(s(r.quiz_type))} · contacted ${waitingFor(last, now)} ago, no change since`,
        href: `/admin/leads?lead=${n(r.id)}`,
        key: `cold:${n(r.id)}`,
        sig: `Contacted|${last}`,
      });
    }
    return finish(items, "/admin/leads", d);
  });

export interface AppointmentsCard extends HomeCard {
  available: boolean;
  today: number;
  error?: string;
}

/** Upcoming Calendly appointments, when a booking source is set up. */
export const getHomeAppointments = createServerFn()
  .middleware([requireAdmin])
  .handler(async (): Promise<AppointmentsCard> => {
    if (!calendlyAvailable()) return { ...EMPTY_CARD, available: false, today: 0 };
    const d = await loadDismissals();
    try {
      const res = await upcomingAppointments();
      if (res.error) return { ...EMPTY_CARD, available: true, today: 0, error: `Calendly: ${res.error}` };
      const appts = res.appointments;
      const today = todayYmd();
      const items: HomeItem[] = appts.map((a, i) => {
        const ymd = ymdInZone(a.startIso);
        return {
          id: i + 1,
          title: a.inviteeName || "Appointment",
          meta: `${dayWord(ymd, today)} ${clockTime(a.startIso)} · ${a.eventName}`,
          href: "/admin/leads",
          key: `appt:${a.id}`,
          sig: a.startIso,
          tag: daysUntil(ymd, today) === 0 ? "today" : undefined,
        };
      });
      const todayCount = appts.filter((a) => ymdInZone(a.startIso) === today).length;
      return { ...finish(items, "/admin/leads", d), available: true, today: todayCount };
    } catch (e) {
      return { ...EMPTY_CARD, available: true, today: 0, error: `Calendly: ${String((e as Error)?.message ?? e)}` };
    }
  });

export interface HomeNumbers {
  weekStart: string;
  newLeads: number;
  booked: number;
  sold: number;
}

/** Raw counts for this week. No rates. */
export const getHomeNumbers = createServerFn()
  .middleware([requireAdmin])
  .handler(async (): Promise<HomeNumbers> => {
    await ensureLeadsTable();
    const weekStart = weekStartIso();
    const [nl] = (await sql()`SELECT count(*)::int AS n FROM leads WHERE created_at >= ${weekStart}`) as Array<{ n: number }>;
    const moved = (await sql()`SELECT status_history FROM leads WHERE status IN ('Booked', 'Showed', 'Sold') ORDER BY created_at DESC LIMIT 500`) as Array<Record<string, unknown>>;
    let booked = 0;
    let sold = 0;
    const since = Date.parse(weekStart);
    for (const r of moved) {
      const h = parseStatusHistory(r.status_history);
      if (h.some((x) => x.status === "Booked" && Date.parse(x.at) >= since)) booked += 1;
      if (h.some((x) => x.status === "Sold" && Date.parse(x.at) >= since)) sold += 1;
    }
    return { weekStart, newLeads: n(nl?.n), booked, sold };
  });
