/**
 * The address a framed app is opened at. Pure, so it can be tested.
 *
 * No trailing slash when the app's own route is empty (2026-12-26, Jen:
 * the Fascia Release button showed a blank, broken frame). "/fitness/app/"
 * is redirected by the site to "/fitness/app", and a redirect inside a
 * frame is where the browser's frame policy trips; the address without
 * the slash loads straight away.
 */
export function embedSrc(appPath: string, inner: string[], params: Record<string, string>, outerSearch = ""): string {
  const p = new URLSearchParams(outerSearch);
  for (const [k, v] of Object.entries(params)) p.set(k, v);
  const q = p.toString();
  const path = inner.filter(Boolean).map(encodeURIComponent).join("/");
  return `${appPath.replace(/\/+$/, "")}${path ? `/${path}` : ""}${q ? `?${q}` : ""}`;
}
