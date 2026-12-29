"use client";

import { catchError, type ErrorInfo } from "next/error";

/**
 * Wraps one piece of a page so that if it fails, only it goes missing. On
 * 2026-12-29 one home page line failed for John and took the whole page
 * with it. Says which piece it was and keeps the technical words behind
 * "What went wrong", so either of them can pass those along. `quiet` shows
 * nothing at all, for pieces that aren't content.
 */
function Fallback({ name, quiet }: { name: string; quiet?: boolean }, { error, retry }: ErrorInfo) {
  if (quiet) return null;
  return (
    <div className="sh-hint" role="status">
      {name} couldn&apos;t load just now. Everything else still works.{" "}
      <button type="button" className="sh-link" onClick={() => retry()}>Try again</button>
      <details>
        <summary>What went wrong</summary>
        <p style={{ overflowWrap: "anywhere" }}>{error instanceof Error ? error.message : String(error)}</p>
      </details>
    </div>
  );
}

export const SafePiece = catchError(Fallback);
