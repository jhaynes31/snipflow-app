import { describe, expect, test } from "bun:test";
import { ADMIN_TABS, activeTab, availableTabs, crumb, greetingWord } from "./adminShell";

describe("admin shell", () => {
  test("tabs are in the fixed order and every built one has a route", () => {
    expect(ADMIN_TABS.map((t) => t.id)).toEqual(["home", "planner", "forge", "studio", "leads", "quizzes", "howto", "settings"]);
    for (const t of availableTabs()) expect(t.to.startsWith("/admin")).toBe(true);
    // Home, the Week Planner, Content, Studio, and Leads are never collapsed away on a phone.
    for (const id of ["home", "planner", "forge", "studio", "leads"]) expect(ADMIN_TABS.find((t) => t.id === id)?.mobilePrimary).toBe(true);
    expect(ADMIN_TABS.filter((t) => t.mobilePrimary).length).toBe(5);
  });

  test("child screens keep the parent tab active", () => {
    expect(activeTab("/admin")?.id).toBe("home");
    expect(activeTab("/admin/")?.id).toBe("home");
    expect(activeTab("/admin/leads")?.id).toBe("leads");
    expect(activeTab("/admin/settings/password")?.id).toBe("settings");
    expect(activeTab("/admin/forge")?.id).toBe("forge");
    expect(activeTab("/login")).toBeUndefined();
  });

  test("breadcrumbs name the deep screen and stay empty on a main view", () => {
    expect(crumb("/admin/forge", { tab: "script", view: "forge" })?.sub).toEqual([]);
    expect(crumb("/admin/forge", { tab: "carousel", view: "saved" })?.sub).toEqual(["Carousels", "Saved work"]);
    expect(crumb("/admin/settings/password", {})?.sub).toEqual(["Password"]);
    expect(crumb("/admin/studio", { video: 3 })?.sub).toEqual(["Video"]);
  });

  test("greeting follows the clock", () => {
    expect(greetingWord(7)).toBe("Morning");
    expect(greetingWord(13)).toBe("Afternoon");
    expect(greetingWord(20)).toBe("Evening");
  });
});
