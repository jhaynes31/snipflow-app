"use client";

import { useEffect } from "react";
import { usePaginatedQuery, useQuery } from "convex/react";
import { api } from "@/convex/_generated/api";

const PAGE = 100;

/**
 * Every job in the search and its open events. The server sends the jobs a
 * page at a time, because all of them together can be more than one query
 * may read; this asks for each next page until they're all here. Undefined
 * until then, so no list or count is ever shown half full.
 */
export function useJobs() {
  const { results, status, loadMore } = usePaginatedQuery(api.lookout.data.jobsPage, {}, { initialNumItems: PAGE });
  const events = useQuery(api.lookout.data.openEvents);
  useEffect(() => {
    if (status === "CanLoadMore") loadMore(PAGE);
  }, [status, loadMore]);
  if (status !== "Exhausted" || !events) return undefined;
  return { jobs: results, events };
}
