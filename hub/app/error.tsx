"use client";

import { Btn, LinkBtn } from "@/core/ui";

/** When a page fails. The toolbar stays, so every other place is still a tap away. */
export default function PageError({ error, retry }: { error: Error & { digest?: string }; retry: () => void }) {
  return (
    <div className="sh-container sh-narrow">
      <h1 className="sh-h1">This page couldn&apos;t load.</h1>
      <p>Nothing you saved is lost. Try it again, or use the tabs to go somewhere else.</p>
      <div className="sh-choices">
        <Btn onClick={() => retry()}>Try again</Btn>
        <LinkBtn href="/" variant="secondary">Back home</LinkBtn>
      </div>
      <details className="sh-hint">
        <summary>What went wrong</summary>
        <p style={{ overflowWrap: "anywhere" }}>{error.message}</p>
      </details>
    </div>
  );
}
