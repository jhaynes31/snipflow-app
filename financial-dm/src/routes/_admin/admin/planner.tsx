import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import WeekPlanner, { type PlannerView } from "~/components/planner/WeekPlanner";
import { EASTERN } from "~/lib/dates";
import { isYmd, weekStartOf, ymdInZone } from "~/lib/weekPlan";

/**
 * The Week Planner (rebrand spec, Phase 4). URL state:
 * /admin/planner?week=YYYY-MM-DD (a Monday) &day=0..6 &view=grid|film|post
 */
export const Route = createFileRoute("/_admin/admin/planner")({
  validateSearch: (s: Record<string, unknown>): { week?: string; day?: number; view?: PlannerView } => ({
    week: isYmd(s.week) ? weekStartOf(s.week) : undefined,
    day: Number.isInteger(Number(s.day)) && Number(s.day) >= 0 && Number(s.day) <= 6 && s.day !== undefined ? Number(s.day) : undefined,
    view: s.view === "film" || s.view === "post" ? s.view : s.view === "grid" ? "grid" : undefined,
  }),
  component: PlannerPage,
});

function PlannerPage() {
  const { week, day, view } = Route.useSearch();
  const navigate = useNavigate();
  // The week is John's current week in Eastern time; it is put in the URL on the client so the server and browser never disagree.
  useEffect(() => {
    if (!week) void navigate({ to: "/admin/planner", search: (s: Record<string, unknown>) => ({ ...s, week: weekStartOf(ymdInZone(new Date(), EASTERN)) }) as never, replace: true });
  }, [week, navigate]);
  return (
    <main className="min-h-dvh py-6 px-4 pb-24 md:pb-8" style={{ background: "linear-gradient(180deg, #0d1520 0%, #111a28 50%, #0d1520 100%)" }}>
      <div className="max-w-[100rem] mx-auto space-y-4">
        <header className="text-center space-y-1 no-print">
          <h1 className="font-display text-2xl text-[#c8a24b]">📅 Week Planner</h1>
          <p className="text-[#9aa3b2] text-sm">Plan the week, write the pieces, film from a queue, post from a kit.</p>
        </header>
        {week ? <WeekPlanner week={week} day={day} view={view ?? "grid"} /> : <p className="text-center text-[#9aa3b2] text-sm">Finding this week...</p>}
      </div>
    </main>
  );
}
