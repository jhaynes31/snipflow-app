import { neon, neonConfig } from "@neondatabase/serverless";

// Local test rig only (scripts/test): point the driver at a stand-in for Neon's
// HTTP endpoint so the whole site runs against a plain local Postgres.
// Never set in production; Neon's own endpoint is used whenever this is unset.
if (process.env.NEON_LOCAL_ENDPOINT) neonConfig.fetchEndpoint = process.env.NEON_LOCAL_ENDPOINT;

/**
 * Server-only handle to the team's database (Neon serverless Postgres over HTTP).
 * The connection string comes from `DATABASE_URL`, which the owner connects via
 * the database card and which is injected into the sandbox and passed to the live
 * host on publish. Resolved lazily (per call, not at module load) so the site
 * still builds and serves before a database is connected. The error only
 * surfaces if a query actually runs without `DATABASE_URL`.
 *
 * Use it only inside a `createServerFn()` handler or an `src/routes/api/*` route
 * (never client code):
 *
 *   const getPosts = createServerFn().handler(async () => {
 *     const rows = await sql()`select id, title, created_at from posts`;
 *     // Coerce non-primitive columns (timestamps are JS Dates) to strings before
 *     // returning to the client, or React will refuse to render them:
 *     return rows.map((r) => ({ ...r, created_at: String(r.created_at) }));
 *   });
 */
export const sql = () => {
  const raw = process.env.DATABASE_URL;
  if (!raw) {
    throw new Error(
      "DATABASE_URL is not set. Connect a database (via the database card) before running queries.",
    );
  }
  // Harden the connection string against stray quotes or surrounding whitespace
  // (e.g. a value stored with literal "..." around it on the host). neon() rejects
  // such strings as "not a valid URL", so trim and strip one layer of matching
  // quotes before handing the string to the driver.
  const url = raw.trim().replace(/^(['"])(.*)\1$/, "$2");
  return neon(url);
};
