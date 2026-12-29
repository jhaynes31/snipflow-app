"use client";

import Link from "next/link";
import { useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

/** The Lookout's Today line: an interview today or tomorrow, or new strong matches. Silent otherwise, and for anyone it isn't open to. */
export function LookoutToday() {
  const t = useQuery(api.lookout.data.today);
  if (!t) return null;
  if (t.interview) {
    return (
      <Link href={`/lookout/jobs/${t.interview.jobId}`} className="sh-card block no-underline">
        <strong>The Lookout:</strong> interview with {t.interview.employer} {new Date(t.interview.at).toLocaleString(undefined, { weekday: "long", hour: "numeric", minute: "2-digit" })}.
      </Link>
    );
  }
  if (t.strong) {
    return (
      <Link href="/lookout/jobs" className="sh-card block no-underline">
        <strong>The Lookout:</strong> {t.strong === 1 ? "one new job looks" : `${t.strong} new jobs look`} like a strong fit.
      </Link>
    );
  }
  return null;
}
