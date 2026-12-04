/**
 * Stand-in for Neon's HTTP SQL endpoint, for the local test rig only.
 *
 * The site talks to its database through @neondatabase/serverless over HTTP.
 * This tiny server speaks the same protocol (POST {query, params} with the
 * connection string in a header, rows back as arrays of text with type ids)
 * and runs each query against a plain local Postgres with the `pg` package.
 * Start it, then run the site with NEON_LOCAL_ENDPOINT=http://127.0.0.1:4455/sql.
 *
 *   bun run scripts/test/neon-shim.ts
 */
import pg from "pg";

const PORT = Number(process.env.SHIM_PORT || 4455);
const pools = new Map<string, pg.Pool>();
const poolFor = (conn: string) => {
  let p = pools.get(conn);
  if (!p) {
    p = new pg.Pool({ connectionString: conn, max: 4 });
    pools.set(conn, p);
  }
  return p;
};
/** Keep every value as the text Postgres sent; the driver parses by type id, exactly as with Neon. */
const textTypes = { getTypeParser: () => (v: string) => v } as unknown as pg.CustomTypesConfig;

async function run(client: pg.PoolClient | pg.Pool, query: string, params: unknown[]) {
  const r = await client.query({ text: query, values: params as never[], rowMode: "array", types: textTypes });
  return { command: r.command, rowCount: r.rowCount, fields: r.fields.map((f) => ({ name: f.name, dataTypeID: f.dataTypeID })), rows: r.rows };
}

const pgError = (e: unknown) => {
  const err = e as Record<string, unknown>;
  return Response.json({ message: String(err?.message ?? e), code: err?.code, severity: err?.severity, detail: err?.detail, hint: err?.hint, position: err?.position }, { status: 400 });
};

Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  async fetch(req) {
    if (req.method !== "POST") return new Response("neon shim", { status: 200 });
    const conn = req.headers.get("Neon-Connection-String") || process.env.DATABASE_URL || "";
    const body = (await req.json()) as { query?: string; params?: unknown[]; queries?: Array<{ query: string; params?: unknown[] }> };
    const pool = poolFor(conn);
    try {
      if (Array.isArray(body.queries)) {
        const client = await pool.connect();
        try {
          await client.query("BEGIN");
          const results = [];
          for (const q of body.queries) results.push(await run(client, q.query, q.params ?? []));
          await client.query("COMMIT");
          return Response.json({ results });
        } catch (e) {
          await client.query("ROLLBACK").catch(() => {});
          return pgError(e);
        } finally {
          client.release();
        }
      }
      return Response.json(await run(pool, body.query ?? "", body.params ?? []));
    } catch (e) {
      return pgError(e);
    }
  },
});
console.log(`neon shim on http://127.0.0.1:${PORT}/sql`);
