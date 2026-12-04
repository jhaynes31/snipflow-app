/**
 * Serves the built site (dist/) on 127.0.0.1:3000 for the local test rig:
 * static client files first, the TanStack Start handler for everything else.
 * Build first with `bun run build`.
 */
const root = new URL("../..", import.meta.url).pathname.replace(/\/$/, "");
const mod = (await import(`${root}/dist/server/server.js`)).default as { fetch: (r: Request) => Promise<Response> } | ((r: Request) => Promise<Response>);
const fetchFn = typeof mod === "function" ? mod : mod.fetch;
const PORT = Number(process.env.SITE_PORT || 3000);
Bun.serve({
  port: PORT,
  hostname: "127.0.0.1",
  async fetch(req) {
    const url = new URL(req.url);
    const f = Bun.file(`${root}/dist/client${url.pathname}`);
    if (url.pathname !== "/" && !url.pathname.includes("..") && (await f.exists())) return new Response(f);
    return fetchFn(req);
  },
});
console.log(`site on http://127.0.0.1:${PORT}`);
