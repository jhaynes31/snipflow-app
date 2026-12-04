/**
 * The admin shell. One config drives the top bar, the phone bottom bar,
 * breadcrumbs, and which tools are switched on. Adding a tool later is one
 * entry here.
 */

export type TabId = "home" | "planner" | "forge" | "studio" | "leads" | "quizzes" | "howto" | "settings";

export interface AdminTab {
  id: TabId;
  /** Full label for desktop. */
  label: string;
  /** Short label for tablets and the phone bar. */
  short: string;
  icon: string;
  to: string;
  search?: Record<string, string>;
  /** An unbuilt tool's tab is hidden and its cards never render. */
  available: boolean;
  /** Phones: the most used tabs sit in the bottom bar; the rest go under More. */
  mobilePrimary: boolean;
}

/** One place that says what exists. Flip a flag and the shell and Home follow. */
export const TOOLS_BUILT = {
  /** The Week Planner (rebrand spec, Phase 4). */
  planner: false,
  forge: true,
  /** The Recording Studio (recording studio spec). */
  studio: true,
  leads: true,
  quizzes: true,
  howto: true,
  settings: true,
  /** Needs a readable booking source; decided server-side by the presence of CALENDLY_TOKEN. */
  appointments: false,
} as const;

export const ADMIN_TABS: AdminTab[] = [
  { id: "home", label: "Home", short: "Home", icon: "🏠", to: "/admin", available: true, mobilePrimary: true },
  { id: "planner", label: "Week Planner", short: "Week", icon: "📅", to: "/admin/planner", available: TOOLS_BUILT.planner, mobilePrimary: true },
  { id: "forge", label: "Content", short: "Content", icon: "✍️", to: "/admin/forge", search: { tab: "script", view: "forge" }, available: TOOLS_BUILT.forge, mobilePrimary: true },
  { id: "studio", label: "Recording Studio", short: "Studio", icon: "🎬", to: "/admin/studio", available: TOOLS_BUILT.studio, mobilePrimary: true },
  { id: "leads", label: "Leads", short: "Leads", icon: "📬", to: "/admin/leads", available: TOOLS_BUILT.leads, mobilePrimary: true },
  { id: "quizzes", label: "Quizzes", short: "Quizzes", icon: "📝", to: "/admin/quizzes", available: TOOLS_BUILT.quizzes, mobilePrimary: false },
  { id: "howto", label: "How To", short: "How To", icon: "📖", to: "/admin/how-to", available: TOOLS_BUILT.howto, mobilePrimary: false },
  { id: "settings", label: "Settings", short: "Settings", icon: "⚙️", to: "/admin/settings", available: TOOLS_BUILT.settings, mobilePrimary: false },
];

export const availableTabs = () => ADMIN_TABS.filter((t) => t.available);

/** Which tab a path belongs to. Child screens keep their parent's tab marked. */
export function activeTab(pathname: string): AdminTab | undefined {
  const p = pathname.replace(/\/+$/, "") || "/";
  if (p === "/admin") return ADMIN_TABS[0];
  let best: AdminTab | undefined;
  for (const t of ADMIN_TABS) {
    if (t.id === "home") continue;
    if ((p === t.to || p.startsWith(t.to + "/")) && (!best || t.to.length > best.to.length)) best = t;
  }
  return best ?? (p.startsWith("/admin/") ? ADMIN_TABS[0] : undefined);
}

const FORGE_TABS: Record<string, string> = { script: "Scripts", carousel: "Carousels", card: "Social cards", broll: "B roll finder" };

/**
 * Breadcrumb for deep screens: the tool name, then where inside it John is.
 * Empty when he is on a tool's main view.
 */
export function crumb(pathname: string, search: Record<string, unknown>): { tab: AdminTab; sub: string[] } | null {
  const tab = activeTab(pathname);
  if (!tab) return null;
  const sub: string[] = [];
  const s = (k: string) => (search[k] == null ? "" : String(search[k]));
  const p = pathname.replace(/\/+$/, "");
  if (tab.id === "forge") {
    const t = s("tab") || "script";
    if (t !== "script" || s("view") === "saved") sub.push(FORGE_TABS[t] ?? t);
    if (s("view") === "saved") sub.push("Saved work");
  } else if (tab.id === "studio") {
    if (s("video")) sub.push("Video");
  } else if (tab.id === "planner") {
    if (s("day")) sub.push("Day");
  } else if (tab.id === "settings") {
    if (p.endsWith("/password")) sub.push("Password");
  }
  return { tab, sub };
}

/** Shell config. Only the shell and Home read these. */
export const SHELL_CONFIG = {
  cardItemLimit: 5,
  coldLeadDays: 7,
  /** "none" until CALENDLY_TOKEN is set. */
  bookingSource: "calendly" as "none" | "calendly",
  /** John's week starts Monday at midnight, Eastern time. Every "today" and clock time on Home uses this zone. */
  weekStart: { weekday: 1, hour: 0, timeZone: "America/New_York" },
} as const;

/** Time-aware and plain. */
export function greetingWord(hour: number): "Morning" | "Afternoon" | "Evening" {
  if (hour < 12) return "Morning";
  if (hour < 17) return "Afternoon";
  return "Evening";
}
