"use client";

/** When the frame around every page fails. It replaces the whole document, so it brings its own plain styles. */
export default function GlobalError({ error }: { error: Error & { digest?: string } }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: "system-ui, sans-serif", maxWidth: "36rem", margin: "0 auto", padding: "3rem 1.25rem", lineHeight: 1.6, colorScheme: "light dark" }}>
        <title>The Shire</title>
        <h1>The Shire couldn&apos;t open.</h1>
        <p>Nothing you saved is lost. Try opening it again.</p>
        <button type="button" onClick={() => window.location.reload()} style={{ font: "inherit", padding: "0.6rem 1.2rem" }}>Open it again</button>
        <p>If you need help right now, call or text 988, or call 911.</p>
        <details>
          <summary>What went wrong</summary>
          <p style={{ overflowWrap: "anywhere" }}>{error.message}</p>
        </details>
      </body>
    </html>
  );
}
