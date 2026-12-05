import { describe, expect, test } from "bun:test";
import { MAIL_TEMPLATES, newLeadEmail } from "./mailTemplates";
import { BRAND_NAME } from "./brand";

describe("mail templates", () => {
  test("John's lead notice carries contact details and a link, never answers or dollars", () => {
    const m = newLeadEmail({ id: 42, name: "Sam Rivera", phone: "316-555-0100", email: "sam@example.com", quizLabel: "Life Insurance Check", result: "Gold", source: "TikTok" });
    expect(m.subject).toBe("New lead: Sam Rivera");
    expect(m.text).toContain("316-555-0100");
    expect(m.text).toContain("/admin/leads?lead=42");
    expect(m.text).not.toMatch(/\$\d/);
    expect(m.html).toContain("Open in Leads");
  });

  test("every template has a working sample signed by the brand", () => {
    for (const t of MAIL_TEMPLATES) {
      const s = t.sample();
      expect(s.subject.length).toBeGreaterThan(3);
      expect(s.text).toContain(BRAND_NAME);
      expect(s.text).not.toContain("Financial DM");
    }
  });
});
