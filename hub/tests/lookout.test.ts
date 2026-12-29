import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { INTAKE, MUST_HAVE_FOR_DOCUMENTS, nextQuestion } from "../convex/lookout/intake.ts";
import { vetChange } from "../convex/lookout/adminPure.ts";
import { AGENCIES, daysUntil, recruiterNote, searchLink } from "../convex/lookout/agencies.ts";
import { chooseSearch, missingExperience, seniorInText, requiresDegree, rescanFacts, verificationNote, verificationQuestions, dedupeKey, FACT_KEYS, hardChecks, hourlyOf, MANUAL_MOVES, mergeFacts, normalizeUrl, jobSize, READ_BUDGET, parseHours, parsePay, rank, scanListing, STATUSES, type Facts } from "../convex/lookout/pure.ts";
import { IMPORT_SYSTEM, importSchema, LETTER_SYSTEM, READABLE, readerSchema, RESUME_ANSWER_KEYS, RESUME_SYSTEM } from "../convex/lookout/prompts.ts";
import { MANAGES_PEOPLE, workdayPosted, boardFromUrl, DEFAULT_SOURCES, defaultSources, feedItems, mergeNewDefaults, openFromPage, parseSource, sourceUrl, takeInTurns, titleFits, usFriendly, type SourceKind, RETIRED_KINDS, researchLinks, findAtEmployer, keywordSources } from "../convex/lookout/sources.ts";
import { blocking, fillFromSaved, findDashes, isOpenAnswer, jobSpecific, joinAnswerPairs, parseAnswerPairs, questionKey, renderResume, reviewDocument, scrubDashes } from "../convex/lookout/writing.ts";

// Sample listings for the acceptance tests. Fictional employers; the shapes are what real postings look like.
const GOOD = `Knowledge Base Specialist (Remote, US). Fully remote. We hire in all 50 states and you can work from anywhere in the US.
This is a back office role: you'll write and maintain help articles from tickets, with no customer contact. We work async, with few meetings and documented processes.
Schedule: set your own hours, as long as weekly deadlines are met. 30 hours per week. Pay range: $27 to $31 per hour, base pay. W2 employee with health insurance and paid time off.`;

const verifiedGood: Facts = {
  ...scanListing(GOOD).facts,
  travelOk: { state: "yes", source: "verified", note: "Recruiter confirmed by email: any US state is fine while traveling." },
  coldCalling: { state: "no", source: "verified" },
  salesQuota: { state: "no", source: "verified" },
  phoneHeavy: { state: "no", source: "verified" },
  meetingsFrequent: { state: "no", source: "verified" },
  realtimeConstant: { state: "no", source: "verified" },
  noOffice: { state: "yes", source: "verified" },
  commissionOnly: { state: "no", source: "verified" },
  legitimate: { state: "yes", source: "verified", note: "Careers page on the company's domain; listing matches." },
};

describe("1. relevant jobs beyond obvious customer service titles", () => {
  it("keeps documentation, operations, order, quality, claims, and records titles", () => {
    for (const t of ["Knowledge Base Specialist", "Order Processing Associate", "Claims Processor", "Support Operations Specialist", "Quality Assurance Analyst, Service", "CRM Data Coordinator", "Records Administrator", "Content Moderator", "Back Office Support Specialist"]) assert.ok(titleFits(t), t);
  });
  it("drops sales titles before reading further, and unrelated titles", () => {
    for (const t of ["Account Executive", "Inside Sales Representative", "Business Development Rep", "Customer Success Manager, Sales", "Senior Software Engineer"]) assert.equal(titleFits(t), false, t);
  });
  it("keeps US or unrestricted locations and drops other countries", () => {
    assert.ok(usFriendly("Remote, USA"));
    assert.ok(usFriendly(undefined));
    assert.equal(usFriendly("UK only"), false);
  });
});

describe("2. jobs that violate a mandatory requirement are rejected", () => {
  it("a fully verified good job passes and is ranked", () => {
    const r = rank(verifiedGood, { jobText: GOOD });
    assert.equal(r.verdict, "eligible", JSON.stringify(r.checks.filter((c) => c.result !== "pass")));
    assert.ok(r.score !== null && r.score >= 70, String(r.score));
  });
  const fails: [string, string][] = [
    ["commission only", "Remote sales support. 100% commission, unlimited earning potential."],
    ["low pay", "Remote. Fully remote. $18 per hour base pay, 30 hours per week."],
    ["40 hours", "Fully remote order specialist. 40 hours per week, $28 per hour base pay."],
    ["cold calling", "Fully remote. You will cold call small businesses. $30 per hour base pay. 30 hours per week."],
    ["office", "Hybrid role, in office 2 days a week. $30 per hour base pay. 30 hours per week."],
    ["phone heavy", "Fully remote. Answering inbound calls in our call center. $26 per hour base pay. 32 hours per week."],
  ];
  for (const [name, text] of fails) {
    it(`rejects: ${name}`, () => {
      const r = rank({ ...verifiedGood, ...scanListing(text).facts }, { jobText: text });
      assert.equal(r.verdict, "rejected", name);
      assert.equal(r.score, null, "a rejected job has no score to outweigh it");
    });
  }
  it("annual salary is judged per hour at the stated weekly hours", () => {
    assert.equal(Math.round(hourlyOf({ payMin: { state: "yes", value: "52000", source: "listing" }, payUnit: { state: "yes", value: "year", source: "listing" }, hours: { state: "yes", value: "35", source: "listing" } })!), 29);
    assert.equal(hourlyOf({ payMin: { state: "yes", value: "52000", source: "listing" }, payUnit: { state: "yes", value: "year", source: "listing" } }), null, "no hours, no guess");
  });
  it("an employer's confirmed reduced schedule rescues a 40 hour listing, nothing else does", () => {
    const f: Facts = { ...verifiedGood, hours: { state: "yes", value: "40", source: "listing" } };
    assert.equal(hardChecks(f).find((c) => c.key === "hours")!.result, "fail");
    assert.equal(hardChecks({ ...f, reducedHoursOk: { state: "yes", source: "verified", note: "Hiring manager: 32 hours is fine." } }).find((c) => c.key === "hours")!.result, "pass");
  });
});

describe("3. West Virginia eligibility and travel", () => {
  it("a state list without West Virginia means no", () => {
    assert.equal(scanListing("Remote. We can hire in the following states: Texas, Florida, Ohio, Georgia, Arizona.").facts.wvEligible?.state, "no");
  });
  it("a state list with West Virginia means yes", () => {
    assert.equal(scanListing("Remote. We can hire in the following states: Ohio, Pennsylvania, West Virginia.").facts.wvEligible?.state, "yes");
  });
  it("Virginia alone is not West Virginia", () => {
    assert.equal(scanListing("Remote. We can hire in the following states: Virginia, Maryland, Ohio, Texas.").facts.wvEligible?.state, "no");
  });
  it("an exclusion naming West Virginia means no", () => {
    assert.equal(scanListing("Remote in the US. We are not able to hire in California, Hawaii, or West Virginia at this time.").facts.wvEligible?.state, "no");
  });
  it("one fixed address means no travel, and that rejects", () => {
    const text = "Fully remote. You must work from your registered address at all times.";
    const f = { ...verifiedGood, travelOk: undefined, ...scanListing(text).facts };
    delete (f as Record<string, unknown>).travelOk;
    Object.assign(f, scanListing(text).facts);
    assert.equal(f.travelOk?.state, "no");
    assert.equal(rank(f).verdict, "rejected");
  });
  it("remote alone doesn't prove travel is allowed: unknown means check, never pass", () => {
    const f: Facts = { ...verifiedGood };
    delete f.travelOk;
    const r = rank(f);
    assert.equal(r.verdict, "check");
    assert.ok(r.uncertain.some((u) => /traveling/.test(u)));
  });
});

describe("4. sales roles and heavy interaction", () => {
  it("sales disguised as customer service is caught and flagged", () => {
    const text = "Customer Service Associate. Help customers and upsell our premium plans to hit monthly retention targets. Remote.";
    const s = scanListing(text);
    assert.equal(s.facts.salesQuota?.state, "yes");
    assert.ok(s.warnings.some((w) => /customer service/i.test(w)));
  });
  it("frequent meetings and live chat queues are found", () => {
    assert.equal(scanListing("Daily standups on camera. Camera must be on.").facts.meetingsFrequent?.state, "yes");
    assert.equal(scanListing("Handle 4 concurrent chats in our real-time support queue.").facts.realtimeConstant?.state, "yes");
  });
  it("earning potential is not guaranteed pay", () => {
    assert.ok(scanListing("Earning potential up to $90k!").warnings.some((w) => /earning potential/i.test(w)));
  });
});

describe("negation", () => {
  it("a listing that rules something out says no, not yes", () => {
    const s = scanListing("Fully remote, no commute. No cold calling, no quotas, and never any phone support. Not hybrid.");
    assert.equal(s.facts.coldCalling?.state, "no");
    assert.equal(s.facts.salesQuota?.state, "no");
    assert.equal(s.facts.phoneHeavy?.state, "no");
    assert.equal(s.facts.remote?.state, "yes");
    assert.equal(s.facts.noOffice, undefined);
  });
});

describe("5. expired, duplicate, and suspicious listings", () => {
  it("a 404, a 410, or a page saying it's filled is closed", () => {
    assert.equal(openFromPage(404, ""), "no");
    assert.equal(openFromPage(410, ""), "no");
    assert.equal(openFromPage(200, "<h1>Sorry, this position has been filled.</h1>"), "no");
    assert.equal(openFromPage(200, "<h1>Order Specialist</h1><p>Apply now</p>"), "yes");
    assert.equal(openFromPage(503, ""), "unknown");
  });
  it("the same job from two places is one job", () => {
    assert.equal(dedupeKey("Acme, Inc.", "Order Specialist (Remote)"), dedupeKey("ACME", "Order Specialist Remote US"));
    assert.equal(normalizeUrl("https://www.jobs.example.com/123/?utm_source=x&gh_src=y"), normalizeUrl("https://jobs.example.com/123"));
  });
  it("scam signs mark the employer as not legitimate, which rejects", () => {
    for (const text of ["We will send you a check to deposit to buy equipment.", "Interview via Telegram with our HR team.", "Buy gift cards for the office.", "Please send your bank login to set up payroll."]) {
      const s = scanListing(text);
      assert.equal(s.facts.legitimate?.state, "no", text);
      assert.equal(rank({ ...verifiedGood, legitimate: s.facts.legitimate }).verdict, "rejected");
    }
  });
});

describe("6. truthful, tailored documents", () => {
  const roles = [{ id: "r1", employer: "Mountain Supply Co", title: "Customer Service Representative", start: "2014-03", end: "2024-11", confirmed: true }];
  const source = "Customer Service Representative at Mountain Supply Co, 2014-03 to 2024-11. Answered about 60 emails a day. Zendesk, Excel.";
  it("employers, titles, and dates come from the history exactly", () => {
    const text = renderResume({ name: "Sam Rivers", email: "sam@example.com" }, { summary: "Ten years of careful written support.", skills: ["Zendesk", "Excel"], roles: [{ roleId: "r1", bullets: ["Answered about 60 emails a day"] }, { roleId: "invented", bullets: ["Ran a team of 40"] }], education: [] }, roles);
    assert.match(text, /Customer Service Representative, Mountain Supply Co/);
    assert.match(text, /March 2014 to November 2024/);
    assert.doesNotMatch(text, /team of 40/, "a role the history doesn't have is never printed");
  });
  it("a number that isn't in his profile blocks the document", () => {
    const issues = reviewDocument("• Answered 90 emails a day and raised satisfaction by 25%.", { sourceText: source, kind: "resume" });
    assert.ok(blocking(issues));
    assert.ok(issues.some((i) => i.text.includes("90")));
    assert.ok(issues.some((i) => i.text.includes("25%")));
    assert.equal(blocking(reviewDocument("EXPERIENCE\n• Answered about 60 emails a day.", { sourceText: source, kind: "resume" })), false);
  });
  it("health details are blocked unless he chose to share them", () => {
    assert.ok(blocking(reviewDocument("As an ADHD professional I focus deeply.", { sourceText: "", kind: "letter" })));
    assert.equal(blocking(reviewDocument("As an ADHD professional I focus deeply.", { sourceText: "", kind: "letter", allowHealthDisclosure: true })), false);
  });
  it("template phrases are flagged", () => {
    assert.ok(reviewDocument("I am a results-driven team player.", { sourceText: "", kind: "letter" }).some((i) => i.level === "fix"));
  });
  it("the writer is told never to invent, never to use dashes, and to ask instead", () => {
    for (const p of [RESUME_SYSTEM, LETTER_SYSTEM]) {
      assert.match(p, /Never invent/);
      assert.match(p, /without any hyphen or dash/);
      assert.match(p, /questions/);
      assert.match(p, /no claims about AI detection/i);
    }
  });
});

describe("7. no dash characters, and grammar kept", () => {
  const cases: [string, string][] = [
    ["Jan 2019 – Present", "Jan 2019 to Present"],
    ["2016-2019", "2016 to 2019"],
    ["Handled 60–80 tickets a day", "Handled 60 to 80 tickets a day"],
    ["Fixed it — then documented it", "Fixed it, then documented it"],
    ["Detail-oriented and self-starter", "Detail oriented and self starter"],
    ["Sent e-mail follow-ups", "Sent email follow ups"],
    ["Monday–Friday", "Monday to Friday"],
    ["Re-organized the non-profit's files", "Reorganized the nonprofit's files"],
    ["Call 304-555-0123", "Call 304.555.0123"],
    ["- Kept records", "• Kept records"],
    ["customer-facing, cross-functional work", "customer facing, cross functional work"],
  ];
  for (const [input, want] of cases) {
    it(`"${input}"`, () => {
      const out = scrubDashes(input);
      assert.equal(out, want);
      assert.equal(findDashes(out).length, 0);
    });
  }
  it("catches every kind of dash, including the rare ones", () => {
    const all = "a‐b a‑b a‒b a–b a—b a―b 5−2 a﹣b a－b x­y ---";
    assert.equal(findDashes(scrubDashes(all)).length, 0);
    assert.ok(findDashes(all).length >= 10);
  });
  it("a whole resume comes out with none", () => {
    const text = renderResume({ name: "Sam Rivers", email: "sam@example.com", phone: "304-555-0123", location: "West Virginia (Remote)" }, { summary: "Detail-oriented support pro — ten years.", skills: ["E-mail support", "Follow-up"], roles: [{ roleId: "r1", bullets: ["Cut response time 2019–2021"] }], education: ["Certificate — 2015"] }, [{ id: "r1", employer: "Blue-Ridge Supply", title: "Rep", start: "2014-03", confirmed: true }]);
    assert.equal(findDashes(text).length, 0, text);
    assert.match(text, /Blue Ridge Supply/);
    assert.match(text, /March 2014 to Present/);
  });
});

describe("8. asks instead of guessing", () => {
  it("an unknown critical fact sends a job to checking, never to approval", () => {
    assert.equal(rank({}).verdict, "check");
    for (const c of hardChecks({})) assert.notEqual(c.result, "pass", c.key);
  });
  it("the reader may only answer yes or no with the listing's own words, and never judges legitimacy", () => {
    const schema = readerSchema() as { required: string[] };
    assert.deepEqual(schema.required, READABLE);
    assert.ok(!READABLE.includes("legitimate") && !READABLE.includes("open"));
  });
  it("documents need his name and email from the interview first", () => {
    assert.deepEqual(MUST_HAVE_FOR_DOCUMENTS, ["name", "email"]);
    for (const k of MUST_HAVE_FOR_DOCUMENTS) assert.ok(INTAKE.some((q) => q.key === k));
  });
  it("a guess never overwrites a verified fact", () => {
    const merged = mergeFacts({ travelOk: { state: "yes", source: "verified" } }, { travelOk: { state: "no", source: "ai", note: "?" } });
    assert.equal(merged.travelOk?.source, "verified");
    const better = mergeFacts({ hours: { state: "yes", value: "40", source: "ai" } }, { hours: { state: "yes", value: "30", source: "listing" } });
    assert.equal(better.hours?.value, "30");
  });
  it("the interview asks one question at a time, skipped ones last", () => {
    assert.equal(nextQuestion(new Set(), new Set())?.key, "name");
    assert.equal(nextQuestion(new Set(), new Set(["name"]))?.key, "email");
    assert.equal(nextQuestion(new Set(INTAKE.map((q) => q.key).filter((k) => k !== "name")), new Set(["name"]))?.key, "name");
    assert.equal(new Set(INTAKE.map((q) => q.key)).size, INTAKE.length);
  });
});

describe("verification note", () => {
  it("asks only what's unknown, and asks nothing once everything is known", () => {
    const qs = verificationQuestions({ wvEligible: { state: "yes", source: "verified" } });
    assert.ok(!qs.some((q) => /West Virginia/.test(q)));
    assert.ok(qs.some((q) => /traveling/.test(q)));
    const note = verificationNote({}, { title: "Order Specialist", employer: "Acme" }, "Sam Rivers")!;
    assert.match(note, /Order Specialist role at Acme/);
    assert.doesNotMatch(note, /ADHD|autis|neurodiver/i);
  });
});

describe("9 to 11. approval, preserved documents, accurate status", () => {
  it("no hand move can mark a job approved or submitted; those have their own checked steps", () => {
    for (const s of STATUSES) for (const to of MANUAL_MOVES[s]) assert.ok(to !== "approved" && to !== "submitted" && to !== "ready", `${s} to ${to}`);
  });
  it("every status has a move list", () => {
    for (const s of STATUSES) assert.ok(Array.isArray(MANUAL_MOVES[s]));
  });
});

describe("12. his data can be deleted", () => {
  it("deleting a search clears every Lookout table", () => {
    const schema = readFileSync(new URL("../convex/schema.ts", import.meta.url), "utf8");
    const data = readFileSync(new URL("../convex/lookout/data.ts", import.meta.url), "utf8");
    const tables = [...schema.matchAll(/^ {2}(lo[A-Z]\w*): defineTable/gm)].map((m) => m[1]);
    assert.ok(tables.length >= 8);
    const line = data.split("\n").find((l) => l.includes("export const LOOKOUT_TABLES"))!;
    for (const t of tables) assert.ok(line.includes(`"${t}"`), t);
  });
});

describe("both of them can reach a search", () => {
  it("shows the partner's search when you have none, and yours when they have none", () => {
    assert.equal(chooseSearch({ mine: false, partnerOpen: true }), "partner");
    assert.equal(chooseSearch({ mine: true, partnerOpen: false }), "self");
    assert.equal(chooseSearch({ mine: true, partnerOpen: true, mineUntouched: true }), "partner", "an untouched own search doesn't hide the partner's");
    assert.equal(chooseSearch({ mine: true, partnerOpen: true, mineUntouched: false }), "self");
    assert.equal(chooseSearch({ mine: true, partnerOpen: true, mineUntouched: true, want: "self" }), "self", "a choice wins");
    assert.equal(chooseSearch({ mine: false, partnerOpen: false }), null);
  });
  it("remembers the choice when both are open, and never shows one that isn't", () => {
    assert.equal(chooseSearch({ mine: true, partnerOpen: true, want: "partner" }), "partner");
    assert.equal(chooseSearch({ mine: true, partnerOpen: true, want: "self" }), "self");
    assert.equal(chooseSearch({ mine: true, partnerOpen: false, want: "partner" }), "self");
  });
});

describe("resume upload", () => {
  it("is told to copy only what the resume says, and its answers only cover what a resume can", () => {
    assert.match(IMPORT_SYSTEM, /Never add, infer, round, or improve/);
    const schema = importSchema() as { properties: { answers: { required: string[] } } };
    assert.deepEqual(schema.properties.answers.required, [...RESUME_ANSWER_KEYS]);
    for (const k of RESUME_ANSWER_KEYS) assert.ok(INTAKE.some((q) => q.key === k), k);
    assert.ok(!(RESUME_ANSWER_KEYS as readonly string[]).includes("disclose"));
  });
});

describe("pay and hours parsing", () => {
  it("reads ranges, single rates, salaries, and k", () => {
    assert.deepEqual(parsePay("Pay: $27 to $31 per hour")?.min, 27);
    assert.equal(parsePay("$55,000 - $65,000 a year")?.unit, "year");
    assert.equal(parsePay("$60k to $70k")?.min, 60000);
    assert.equal(parsePay("Pay range: $50000 to $60000 USD per year")?.min, 50000);
    assert.equal(parsePay("$26.50/hr")?.min, 26.5);
  });
  it("reads hours, and treats plain full time as a question, not a rejection", () => {
    assert.equal(parseHours("30 to 35 hours per week")?.hours, 35);
    assert.equal(parseHours("This is a full-time role"), null);
    const f = scanListing("Fully remote. This is a full_time role.").facts;
    assert.equal(f.hours?.state, "unknown");
    assert.equal(hardChecks(f).find((c) => c.key === "hours")!.result, "unknown");
    assert.equal(parseHours("Part-time, 25 hours a week")?.hours, 25);
  });
});

describe("source parsers", () => {
  it("Greenhouse", () => {
    const p = parseSource({ kind: "greenhouse", token: "acme", name: "Acme", enabled: true }, { jobs: [{ id: 1, title: "Support Operations Specialist", absolute_url: "https://boards.greenhouse.io/acme/jobs/1", location: { name: "Remote, US" }, content: "&lt;p&gt;Fully remote.&lt;/p&gt;&lt;ul&gt;&lt;li&gt;Write SOPs&lt;/li&gt;&lt;/ul&gt;", updated_at: "2026-10-01T00:00:00Z" }] });
    assert.equal(p[0].title, "Support Operations Specialist");
    assert.match(p[0].description, /Fully remote\./);
    assert.match(p[0].description, /• Write SOPs/);
  });
  it("Lever, with its salary range", () => {
    const p = parseSource({ kind: "lever", token: "acme", name: "Acme", enabled: true }, [{ id: "x", text: "Order Specialist", hostedUrl: "https://jobs.lever.co/acme/x", applyUrl: "https://jobs.lever.co/acme/x/apply", categories: { location: "Remote", commitment: "Part-time" }, descriptionPlain: "Process orders.", lists: [], createdAt: 1790000000000, salaryRange: { min: 26, max: 30, currency: "USD", interval: "per-hour-wage" } }]);
    assert.equal(p[0].applyUrl, "https://jobs.lever.co/acme/x/apply");
    assert.equal(parsePay(p[0].payLine!)?.unit, "hour");
  });
  it("Ashby, Remotive, and Himalayas", () => {
    assert.equal(parseSource({ kind: "ashby", token: "a", name: "A", enabled: true }, { jobs: [{ title: "Claims Processor", jobUrl: "https://jobs.ashbyhq.com/a/1", descriptionPlain: "Remote." }] }).length, 1);
    assert.equal(parseSource({ kind: "remotive", token: "c", name: "R", enabled: true }, { jobs: [{ id: 5, url: "https://remotive.com/x", title: "Email Support Specialist", company_name: "B", description: "<p>Hi</p>", publication_date: "2026-10-20T10:00:00" }] })[0].employer, "B");
    assert.equal(parseSource({ kind: "himalayas", token: "q", name: "H", enabled: true }, { jobs: [{ title: "Data Entry Specialist", companyName: "C", applicationLink: "https://c.example/apply", minSalary: 52000, locationRestrictions: ["United States"], pubDate: 1790000000 }] })[0].payLine, "Salary range: $52000 USD per year");
  });
  it("an unexpected answer gives an empty list, not an error", () => {
    assert.deepEqual(parseSource({ kind: "greenhouse", token: "x", name: "X", enabled: true }, "<html>"), []);
  });
});

describe("facts", () => {
  it("every fact has a label and the reader covers all but the human checks", () => {
    assert.equal(READABLE.length, FACT_KEYS.length - 2);
  });
});

describe("the assistant", () => {
  const ctx = { roles: [{ id: "r1", employer: "Acme", title: "Rep", start: "2019-03", confirmed: true }], answerKeys: INTAKE.map((q) => q.key), notes: [{ id: "n1" }], jobs: [{ id: "j1", status: "new" }] };
  const base = { summary: "x", roleId: "", jobId: "", noteId: "", key: "", status: "", text: "", employer: "", title: "", start: "", endAction: "unchanged", end: "", location: "", duties: "", achievements: "", tools: "", sales: "unchanged", how: "", date: "" };
  it("marks a job ended with a real date, and nothing without one", () => {
    assert.ok(vetChange({ ...base, kind: "roleUpdate", roleId: "r1", endAction: "set", end: "2025-06" }, ctx));
    assert.equal(vetChange({ ...base, kind: "roleUpdate", roleId: "r1", endAction: "set", end: "" }, ctx), null);
    assert.equal(vetChange({ ...base, kind: "roleUpdate", roleId: "r1", endAction: "set", end: "June" }, ctx), null);
    assert.equal(vetChange({ ...base, kind: "roleUpdate", roleId: "r1", endAction: "set", end: "2018" }, ctx), null, "an end before the start");
  });
  it("only touches things that exist, and only allowed steps", () => {
    assert.equal(vetChange({ ...base, kind: "roleRemove", roleId: "nope" }, ctx), null);
    assert.equal(vetChange({ ...base, kind: "jobStatus", jobId: "j1", status: "submitted" }, ctx), null);
    assert.ok(vetChange({ ...base, kind: "jobStatus", jobId: "j1", status: "passed" }, ctx));
    assert.equal(vetChange({ ...base, kind: "answerSet", key: "disclose", text: "yes" }, ctx), null, "never the privacy answer");
    assert.equal(vetChange({ ...base, kind: "roleUpdate", roleId: "r1" }, ctx), null, "a change that changes nothing");
    assert.equal(vetChange({ ...base, kind: "bogus" }, ctx), null);
  });
  it("records that he applied, calling it unconfirmed unless they said a confirmation came", () => {
    assert.equal(vetChange({ ...base, kind: "jobApplied", jobId: "j1" }, ctx)?.how, "unsure");
    assert.equal(vetChange({ ...base, kind: "jobApplied", jobId: "j1", how: "email", date: "2026-10-30" }, ctx)?.how, "email");
    assert.equal(vetChange({ ...base, kind: "jobApplied", jobId: "j1", date: "this morning" }, ctx), null);
    assert.equal(vetChange({ ...base, kind: "jobApplied", jobId: "nope" }, { ...ctx }), null);
    assert.equal(vetChange({ ...base, kind: "jobApplied", jobId: "j2" }, { ...ctx, jobs: [{ id: "j2", status: "submitted" }] }), null, "already recorded");
  });
});

describe("re-reading stored listings", () => {
  it("replaces old readings but keeps what a person verified", () => {
    const old = { hours: { state: "yes" as const, value: "40", source: "listing" as const }, travelOk: { state: "yes" as const, source: "verified" as const }, open: { state: "yes" as const, source: "listing" as const } };
    const r = rescanFacts(old, "Fully remote. A full-time role.", "West Virginia");
    assert.equal(r.facts.hours?.state, "unknown");
    assert.equal(r.facts.travelOk?.source, "verified");
    assert.equal(r.facts.open?.state, "yes");
  });
});

describe("more places to look", () => {
  const src = (kind: SourceKind, token = "x") => ({ kind, token, name: kind, enabled: true });
  it("starts with many job sites switched on, not one or two", () => {
    const on = DEFAULT_SOURCES.filter((x) => x.enabled);
    assert.ok(new Set(on.map((x) => x.kind)).size >= 7, "at least seven different sites");
    for (const x of DEFAULT_SOURCES) assert.match(sourceUrl(x), /^https:\/\//);
    for (const x of defaultSources()) assert.equal("since" in x, false, "the stored list has no version field");
  });
  it("adds new defaults to an existing search once, without bringing back removed ones", () => {
    const old = [{ kind: "himalayas" as const, token: "operations", name: "H", enabled: true }];
    const merged = mergeNewDefaults(old, 1);
    assert.ok(merged.some((x) => x.kind === "remoteok"));
    assert.ok(!merged.some((x) => x.kind === "remotive" && x.token === "customer-support"), "version 1 defaults he removed stay removed");
    assert.equal(mergeNewDefaults(merged, 2).length, merged.length);
  });
  it("drops We Work Remotely from every search and never offers it again (applying there costs a subscription)", () => {
    assert.deepEqual(RETIRED_KINDS, ["weworkremotely"]);
    assert.ok(!DEFAULT_SOURCES.some((x) => x.kind === "weworkremotely"), "not in the defaults");
    const old = [{ kind: "weworkremotely" as const, token: "remote-jobs", name: "WWR", enabled: true }, { kind: "himalayas" as const, token: "operations", name: "H", enabled: true }];
    const merged = mergeNewDefaults(old, 7);
    assert.ok(!merged.some((x) => x.kind === "weworkremotely"), "removed from a saved search");
    assert.ok(merged.some((x) => x.kind === "himalayas"), "the rest stay");
  });
  it("opens a remote search on Indeed and ZipRecruiter, and points a paid-site find at the company", () => {
    const r = researchLinks("remote claims processor");
    assert.deepEqual(r.map((x) => x.name), ["Indeed", "ZipRecruiter"]);
    assert.match(r[0].url, /^https:\/\/www\.indeed\.com\/jobs\?q=remote%20claims%20processor/);
    assert.match(r[1].url, /^https:\/\/www\.ziprecruiter\.com\/jobs-search\?search=remote%20claims%20processor/);
    assert.deepEqual(researchLinks("  "), []);
    const f = findAtEmployer("Acme Inc", "Support Specialist");
    assert.equal(f.length, 3);
    assert.match(f[0].name, /Acme Inc careers page/);
    assert.match(f[0].url, /duckduckgo\.com/);
    assert.match(f[1].url, /indeed\.com.*Acme%20Inc%20Support%20Specialist/);
    assert.deepEqual(findAtEmployer("", "x"), []);
  });
  it("turns his extra title words into searches, skipping ones already on the list", () => {
    const srcs = keywordSources(["Receptionist", " patient access ", ""], [{ kind: "adzuna", token: "receptionist", name: "x", enabled: true }]);
    assert.ok(!srcs.some((x) => x.kind === "adzuna" && x.token === "receptionist"), "already searched");
    assert.ok(srcs.some((x) => x.kind === "jooble" && x.token === "receptionist"));
    assert.ok(srcs.some((x) => x.kind === "himalayas" && x.token === "patient access"));
    assert.ok(srcs.some((x) => x.kind === "remotive" && x.token === "search:patient access"));
    assert.equal(srcs.filter((x) => x.token.includes("patient access") || x.token.includes("receptionist")).length, 7);
    assert.deepEqual(keywordSources([], []), []);
  });
  it("finds the employer's board from a careers page or job link", () => {
    assert.deepEqual(boardFromUrl("https://boards.greenhouse.io/acme/jobs/123"), { kind: "greenhouse", token: "acme" });
    assert.deepEqual(boardFromUrl("https://job-boards.greenhouse.io/embed/job_board?for=acme"), { kind: "greenhouse", token: "acme" });
    assert.deepEqual(boardFromUrl("jobs.lever.co/acme/abc-123/apply"), { kind: "lever", token: "acme" });
    assert.deepEqual(boardFromUrl("https://jobs.ashbyhq.com/acme"), { kind: "ashby", token: "acme" });
    assert.deepEqual(boardFromUrl("https://apply.workable.com/acme/j/ABC123/"), { kind: "workable", token: "acme" });
    assert.deepEqual(boardFromUrl("https://jobs.smartrecruiters.com/AcmeInc/7444"), { kind: "smartrecruiters", token: "AcmeInc" });
    assert.deepEqual(boardFromUrl("https://acme.recruitee.com/o/support-specialist"), { kind: "recruitee", token: "acme" });
    assert.equal(boardFromUrl("https://www.indeed.com/viewjob?jk=1"), null);
    assert.equal(boardFromUrl("not a link at all"), null);
  });
  it("takes from each site in turn, so one can't crowd out the rest", () => {
    assert.deepEqual(takeInTurns([[1, 2, 3, 4], [10], [20, 21]], 5), [1, 10, 20, 2, 21]);
    assert.deepEqual(takeInTurns([[1], []], 10), [1]);
  });
  it("reads Remote OK, skipping its notice", () => {
    const p = parseSource(src("remoteok"), [{ legal: "notice" }, { id: "9", position: "Support Specialist", company: "B", url: "https://remoteok.com/remote-jobs/9", description: "<p>Remote</p>", tags: ["support"], location: "USA", salary_min: 50000, date: "2026-10-28T00:00:00Z" }]);
    assert.equal(p.length, 1);
    assert.equal(p[0].title, "Support Specialist");
    assert.match(p[0].payLine!, /50000/);
  });
  it("still reads a We Work Remotely feed item for the finds from before it was retired", () => {
    const xml = `<rss><channel><item><title><![CDATA[Acme: Customer Support Specialist]]></title><link>https://weworkremotely.com/remote-jobs/acme-support</link><pubDate>Tue, 28 Oct 2026 10:00:00 +0000</pubDate><region>USA Only</region><description><![CDATA[<p>Email support, 30 hours per week.</p>]]></description></item></channel></rss>`;
    assert.equal(feedItems(xml).length, 1);
    const p = parseSource(src("weworkremotely"), xml);
    assert.equal(p[0].employer, "Acme");
    assert.equal(p[0].title, "Customer Support Specialist");
    assert.equal(p[0].location, "USA Only");
    assert.match(p[0].description, /30 hours per week/);
  });
  it("reads Jobicy, Working Nomads, The Muse, Workable, SmartRecruiters, and Recruitee", () => {
    assert.equal(parseSource(src("jobicy"), { jobs: [{ id: 1, url: "https://jobicy.com/jobs/1", jobTitle: "Data Entry Clerk", companyName: "C", jobGeo: "USA", jobDescription: "<p>Hi</p>", pubDate: "2026-10-27 10:00:00", annualSalaryMin: 52000 }] })[0].payLine, "Salary range: $52000 USD per year");
    assert.equal(parseSource(src("workingnomads"), [{ url: "https://www.workingnomads.com/jobs/x", title: "Claims Processor", company_name: "D", description: "<p>Remote</p>", location: "USA", pub_date: "2026-10-27T00:00:00" }])[0].employer, "D");
    assert.equal(parseSource(src("themuse"), { results: [{ id: 7, name: "Customer Care Associate", contents: "<p>Flexible</p>", company: { name: "E" }, refs: { landing_page: "https://www.themuse.com/jobs/e/7" }, locations: [{ name: "Flexible / Remote" }], publication_date: "2026-10-26T00:00:00Z" }] })[0].location, "Flexible / Remote");
    assert.equal(parseSource(src("workable", "f"), { name: "F Co", jobs: [{ title: "Support Specialist", shortcode: "AB1", url: "https://apply.workable.com/f/j/AB1/", application_url: "https://apply.workable.com/f/j/AB1/apply", telecommuting: true, description: "<p>Remote</p>" }] })[0].employer, "F Co");
    assert.equal(parseSource(src("smartrecruiters", "G"), { content: [{ id: "55", name: "Order Specialist", company: { name: "G" }, location: { city: "Austin", country: "us", remote: true } }] })[0].url, "https://jobs.smartrecruiters.com/G/55");
    assert.equal(parseSource(src("recruitee", "h"), { offers: [{ id: 3, title: "Records Coordinator", careers_url: "https://h.recruitee.com/o/records", description: "<p>Remote</p>", remote: true, salary: { min: 25, max: 28, currency: "USD", period: "hour" } }] })[0].payLine, "Pay range: $25 to $28 USD per hour");
  });
});

describe("staffing agencies", () => {
  it("has the agencies that fit, each with a working search link", () => {
    assert.equal(AGENCIES.length, 14);
    assert.equal(new Set(AGENCIES.map((a) => a.key)).size, AGENCIES.length);
    for (const a of AGENCIES) {
      const link = searchLink(a, a.group === "healthcare");
      assert.match(link, /^https:\/\/www\.google\.com\/search\?q=/);
      if (a.site) assert.ok(decodeURIComponent(link).includes(`site:${a.site}`), a.name);
    }
  });
  it("the recruiter note states the requirements and nothing private", () => {
    const n = recruiterNote({ name: "Sam Rivers", minHourly: 25, maxHours: 35, homeState: "West Virginia" });
    assert.match(n, /\$25 an hour/);
    assert.match(n, /35 hours a week or fewer/);
    assert.match(n, /West Virginia/);
    assert.match(n, /No sales, cold calling/);
    assert.doesNotMatch(n, /ADHD|autis|neurodiver|disab/i);
  });
  it("counts days to a follow up", () => {
    const now = Date.UTC(2026, 9, 30, 12);
    assert.equal(daysUntil(now + 3 * 86400000, now), 3);
    assert.ok(daysUntil(now - 2 * 86400000, now)! < 0);
    assert.equal(daysUntil(undefined, now), null);
  });
});

describe("application answers are never typed twice", () => {
  const doc = "Are you legally authorized to work in the United States?\nYes\n\nWhy do you want to work at Wesco?\nASK FIRST\n\nWhat is your desired hourly pay?\nASK FIRST";
  it("splits and joins answers without losing anything", () => {
    const pairs = parseAnswerPairs(doc);
    assert.equal(pairs.length, 3);
    assert.equal(pairs[0].answer, "Yes");
    assert.equal(joinAnswerPairs(pairs), doc);
    assert.ok(isOpenAnswer(pairs[1].answer));
  });
  it("matches the same question worded a little differently", () => {
    assert.equal(questionKey("Are you legally authorized to work in the United States?"), questionKey("Are you authorized to work in the US"));
  });
  it("keeps every answer already given for this job when drafting again", () => {
    const fresh = parseAnswerPairs(doc);
    const r = fillFromSaved(fresh, [{ question: "Why do you want to work at Wesco?", answer: "I like how Wesco supports its customers." }, { question: "What is your desired hourly pay?", answer: "$28 an hour" }], [], "Wesco");
    assert.equal(r.pairs[1].answer, "I like how Wesco supports its customers.");
    assert.equal(r.pairs[2].answer, "$28 an hour");
  });
  it("carries general answers to other jobs, but never one about a particular employer", () => {
    const other = [{ question: "Why do you want to work at Wesco?", answer: "Wesco reasons" }, { question: "What is your desired hourly pay?", answer: "$28 an hour" }, { question: "Why are you interested in this role?", answer: "That role" }];
    const next = parseAnswerPairs("Why do you want to work at Acme?\nASK FIRST\n\nDesired hourly pay\nASK FIRST\n\nWhy are you interested in this role?\nASK FIRST");
    const r = fillFromSaved(next, [], other, "Acme");
    assert.equal(r.pairs[0].answer, "ASK FIRST");
    assert.equal(r.pairs[1].answer, "$28 an hour");
    assert.equal(r.pairs[2].answer, "ASK FIRST");
    assert.ok(jobSpecific("Why do you want to work at Wesco?"));
    assert.ok(!jobSpecific("Are you available to start in two weeks?"));
  });
});

describe("every place has a page title and home screen icon", () => {
  it("each place in the registry is in the server-safe name and brand lists", () => {
    const registry = readFileSync(new URL("../core/modules/registry.ts", import.meta.url), "utf8");
    const names = readFileSync(new URL("../core/modules/names.ts", import.meta.url), "utf8");
    const brand = readFileSync(new URL("../core/modules/brand.ts", import.meta.url), "utf8");
    const list = /MODULES: ModuleManifest\[\] = \[([^\]]*)\]/.exec(registry)![1].split(",").map((x) => x.trim()).filter(Boolean);
    const idOf: Record<string, string> = { everyBox: "every-box", renewedMind: "renewed-mind", theWell: "the-well", keptWord: "kept-word", loveAndRelease: "love-and-release" };
    for (const v of list) {
      const id = idOf[v] ?? v;
      const key = id.includes("-") ? `"${id}"` : id;
      assert.ok(names.includes(`${key}:`), `${id} has no page title, so its tab reads "Not found"`);
      assert.ok(brand.includes(`${key}:`), `${id} has no home screen icon`);
    }
  });
});

describe("search accuracy (2026-11-02 review)", () => {
  it("a remote job limited to another country is left out; a US one isn't", () => {
    assert.equal(usFriendly("Remote, India"), false);
    assert.equal(usFriendly("Remote (Canada only)"), false);
    assert.equal(usFriendly("Remote - Philippines"), false);
    assert.ok(usFriendly("Remote, US or Canada"));
    assert.ok(usFriendly("Remote"));
    assert.ok(usFriendly("Anywhere in the United States"));
  });
  it("other lines of work are left out even when a broad word matches", () => {
    for (const t of ["Stock Administrator", "People Operations Coordinator", "Systems Administrator", "Clinical Data Coordinator", "Senior Software Engineer, Support Tools", "Director of Customer Support"]) assert.equal(titleFits(t), false, t);
    for (const t of ["Health Claims Specialist", "Administrative Coordinator", "Billing Specialist", "Records Administrator"]) assert.ok(titleFits(t), t);
    assert.ok(titleFits("Senior Specialist, Customer Care", [], true), "senior titles come in when allowed");
    assert.ok(titleFits("People Operations Coordinator", ["people operations"]), "his own extra words win");
  });
  it("pay is read from pay, not from funding, bonuses, or stipends", () => {
    assert.equal(parsePay("We raised $5 to $10 million last year. Pay: $26 to $30 per hour.")?.min, 26);
    assert.equal(parsePay("$500 per month stipend for your home office. Base pay $28 per hour.")?.min, 28);
    assert.equal(parsePay("A $2,000 signing bonus."), null);
  });
  it("jobs from remote-only boards count as remote, unless the listing says hybrid", () => {
    const r = rescanFacts({}, "Order Specialist. Process orders by email.", "West Virginia", "Remotive");
    assert.equal(r.facts.remote?.state, "yes");
    const h = rescanFacts({}, "Order Specialist. Hybrid, 2 days in office.", "West Virginia", "Remotive");
    assert.equal(h.facts.remote?.state, "no");
  });
  it("reads any job feed, splitting the company from the title", () => {
    const xml = `<rss><channel><item><title>Claims Specialist at Acme Health</title><link>https://example.com/j/1</link><pubDate>Mon, 02 Nov 2026 10:00:00 +0000</pubDate><description>Remote, $27 per hour</description></item></channel></rss>`;
    const p = parseSource({ kind: "rss", token: "https://example.com/rss.xml", name: "Example", enabled: true }, xml);
    assert.equal(p[0].title, "Claims Specialist");
    assert.equal(p[0].employer, "Acme Health");
    assert.equal(sourceUrl({ kind: "remotive", token: "search:claims", name: "x", enabled: true }), "https://remotive.com/api/remote-jobs?search=claims&limit=100");
  });
});

describe("USAJOBS", () => {
  it("reads remote federal jobs with their pay, schedule, and deadline", () => {
    const data = { SearchResult: { SearchResultItems: [{ MatchedObjectDescriptor: { PositionID: "VA-1", PositionTitle: "Contact Representative", PositionURI: "https://www.usajobs.gov/job/1", ApplyURI: ["https://www.usajobs.gov/job/1/apply"], PositionLocationDisplay: "Anywhere in the U.S. (remote job)", OrganizationName: "Veterans Benefits Administration", DepartmentName: "Department of Veterans Affairs", PositionRemuneration: [{ MinimumRange: "52000", MaximumRange: "68000", RateIntervalCode: "PA" }], PublicationStartDate: "2026-11-01T00:00:00", ApplicationCloseDate: "2026-11-15T23:59:59", PositionSchedule: [{ Name: "Full-Time" }], UserArea: { Details: { JobSummary: "Answer questions about benefits by phone.", MajorDuties: ["Respond to inquiries"] } } } }] } };
    const p = parseSource({ kind: "usajobs", token: "claims", name: "USAJOBS", enabled: true }, data);
    assert.equal(p.length, 1);
    assert.equal(p[0].title, "Contact Representative");
    assert.equal(p[0].deadline, "2026-11-15");
    assert.equal(parsePay(p[0].payLine!)?.unit, "year");
    assert.ok(titleFits("Contact Representative"));
    assert.match(sourceUrl({ kind: "usajobs", token: "claims", name: "x", enabled: true }), /RemoteIndicator=True/);
  });
});

describe("Adzuna", () => {
  it("counts only pay the employer stated, not Adzuna's estimate", () => {
    const data = { results: [
      { id: "1", title: "Remote <strong>Claims</strong> Specialist", company: { display_name: "A" }, location: { display_name: "US" }, redirect_url: "https://www.adzuna.com/land/ad/1", description: "Remote claims work", created: "2026-11-01T00:00:00Z", salary_min: 50000, salary_max: 56000, salary_is_predicted: "0", contract_time: "full_time" },
      { id: "2", title: "Data Entry Clerk", company: { display_name: "B" }, location: { display_name: "US" }, redirect_url: "https://www.adzuna.com/land/ad/2", description: "Remote", created: "2026-11-01T00:00:00Z", salary_min: 41000, salary_is_predicted: "1" },
    ] };
    const p = parseSource({ kind: "adzuna", token: "claims", name: "Adzuna", enabled: true }, data);
    assert.equal(p[0].title, "Remote Claims Specialist");
    assert.ok(p[0].payLine);
    assert.equal(p[1].payLine, undefined, "an estimate isn't stated pay");
    assert.match(sourceUrl({ kind: "adzuna", token: "claims", name: "x", enabled: true }), /what=remote%20claims/);
  });
});

describe("seniority (2026-11-04)", () => {
  it("leaves out management always, and senior titles unless allowed", () => {
    for (const t of ["Customer Support Manager", "Claims Supervisor", "Team Lead, Customer Care", "Director of Operations", "Head of Support", "Principal Support Specialist", "Customer Experience Consultant"]) {
      assert.equal(titleFits(t), false, t);
      assert.equal(titleFits(t, [], true), false, `${t} even with senior allowed`);
    }
    for (const t of ["Senior Customer Support Specialist", "Sr. Claims Specialist", "Lead Billing Specialist", "Claims Specialist III"]) {
      assert.equal(titleFits(t), false, t);
      assert.ok(titleFits(t, [], true), `${t} when senior is allowed`);
    }
    for (const t of ["Customer Support Specialist", "Claims Specialist II", "Order Processing Associate"]) assert.ok(titleFits(t), t);
  });
  it("catches management described in the listing", () => {
    assert.ok(MANAGES_PEOPLE.test("You will have 6 direct reports."));
    assert.ok(MANAGES_PEOPLE.test("5+ years of supervisory experience required."));
    assert.ok(MANAGES_PEOPLE.test("Lead a team of 12 agents."));
    assert.equal(MANAGES_PEOPLE.test("Work independently and report to the support manager."), false);
  });
});

describe("Workday, BambooHR, and Breezy boards", () => {
  it("finds the board from a careers link", () => {
    assert.deepEqual(boardFromUrl("https://wesco.wd5.myworkdayjobs.com/en-US/WESCO/job/Remote/Senior-Specialist_R123"), { kind: "workday", token: "wesco.wd5.myworkdayjobs.com|wesco|WESCO" });
    assert.deepEqual(boardFromUrl("https://acme.bamboohr.com/careers/42"), { kind: "bamboohr", token: "acme" });
    assert.deepEqual(boardFromUrl("https://acme.breezy.hr/p/abc-support"), { kind: "breezy", token: "acme" });
  });
  it("reads each board's list", () => {
    const wd = parseSource({ kind: "workday", token: "acme.wd1.myworkdayjobs.com|acme|Careers", name: "Acme", enabled: true }, { jobPostings: [{ title: "Order Specialist", externalPath: "/job/Remote/Order-Specialist_R1", locationsText: "Remote, USA", postedOn: "Posted 3 Days Ago" }] });
    assert.equal(wd[0].url, "https://acme.wd1.myworkdayjobs.com/Careers/job/Remote/Order-Specialist_R1");
    assert.ok(wd[0].postedAt! < Date.now() - 2 * 86400000);
    assert.equal(parseSource({ kind: "bamboohr", token: "acme", name: "Acme", enabled: true }, { result: [{ id: "42", jobOpeningName: "Claims Coordinator", isRemote: true, location: { city: "Austin", state: "Texas" } }] })[0].url, "https://acme.bamboohr.com/careers/42");
    assert.equal(parseSource({ kind: "breezy", token: "acme", name: "Acme", enabled: true }, [{ id: "1", name: "Support Specialist", url: "https://acme.breezy.hr/p/1", location: { name: "Remote", is_remote: true }, salary: "$26 to $29 per hour" }])[0].title, "Support Specialist");
    assert.equal(workdayPosted("Posted Today", 1000), 1000);
  });
});

describe("degree requirements (2026-11-12)", () => {
  it("catches a bachelor's degree or higher made a must", () => {
    for (const t of ["Requirements:\n• Bachelor's degree in business or related field\n• 2 years customer service", "Bachelor's degree required.", "Must have a BA/BS.", "Minimum qualifications\nBachelor's degree\n3+ years experience", "Master's degree required.", "What you'll need\nA four-year college degree\nGreat writing"]) assert.ok(requiresDegree(t), t);
  });
  it("lets through a degree that's preferred or replaceable, and an associate's", () => {
    for (const t of ["Bachelor's degree preferred.", "Bachelor's degree or equivalent experience.", "Requirements:\n• Bachelor's degree or 4 years of relevant experience", "Preferred qualifications:\n• Bachelor's degree", "Associate's degree required.", "High school diploma or GED required. Bachelor's degree a plus.", "Education may be substituted for experience: a bachelor's degree."]) assert.equal(requiresDegree(t), null, t);
  });
  it("a required degree fails the job, unless Settings lets degree jobs in", () => {
    const f: Facts = { ...verifiedGood, ...scanListing("Requirements:\n• Bachelor's degree required").facts };
    assert.equal(rank(f).verdict, "rejected");
    assert.notEqual(rank(f, { req: { minHourly: 25, maxHours: 35, homeState: "West Virginia", allowDegree: true } }).verdict, "rejected");
  });
});

describe("level and experience (2026-11-13)", () => {
  const profile = "Customer Service Representative at Mountain Supply, 2014 to 2024. Channels: Phone, Email, Tickets. Answered billing questions, processed returns and refunds, handled complaints. Tools: Zendesk, Excel, Shopify. Sales Associate at Acme 2025.";
  it("leaves out years of experience in something he hasn't done", () => {
    for (const t of ["Requirements: 3+ years of experience in healthcare revenue cycle management.", "3 years of Salesforce Marketing Cloud experience required.", "4 years of experience as an insurance adjuster."]) assert.ok(missingExperience(t, profile), t);
  });
  it("keeps general asks, things he has done, one year asks, preferred ones, and an empty profile", () => {
    for (const t of ["2+ years of customer service experience.", "3+ years of experience with Zendesk or a similar ticketing system.", "5+ years of relevant professional experience.", "1 year of experience in medical billing.", "2 years of experience in billing or collections.", "Must be at least 18 years of age.", "3+ years of experience in a call center environment.", "Experience with Epic EHR (2+ years) preferred."]) assert.equal(missingExperience(t, profile), null, t);
    assert.equal(missingExperience("3+ years of experience in healthcare revenue cycle.", ""), null, "no profile yet, no judgement");
  });
  it("sees senior levels the site or the listing gives", () => {
    for (const t of ["Level: Senior", "Seniority level: Mid-Senior level", "Grade: GS-12", "This is a senior-level role."]) assert.ok(seniorInText(t), t);
    for (const t of ["Grade: GS-07", "Level: Mid-level", "Work with senior leaders"]) assert.equal(seniorInText(t), null, t);
  });
  it("reads Jooble and the levels Himalayas, Jobicy, and USAJOBS give", () => {
    const jb = parseSource({ kind: "jooble", token: "claims", name: "Jooble", enabled: true }, { totalCount: 1, jobs: [{ id: 7, title: "Claims Processor", company: "Acme", location: "Remote", snippet: "<b>Remote</b> claims", salary: "$25 - $28 per hour", link: "https://jooble.org/desc/7", updated: "2026-11-10T00:00:00", type: "Full-time", source: "acme.com" }] });
    assert.equal(jb[0].payLine, "Pay: $25 - $28 per hour");
    assert.equal(parseSource({ kind: "himalayas", token: "x", name: "H", enabled: true }, { jobs: [{ title: "Support Specialist", companyName: "C", applicationLink: "https://c.example/a", seniority: ["Senior"] }] })[0].seniority, "Senior");
    assert.equal(parseSource({ kind: "jobicy", token: "x", name: "J", enabled: true }, { jobs: [{ id: 1, url: "https://jobicy.com/jobs/1", jobTitle: "Billing Specialist", companyName: "D", jobLevel: "Midweight" }] })[0].seniority, "Midweight");
  });
});

describe("reads stay under Convex's limit (2026-12-29: too many jobs closed John's home page)", () => {
  it("counts a listing by its real size, erring high", () => {
    for (const description of ["Plain words. ".repeat(500), "Café, $22–$28 • “W-2” 🌿 ".repeat(500)]) {
      assert.ok(jobSize({ description }) >= new TextEncoder().encode(description).length);
    }
  });
  it("leaves room for the job that crosses the budget", () => {
    const biggest = jobSize({ description: "€".repeat(75000) });
    assert.ok(READ_BUDGET + biggest < 16 * 1024 * 1024);
  });
  it("never reads every job at once in what the screens and searches call", () => {
    const src = readFileSync(new URL("../convex/lookout/data.ts", import.meta.url), "utf8");
    for (const name of ["jobsPage", "openEvents", "today", "job", "toRecheck", "strongNew", "toReadFromEmployer", "shelveFinds", "blockEmployer", "setInsurance"]) {
      const start = src.indexOf(`export const ${name} = `);
      assert.ok(start > 0, name);
      const body = src.slice(start, src.indexOf("\n});", start));
      assert.doesNotMatch(body, /query\("loJobs"\)[^\n]*\.collect\(\)/, name);
    }
  });
  it("gives every home page widget its own safety net", () => {
    const home = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
    assert.equal(home.match(/<Widget \/>/g)?.length, home.match(/<SafePiece[^>]*>\s*<Widget \/>/g)?.length);
  });
});
