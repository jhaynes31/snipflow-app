/**
 * The Lookout's pure engine: the facts a job is judged on, the hard filters
 * that reject a job outright, the weighted ranking for jobs that pass, and
 * the listing scanner that reads a posting for warning signs. No database,
 * no network, so every rule here is unit-tested (tests/lookout.test.ts).
 *
 * Three rules hold everywhere:
 * 1. A failed mandatory requirement always rejects. No score overrides it.
 * 2. An unknown mandatory fact never passes. It sends the job to "check this".
 * 3. A fact is labeled with where it came from. Only a person marks "verified".
 */

// ---------- Facts ----------

/** Where a fact came from. Only "verified" is a person's confirmation. */
export type FactSource = "none" | "listing" | "ai" | "verified";
export type YesNo = "yes" | "no" | "unknown";

export interface Fact {
  state: YesNo;
  /** A number or short value when the fact has one (pay, hours, schedule kind). */
  value?: string;
  source: FactSource;
  /** The words in the listing, or what the person was told and by whom. */
  note?: string;
}

export const FACT_KEYS = [
  "remote",
  "wvEligible",
  "travelOk",
  "international",
  "noOffice",
  "payGuaranteed",
  "payMin",
  "payMax",
  "payUnit",
  "commissionOnly",
  "hours",
  "reducedHoursOk",
  "employment",
  "benefits",
  "coldCalling",
  "salesQuota",
  "phoneHeavy",
  "meetingsFrequent",
  "realtimeConstant",
  "interaction",
  "schedule",
  "weekendsOrOnCall",
  "legitimate",
  "open",
  "degreeRequired",
] as const;
export type FactKey = (typeof FACT_KEYS)[number];
export type Facts = Partial<Record<FactKey, Fact>>;

export const FACT_LABEL: Record<FactKey, string> = {
  remote: "Fully remote",
  wvEligible: "Hires people who live in West Virginia",
  travelOk: "Can work from other US states while traveling",
  international: "Can work from outside the US (a bonus)",
  noOffice: "No office days, no relocation",
  payGuaranteed: "Pay is a guaranteed base wage",
  payMin: "Guaranteed pay, low end",
  payMax: "Guaranteed pay, high end",
  payUnit: "Pay is quoted per",
  commissionOnly: "Commission only",
  hours: "Hours per week",
  reducedHoursOk: "Employer confirmed 35 hours or fewer is fine",
  employment: "Employee (W2) or contractor (1099)",
  benefits: "Benefits",
  coldCalling: "Cold calling",
  salesQuota: "Sales quotas, upselling, or lead targets",
  phoneHeavy: "Substantial phone work",
  meetingsFrequent: "Frequent scheduled video meetings",
  realtimeConstant: "Constant real time customer contact",
  interaction: "How much direct customer contact",
  schedule: "Schedule",
  weekendsOrOnCall: "Weekends, on call, or mandatory overtime",
  legitimate: "Employer checked out as real",
  open: "Vacancy still open",
  degreeRequired: "Requires a bachelor's degree or higher",
};

/** The facts a job cannot be approved without. An unknown here means "check this". */
export const CRITICAL: FactKey[] = ["remote", "wvEligible", "travelOk", "noOffice", "payGuaranteed", "payMin", "commissionOnly", "hours", "coldCalling", "salesQuota", "phoneHeavy", "meetingsFrequent", "realtimeConstant", "legitimate"];

export const SCHEDULE_KINDS = ["async", "early", "predictable", "shifts", "unknown"] as const;
export type ScheduleKind = (typeof SCHEDULE_KINDS)[number];
export const SCHEDULE_LABEL: Record<ScheduleKind, string> = {
  async: "Flexible and asynchronous: he picks when, deadlines are met",
  early: "Predictable early day, around 6:00 AM to 2:30 PM",
  predictable: "Another predictable schedule",
  shifts: "Assigned or rotating shifts",
  unknown: "Not stated",
};

export const INTERACTION_KINDS = ["none", "written", "some", "constant", "unknown"] as const;
export type InteractionKind = (typeof INTERACTION_KINDS)[number];
export const INTERACTION_LABEL: Record<InteractionKind, string> = {
  none: "Back office: little or no customer contact",
  written: "Email and tickets, few calls or meetings",
  some: "Some calls, chat, or meetings",
  constant: "Constant live calls or chat",
  unknown: "Not stated",
};

export function fact(facts: Facts, key: FactKey): Fact {
  return facts[key] ?? { state: "unknown", source: "none" };
}

/**
 * Merge new facts into old ones. A verified fact is never overwritten by a
 * guess, and a guess never replaces a better-sourced one of the same kind.
 */
const RANK: Record<FactSource, number> = { none: 0, ai: 1, listing: 2, verified: 3 };
export function mergeFacts(old: Facts, incoming: Facts): Facts {
  const out: Facts = { ...old };
  for (const key of FACT_KEYS) {
    const next = incoming[key];
    if (!next) continue;
    const prev = out[key];
    if (prev?.source === "verified" && next.source !== "verified") continue;
    if (prev && prev.state !== "unknown" && (next.state === "unknown" || RANK[next.source] < RANK[prev.source])) continue;
    out[key] = next;
  }
  return out;
}

// ---------- Requirements (the person's own, editable) ----------

export interface Requirements {
  /** Lowest guaranteed base pay, dollars per hour. */
  minHourly: number;
  /** Let in jobs that require a bachelor's degree or higher. Off unless set. */
  allowDegree?: boolean;
  /** Most hours a week, including any required overtime. */
  maxHours: number;
  homeState: string;
}

export const DEFAULT_REQUIREMENTS: Requirements = { minHourly: 25, maxHours: 35, homeState: "West Virginia" };

export interface Weights {
  schedule: number;
  interaction: number;
  location: number;
  pay: number;
  independent: number;
  skills: number;
}

/** The plan's starting weights, as percentages. Settings can change them. */
export const DEFAULT_WEIGHTS: Weights = { schedule: 20, interaction: 20, location: 20, pay: 15, independent: 15, skills: 10 };

export const WEIGHT_LABEL: Record<keyof Weights, string> = {
  schedule: "Schedule flexibility",
  interaction: "Little direct customer contact",
  location: "Works from anywhere in the US",
  pay: "Guaranteed pay and benefits",
  independent: "Independent, written, low-interruption work",
  skills: "Fits his skills and experience",
};

// ---------- Pay ----------

const WEEKS = 52;

/**
 * Guaranteed dollars per hour. Annual salary is divided by the stated weekly
 * hours; without stated hours it can't be known, because a salary that
 * clears the bar at 35 hours may not at 45.
 */
export function hourlyOf(facts: Facts): number | null {
  const min = Number(fact(facts, "payMin").value);
  if (!Number.isFinite(min) || min <= 0) return null;
  const unit = fact(facts, "payUnit").value ?? "hour";
  if (unit === "hour") return min;
  const hours = Number(fact(facts, "hours").value);
  if (!Number.isFinite(hours) || hours <= 0) return null;
  if (unit === "year") return min / (WEEKS * hours);
  if (unit === "month") return (min * 12) / (WEEKS * hours);
  if (unit === "week") return min / hours;
  return null;
}

/**
 * A contractor pays both halves of Social Security and Medicare (an extra
 * 7.65%) and gets no paid time off. This is the employee-equivalent rate,
 * an estimate for comparison only.
 */
export function contractorEquivalent(hourly: number): number {
  return Math.round(hourly * (1 - 0.0765) * 100) / 100;
}

export function money(n: number): string {
  return n >= 1000 ? `$${Math.round(n).toLocaleString("en-US")}` : `$${n.toFixed(2).replace(/\.00$/, "")}`;
}

// ---------- Hard filters ----------

export type CheckResult = "pass" | "fail" | "unknown";
export interface Check {
  key: string;
  label: string;
  result: CheckResult;
  why: string;
}

export type Verdict = "rejected" | "check" | "eligible";

function yes(f: Fact) {
  return f.state === "yes";
}
function no(f: Fact) {
  return f.state === "no";
}
function sourceNote(f: Fact): string {
  if (f.source === "verified") return " (verified)";
  if (f.source === "listing") return " (from the listing, not yet verified)";
  if (f.source === "ai") return " (read from the listing by the assistant, not yet verified)";
  return "";
}

/**
 * The mandatory requirements, in the plan's order. Each comes back pass,
 * fail, or unknown with a plain reason.
 */
export function hardChecks(facts: Facts, req: Requirements = DEFAULT_REQUIREMENTS): Check[] {
  const checks: Check[] = [];
  const add = (key: string, label: string, result: CheckResult, why: string) => checks.push({ key, label, result, why });

  const remote = fact(facts, "remote");
  const wv = fact(facts, "wvEligible");
  if (no(remote)) add("remoteWv", `Remote from ${req.homeState}`, "fail", `The job isn't fully remote${sourceNote(remote)}.`);
  else if (no(wv)) add("remoteWv", `Remote from ${req.homeState}`, "fail", `The employer doesn't hire in ${req.homeState}${sourceNote(wv)}.`);
  else if (yes(remote) && yes(wv)) add("remoteWv", `Remote from ${req.homeState}`, "pass", `Remote, and ${req.homeState} is allowed${sourceNote(wv)}.`);
  else add("remoteWv", `Remote from ${req.homeState}`, "unknown", `Not yet known whether someone living in ${req.homeState} can take it.`);

  const travel = fact(facts, "travelOk");
  if (no(travel)) add("travel", "Works while traveling in the US", "fail", `He would have to work from one place${sourceNote(travel)}.`);
  else if (yes(travel)) add("travel", "Works while traveling in the US", "pass", `Working from other states is allowed${sourceNote(travel)}.`);
  else add("travel", "Works while traveling in the US", "unknown", "Remote doesn't always mean he can work from another state. Ask about working while traveling.");

  const guaranteed = fact(facts, "payGuaranteed");
  const commission = fact(facts, "commissionOnly");
  const hourly = hourlyOf(facts);
  if (yes(commission) || no(guaranteed)) add("pay", `At least ${money(req.minHourly)} an hour guaranteed`, "fail", "There is no guaranteed base pay.");
  else if (hourly !== null && hourly < req.minHourly) add("pay", `At least ${money(req.minHourly)} an hour guaranteed`, "fail", `The guaranteed pay works out to ${money(hourly)} an hour${sourceNote(fact(facts, "payMin"))}.`);
  else if (hourly !== null && yes(guaranteed)) add("pay", `At least ${money(req.minHourly)} an hour guaranteed`, "pass", `Guaranteed pay works out to ${money(hourly)} an hour or more${sourceNote(fact(facts, "payMin"))}.`);
  else add("pay", `At least ${money(req.minHourly)} an hour guaranteed`, "unknown", hourly === null ? "The guaranteed base pay isn't stated in a way that can be checked." : "The pay is stated, but not yet whether it is guaranteed rather than earning potential.");

  const hoursFact = fact(facts, "hours");
  const hours = Number(hoursFact.value);
  const reduced = fact(facts, "reducedHoursOk");
  if (Number.isFinite(hours) && hours > req.maxHours && !yes(reduced)) add("hours", `${req.maxHours} hours a week or fewer`, "fail", `It asks for ${hours} hours a week${sourceNote(hoursFact)}.`);
  else if (Number.isFinite(hours) && hours > 0) add("hours", `${req.maxHours} hours a week or fewer`, "pass", hours > req.maxHours ? `Listed at ${hours}, but the employer confirmed a reduced schedule${sourceNote(reduced)}.` : `${hours} hours a week${sourceNote(hoursFact)}.`);
  else add("hours", `${req.maxHours} hours a week or fewer`, "unknown", hoursFact.note && hoursFact.state === "unknown" ? hoursFact.note : "Weekly hours aren't stated.");

  if (yes(commission)) add("commission", "Not commission only", "fail", `Commission only${sourceNote(commission)}.`);
  else if (no(commission) || yes(guaranteed)) add("commission", "Not commission only", "pass", "There is a base wage.");
  else add("commission", "Not commission only", "unknown", "Not yet known whether there is a base wage.");

  const cold = fact(facts, "coldCalling");
  add("coldCalling", "No cold calling", yes(cold) ? "fail" : no(cold) ? "pass" : "unknown", yes(cold) ? `It involves cold calling or outbound prospecting${sourceNote(cold)}.` : no(cold) ? "No cold calling." : "Not yet known whether it involves outbound calls.");

  const office = fact(facts, "noOffice");
  add("office", "No office days or relocation", no(office) ? "fail" : yes(office) ? "pass" : "unknown", no(office) ? `It needs office time or a move${sourceNote(office)}.` : yes(office) ? "No office or relocation." : "Not yet known whether there are office days or travel to a site.");

  const bad: string[] = [];
  const unknown: string[] = [];
  for (const k of ["salesQuota", "phoneHeavy", "meetingsFrequent", "realtimeConstant"] as const) {
    const f = fact(facts, k);
    if (yes(f)) bad.push(FACT_LABEL[k].toLowerCase());
    else if (f.state === "unknown") unknown.push(FACT_LABEL[k].toLowerCase());
  }
  const weekends = fact(facts, "weekendsOrOnCall");
  if (bad.length) add("interaction", "Acceptable contact and schedule", "fail", `It includes ${bad.join(", ")}.`);
  else if (unknown.length) add("interaction", "Acceptable contact and schedule", "unknown", `Still to find out: ${unknown.join(", ")}.`);
  else add("interaction", "Acceptable contact and schedule", "pass", yes(weekends) ? "Contact is acceptable; note it includes weekends, on call, or overtime." : "Customer contact and meetings look acceptable.");

  const legit = fact(facts, "legitimate");
  add("legitimate", "A real employer and a real vacancy", no(legit) ? "fail" : yes(legit) ? "pass" : "unknown", no(legit) ? "This looks like a scam or a misleading listing." : yes(legit) ? `The employer checked out${sourceNote(legit)}.` : "Not yet checked that the employer and the listing are real.");

  const open = fact(facts, "open");
  if (no(open)) add("open", "Still open", "fail", "The listing has closed.");

  // A required bachelor's degree or higher sets the job aside (Jen, 2026-11-12). Unknown is fine: most listings don't say.
  const degree = fact(facts, "degreeRequired");
  if (yes(degree) && !req.allowDegree) add("degree", "No bachelor's degree required", "fail", `It requires a bachelor's degree or higher${sourceNote(degree)}.`);

  return checks;
}

export function verdictOf(checks: Check[]): Verdict {
  if (checks.some((c) => c.result === "fail")) return "rejected";
  if (checks.some((c) => c.result === "unknown")) return "check";
  return "eligible";
}

// ---------- Ranking ----------

export interface Ranked {
  verdict: Verdict;
  checks: Check[];
  /** 0 to 100. Present only when the job isn't rejected; a score never rescues a failed requirement. */
  score: number | null;
  parts: { key: keyof Weights; label: string; value: number; weight: number }[];
  strengths: string[];
  gaps: string[];
  uncertain: string[];
}

function scheduleScore(facts: Facts): number {
  const kind = (fact(facts, "schedule").value ?? "unknown") as ScheduleKind;
  const base = { async: 1, early: 0.85, predictable: 0.6, shifts: 0.25, unknown: 0.4 }[kind] ?? 0.4;
  return Math.max(0, base - (yes(fact(facts, "weekendsOrOnCall")) ? 0.25 : 0));
}

function interactionScore(facts: Facts): number {
  const kind = (fact(facts, "interaction").value ?? "unknown") as InteractionKind;
  return { none: 1, written: 0.75, some: 0.35, constant: 0, unknown: 0.4 }[kind] ?? 0.4;
}

function locationScore(facts: Facts): number {
  const travel = fact(facts, "travelOk");
  let s = yes(travel) ? 0.8 : travel.state === "unknown" ? 0.35 : 0;
  if (yes(fact(facts, "international"))) s += 0.2;
  return Math.min(1, s);
}

function payScore(facts: Facts, req: Requirements): number {
  const h = hourlyOf(facts);
  if (h === null) return 0.3;
  const effective = fact(facts, "employment").value === "contractor" ? contractorEquivalent(h) : h;
  // At the minimum: 0.4. At the minimum plus $15: 1.
  let s = 0.4 + Math.max(0, Math.min(1, (effective - req.minHourly) / 15)) * 0.6;
  if (yes(fact(facts, "benefits"))) s = Math.min(1, s + 0.1);
  return Math.max(0, Math.min(1, s));
}

/**
 * Words that tend to mean independent, focused, written work. Evidence only:
 * the Lookout reports what it found and never labels an employer
 * "neurodivergent friendly" on its own.
 */
export const SUPPORT_SIGNALS: { label: string; re: RegExp }[] = [
  { label: "Asynchronous communication", re: /\basync(?:hronous)?\b/i },
  { label: "Written communication valued", re: /\bwritten communication\b|\bwrite (?:clearly|well)\b|\bdocumentation\b/i },
  { label: "Documented processes", re: /\b(?:documented|standard operating) (?:process|procedure)s?\b|\bSOPs?\b|\bplaybooks?\b|\bknowledge base\b/i },
  { label: "Few meetings", re: /\b(?:few|minimal|limited|light) meetings\b|\bmeeting[\s-]?light\b|\bno daily stand[\s-]?ups?\b/i },
  { label: "Autonomy over how work is done", re: /\bautonom(?:y|ous)\b|\bindependent(?:ly)?\b|\bself[\s-]?directed\b|\bmanage your own (?:time|schedule)\b/i },
  { label: "Measured by results", re: /\bresults[\s-]?(?:oriented|based|driven)? (?:culture|environment|work)\b|\boutcomes? over (?:hours|presence)\b|\bnot (?:about )?hours (?:online|logged)\b/i },
  { label: "Focus time protected", re: /\bdeep work\b|\bfocus(?:ed)? time\b|\bfew interruptions\b/i },
  { label: "Accommodations offered", re: /\breasonable accommodations?\b|\baccommodations? (?:are )?available\b|\bneurodivers/i },
  { label: "Clear priorities and deadlines", re: /\bclear (?:expectations|priorities|goals|deadlines)\b/i },
];

export function supportSignals(text: string): string[] {
  return SUPPORT_SIGNALS.filter((s) => s.re.test(text)).map((s) => s.label);
}

const STOP = new Set("a an and are as at be by for from has have in is it of on or our that the their this to we will with you your who what when where which work job role team".split(" "));
export function tokens(text: string): Set<string> {
  return new Set(text.toLowerCase().replace(/[^a-z0-9+#\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !STOP.has(w)));
}

/** Share of the job's skill words that appear somewhere in his verified profile. */
export function skillsScore(jobText: string, profileText: string, skillWords: string[]): number {
  if (!profileText.trim()) return 0.3;
  const mine = tokens(profileText);
  const wanted = skillWords.filter((w) => jobText.toLowerCase().includes(w.toLowerCase()));
  if (wanted.length === 0) return 0.5;
  const have = wanted.filter((w) => w.toLowerCase().split(/\s+/).every((p) => mine.has(p)));
  return Math.max(0.1, have.length / wanted.length);
}

/** Skill words the matcher looks for in a listing. Matched only against what he has confirmed. */
export const SKILL_WORDS = ["zendesk", "salesforce", "hubspot", "freshdesk", "servicenow", "jira", "intercom", "gorgias", "excel", "google sheets", "data entry", "order processing", "order management", "quality assurance", "documentation", "knowledge base", "ticketing", "email support", "claims", "billing", "invoicing", "records", "scheduling", "crm", "returns", "refunds", "escalations", "complaints", "process improvement", "onboarding", "content moderation", "verification", "shopify", "quickbooks", "typing"];

export function rank(facts: Facts, opts: { req?: Requirements; weights?: Weights; jobText?: string; profileText?: string } = {}): Ranked {
  const req = opts.req ?? DEFAULT_REQUIREMENTS;
  const weights = opts.weights ?? DEFAULT_WEIGHTS;
  const checks = hardChecks(facts, req);
  const verdict = verdictOf(checks);
  const jobText = opts.jobText ?? "";
  const signals = supportSignals(jobText);
  const parts = [
    { key: "schedule" as const, value: scheduleScore(facts) },
    { key: "interaction" as const, value: interactionScore(facts) },
    { key: "location" as const, value: locationScore(facts) },
    { key: "pay" as const, value: payScore(facts, req) },
    { key: "independent" as const, value: Math.min(1, signals.length / 4) },
    { key: "skills" as const, value: skillsScore(jobText, opts.profileText ?? "", SKILL_WORDS) },
  ].map((p) => ({ ...p, label: WEIGHT_LABEL[p.key], weight: Math.max(0, weights[p.key]) }));
  const total = parts.reduce((s, p) => s + p.weight, 0) || 1;
  const score = verdict === "rejected" ? null : Math.round((parts.reduce((s, p) => s + p.value * p.weight, 0) / total) * 100);

  const strengths: string[] = [];
  const gaps: string[] = [];
  const uncertain = checks.filter((c) => c.result === "unknown").map((c) => c.why);
  const sched = (fact(facts, "schedule").value ?? "unknown") as ScheduleKind;
  if (sched === "async") strengths.push("He chooses when to work.");
  if (sched === "early") strengths.push("A predictable early day.");
  if (sched === "shifts") gaps.push("Assigned or rotating shifts.");
  const inter = (fact(facts, "interaction").value ?? "unknown") as InteractionKind;
  if (inter === "none") strengths.push("Back office work with little customer contact.");
  if (inter === "written") strengths.push("Written support: email and tickets.");
  if (inter === "some") gaps.push("Some calls, chat, or meetings.");
  if (yes(fact(facts, "international"))) strengths.push("Can also work from outside the US.");
  const h = hourlyOf(facts);
  if (h !== null && h >= req.minHourly + 5) strengths.push(`Pays ${money(h)} an hour or more, guaranteed.`);
  if (fact(facts, "employment").value === "contractor") gaps.push(`Contractor (1099): no benefits or paid time off, and he pays the extra 7.65% in payroll taxes${h !== null ? `, so ${money(h)} is like ${money(contractorEquivalent(h))} as an employee` : ""}.`);
  if (yes(fact(facts, "weekendsOrOnCall"))) gaps.push("Includes weekends, on call, or overtime.");
  for (const s of signals) strengths.push(`Listing mentions: ${s.toLowerCase()}.`);
  const skills = parts.find((p) => p.key === "skills")!.value;
  if (skills < 0.5 && opts.profileText) gaps.push("Some tools or skills in the listing aren't in his confirmed profile yet.");
  return { verdict, checks, score, parts, strengths, gaps, uncertain };
}

// ---------- The listing scanner ----------

export interface Finding {
  key: FactKey | "scam" | "misleading";
  fact?: Fact;
  quote: string;
  /** A plain warning to show, for flags. */
  warning?: string;
}

const US_STATES = ["Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware", "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky", "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi", "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey", "New Mexico", "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania", "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont", "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming"];

function quoteAround(text: string, index: number, length: number): string {
  const start = Math.max(0, text.lastIndexOf(".", index) + 1, index - 90);
  const endDot = text.indexOf(".", index + length);
  const end = Math.min(text.length, endDot === -1 ? index + length + 90 : Math.min(endDot + 1, index + length + 90));
  return text.slice(start, end).replace(/\s+/g, " ").trim();
}

function first(text: string, re: RegExp): { index: number; length: number } | null {
  const m = re.exec(text);
  return m ? { index: m.index, length: m[0].length } : null;
}

const RULES: { key: FactKey; state: YesNo; value?: string; re: RegExp }[] = [
  { key: "coldCalling", state: "yes", re: /\bcold[\s-]?call|\boutbound (?:sales )?(?:calls|calling|dials)\b|\bprospecting\b|\bdials? per day\b|\bsmile and dial\b/i },
  { key: "salesQuota", state: "yes", re: /\bquotas?\b|\bupsell|\bcross[\s-]?sell|\bclose deals\b|\bclosing (?:deals|sales)\b|\blead generation\b|\bgenerate leads\b|\bbusiness development\b|\bbook of business\b|\b(?:revenue|sales|retention|conversion) targets?\b|\bon[\s-]target earnings\b|\bOTE\b|\bhit (?:your|monthly) numbers\b|\bsave (?:the )?(?:account|customer)s? from cancel/i },
  { key: "commissionOnly", state: "yes", re: /\bcommission[\s-]only\b|\b100% commission\b|\bstraight commission\b|\bunlimited earning potential\b|\bno base (?:pay|salary)\b/i },
  { key: "phoneHeavy", state: "yes", re: /\binbound calls?\b|\bphone support\b|\bcall cent(?:er|re)\b|\banswer(?:ing)? (?:incoming )?(?:phone )?calls\b|\b\d{2,3}\+? calls (?:per|a) (?:day|shift)\b|\bheadset\b|\bphone[\s-]based\b/i },
  { key: "meetingsFrequent", state: "yes", re: /\bdaily (?:stand[\s-]?ups?|video (?:calls|meetings)|huddles?)\b|\bcamera (?:must be |always )?on\b|\bclient[\s-]facing meetings\b|\bfrequent (?:video )?meetings\b|\bback[\s-]to[\s-]back meetings\b/i },
  { key: "realtimeConstant", state: "yes", re: /\blive chat\b.*\b(?:queue|concurrent)|\bconcurrent chats\b|\bhandle \d+ chats\b|\breal[\s-]time (?:customer )?(?:support|queue|contact)\b|\badherence to (?:schedule|queue)\b/i },
  { key: "remote", state: "no", re: /\bhybrid\b|\bon[\s-]?site\b|\bin[\s-]office\b|\bin the office \d|\bcommut/i },
  { key: "noOffice", state: "no", re: /\bhybrid\b|\bon[\s-]?site\b|\bin[\s-]office\b|\bmust relocate\b|\brelocation (?:is )?required\b|\bquarterly (?:in[\s-]person|onsite)\b|\boffice \d days\b/i },
  { key: "remote", state: "yes", re: /\b(?:fully|100%|completely) remote\b|\bremote[\s-]first\b|\bwork from (?:home|anywhere)\b/i },
  { key: "travelOk", state: "yes", re: /\b(?:work|live) (?:from )?anywhere in the (?:US|U\.S\.|United States)\b|\bwork from any (?:US )?state\b|\btravel(?:ing)? while working\b|\bwork while traveling\b|\bdigital nomad/i },
  { key: "travelOk", state: "no", re: /\bmust (?:work|reside|live) (?:from|in|at) (?:your|the|a|one) (?:home|primary residence|registered address|approved location)\b|\bwork only from (?:your|the) (?:home|registered) address\b|\bdedicated home office (?:at|in) your (?:home|residence) (?:only|at all times)\b|\bno working from (?:public|other) (?:places|locations)\b/i },
  { key: "international", state: "yes", re: /\bwork from anywhere in the world\b|\bglobally remote\b|\bremote \(?(?:worldwide|global|anywhere)\)?/i },
  { key: "weekendsOrOnCall", state: "yes", re: /\bweekends? (?:required|availability|shifts)\b|\bmust be available (?:on )?weekends\b|\bon[\s-]call\b|\bmandatory overtime\b|\bovertime (?:as needed|required)\b|\brotating shifts?\b|\bholidays? required\b/i },
  { key: "employment", state: "yes", value: "contractor", re: /\b1099\b|\bindependent contractor\b|\bcontract(?:or)? position\b|\bfreelance\b/i },
  { key: "employment", state: "yes", value: "employee", re: /\bW[\s-]?2\b|\bfull[\s-]time employee\b|\bpart[\s-]time employee\b/i },
  { key: "benefits", state: "yes", re: /\b(?:health|medical|dental|vision) insurance\b|\b401\(?k\)?\b|\bpaid time off\b|\bPTO\b|\bbenefits package\b/i },
];

const SCAM: { re: RegExp; warning: string }[] = [
  { re: /\bgift cards?\b/i, warning: "Mentions gift cards. Real employers never ask for gift cards." },
  { re: /\b(?:pay|purchase|buy) (?:for )?(?:your own )?(?:training|starter kit|equipment|software|background check)\b.*\b(?:reimburs|refund)|\b(?:training|registration|application|starter kit) fee\b/i, warning: "Asks for money up front for training, equipment, or fees." },
  { re: /\b(?:deposit|cash) (?:a |the |our )?check\b|\b(?:send|mail) you a check\b|\bcheck\b[^.]{0,60}\b(?:buy|purchase) (?:your |the )?equipment\b/i, warning: "Talks about depositing a check to buy equipment, a common fake check scam." },
  { re: /\b(?:bank|online banking) (?:login|password|credentials)\b|\bbank account (?:login|password)\b/i, warning: "Asks for banking logins. No employer needs these." },
  { re: /\binterview (?:via|over|on|through) (?:telegram|whatsapp|signal|google hangouts|teams chat|text)\b|\b(?:telegram|whatsapp)\b/i, warning: "Interviews over a chat app like Telegram or WhatsApp are a common scam sign." },
  { re: /\bno (?:interview|experience) (?:needed|required)\b.*\$\d{2,}|\bhired (?:on the spot|immediately) without (?:an )?interview\b/i, warning: "Promises a job without an interview at high pay." },
  { re: /\b(?:social security number|SSN)\b.*\b(?:before|to apply|in the application)\b/i, warning: "Asks for a Social Security number before an offer." },
  { re: /\breshipping\b|\bpackage (?:forwarding|inspector)\b|\bpayment processing agent\b|\btransfer funds\b/i, warning: "Describes reshipping or moving money, which are common fronts for fraud." },
  { re: /\bearn \$\d{3,}[\s,]*(?:a|per) (?:day|week) (?:from home|working)\b/i, warning: "Big earnings promises with little detail." },
];

const MISLEADING: { re: RegExp; warning: string }[] = [
  { re: /\bcustomer (?:service|success|care|support)\b[\s\S]*\b(?:upsell|quota|sales targets?|commission)\b/i, warning: "Called customer service, but the duties include sales targets or commission." },
  { re: /\bearning potential\b|\bup to \$\d/i, warning: "Quotes earning potential. That isn't guaranteed pay." },
];

/** Dollar amounts with what they are per. Returns the lowest guaranteed figure stated. */
export function parsePay(text: string): { min: number; max?: number; unit: "hour" | "year" | "month" | "week"; quote: string } | null {
  const range = /\$\s?(\d[\d,]*(?:\.\d{1,2})?)\s*(k)?\s*(?:-|–|—|to)\s*\$?\s?(\d[\d,]*(?:\.\d{1,2})?)\s*(k)?\s*(?:(?:\/|per|an?|USD)\s*)*(hour|hr|year|yr|annually|annual|month|mo|week|wk)?/gi;
  const single = /\$\s?(\d[\d,]*(?:\.\d{1,2})?)\s*(k)?\s*(?:(?:\/|per|an?|USD)\s*)+(hour|hr|year|yr|annually|annual|month|mo|week|wk)\b/gi;
  const num = (s: string, k?: string) => Number(s.replace(/,/g, "")) * (k ? 1000 : 1);
  const unitOf = (u: string | undefined, n: number): "hour" | "year" | "month" | "week" => {
    const x = (u ?? "").toLowerCase();
    if (x.startsWith("h")) return "hour";
    if (x.startsWith("mo")) return "month";
    if (x.startsWith("w")) return "week";
    if (x.startsWith("y") || x.startsWith("ann")) return "year";
    return n >= 1000 ? "year" : "hour";
  };
  // A dollar figure that isn't pay: company size, funding, a bonus, a stipend, a budget.
  const notPay = (m: RegExpExecArray) => {
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 40).toLowerCase();
    const before = text.slice(Math.max(0, m.index - 40), m.index).toLowerCase();
    return /^\s*(?:m\b|mm\b|b\b|million|billion)|\b(?:bonus|stipend|allowance|budget|reimburse\w*|arr|revenue|in funding|valuation|referral)\b/.test(after) || /\b(?:raised|funding|valued at|revenue of|bonus of|stipend of|budget of|allowance of|up to)\s*$/.test(before);
  };
  for (const r of text.matchAll(range)) {
    if (notPay(r)) continue;
    const min = num(r[1], r[2]);
    const max = num(r[3], r[4] ?? r[2]);
    if (!(min > 0) || max < min) continue;
    return { min, max, unit: unitOf(r[5], min), quote: r[0].trim() };
  }
  for (const m of text.matchAll(single)) {
    if (notPay(m)) continue;
    const min = num(m[1], m[2]);
    if (!(min > 0)) continue;
    return { min, unit: unitOf(m[3], min), quote: m[0].trim() };
  }
  return null;
}

export function parseHours(text: string): { hours: number; quote: string } | null {
  const range = /\b([1-6]\d)\s*(?:-|–|—|to)\s*([1-6]\d)\s*(?:hours|hrs)\s*(?:a|per|\/)?\s*week/i.exec(text);
  if (range) return { hours: Math.max(Number(range[1]), Number(range[2])), quote: range[0] };
  const single = /\b([1-6]\d)\s*(?:\+\s*)?(?:hours|hrs)\s*(?:a|per|\/|each)\s*week/i.exec(text);
  if (single) return { hours: Number(single[1]), quote: single[0] };
  return null;
}

/** What the listing says about where he can live, judged against the home state. */
export function stateEligibility(text: string, homeState = "West Virginia"): Finding | null {
  const abbrev = homeState === "West Virginia" ? "WV" : null;
  const home = new RegExp(`\\b${homeState}\\b${abbrev ? `|\\b${abbrev}\\b` : ""}`);
  const excluded = new RegExp(`(?:not (?:able to )?(?:hire|hiring|employ|available)|cannot (?:hire|employ)|excluding|except(?:ing)?|unable to hire)[^.]{0,160}(?:\\b${homeState}\\b${abbrev ? `|\\b${abbrev}\\b` : ""})`, "i");
  const ex = excluded.exec(text);
  if (ex) return { key: "wvEligible", fact: { state: "no", source: "listing", note: quoteAround(text, ex.index, ex[0].length) }, quote: quoteAround(text, ex.index, ex[0].length) };
  const cue = /\b(?:only (?:hire|hiring|considering) (?:candidates|applicants|residents)?\s*(?:in|from|who live in)|(?:must|need to) (?:reside|live|be located) in (?:one of )?(?:the following|these)|eligible states|states we (?:hire|employ) in|available in the following states|we can hire in)/i.exec(text);
  const named = US_STATES.filter((s) => new RegExp(`\\b${s}\\b`).test(text) && !(s === "Virginia" && /\bWest Virginia\b/.test(text) && !/(?<!West )\bVirginia\b/.test(text)));
  if (cue) {
    const q = quoteAround(text, cue.index, cue[0].length + 200);
    if (home.test(text)) return { key: "wvEligible", fact: { state: "yes", source: "listing", note: q }, quote: q };
    if (named.length >= 3) return { key: "wvEligible", fact: { state: "no", source: "listing", note: `Lists eligible states and ${homeState} isn't one: ${q}` }, quote: q };
  }
  const anywhere = /\b(?:anywhere in the (?:US|U\.S\.|United States)|all (?:50 )?(?:US )?states|any (?:US )?state|remote \((?:US|USA|United States)\))/i.exec(text);
  if (anywhere) {
    const q = quoteAround(text, anywhere.index, anywhere[0].length);
    return { key: "wvEligible", fact: { state: "yes", source: "listing", note: q }, quote: q };
  }
  return null;
}

/** Things a listing can rule out in so many words ("no cold calling", "zero quotas"). */
const NEGATABLE = new Set<FactKey>(["coldCalling", "salesQuota", "commissionOnly", "phoneHeavy", "meetingsFrequent", "realtimeConstant", "weekendsOrOnCall"]);

/** Whether the few words before a match say "no", "never", "without", and so on. */
export function negated(text: string, index: number): boolean {
  const before = text.slice(Math.max(0, index - 30), index).toLowerCase();
  const clause = before.split(/[.;:!?\n]/).pop() ?? "";
  return /\b(?:no|not|never|without|zero|free of|don't|won't|doesn't|isn't|aren't|nor|instead of)\b[^,]*$/.test(clause);
}

/**
 * Read a listing for the facts it states and the warnings it carries.
 * Everything found here is labeled "listing": what the posting says, not
 * what has been confirmed.
 */
export function scanListing(text: string, homeState = "West Virginia"): { facts: Facts; findings: Finding[]; warnings: string[] } {
  const facts: Facts = {};
  const findings: Finding[] = [];
  const warnings: string[] = [];
  const set = (key: FactKey, f: Fact, quote: string) => {
    if (!facts[key]) {
      facts[key] = f;
      findings.push({ key, fact: f, quote });
    }
  };
  for (const rule of RULES) {
    const m = first(text, rule.re);
    if (!m) continue;
    const quote = quoteAround(text, m.index, m.length);
    if (negated(text, m.index)) {
      // "No cold calling", "never hybrid": the listing rules the thing out.
      if (NEGATABLE.has(rule.key) && rule.state === "yes") set(rule.key, { state: "no", source: "listing", note: quote }, quote);
      continue;
    }
    set(rule.key, { state: rule.state, value: rule.value, source: "listing", note: quote }, quote);
  }
  const pay = parsePay(text);
  if (pay) {
    set("payMin", { state: "yes", value: String(pay.min), source: "listing", note: pay.quote }, pay.quote);
    if (pay.max) set("payMax", { state: "yes", value: String(pay.max), source: "listing", note: pay.quote }, pay.quote);
    set("payUnit", { state: "yes", value: pay.unit, source: "listing", note: pay.quote }, pay.quote);
    if (!facts.commissionOnly && /\b(?:base (?:pay|salary|wage|rate)|hourly (?:rate|wage)|salary range|pay range|starting (?:pay|wage))\b/i.test(text)) {
      set("payGuaranteed", { state: "yes", source: "listing", note: pay.quote }, pay.quote);
    }
  }
  if (facts.commissionOnly?.state === "yes") set("payGuaranteed", { state: "no", source: "listing", note: facts.commissionOnly.note }, facts.commissionOnly.note ?? "");
  const degree = requiresDegree(text);
  if (degree) set("degreeRequired", { state: "yes", source: "listing", note: degree }, degree);
  const hours = parseHours(text);
  if (hours) set("hours", { state: "yes", value: String(hours.hours), source: "listing", note: hours.quote }, hours.quote);
  else {
    // "Full time" alone doesn't say how many hours. Often 40, sometimes 32 to 37.5, so it's a question, not a rejection.
    const ft = /\bfull[\s_-]?time\b/i.exec(text);
    if (ft && !/\bpart[\s_-]?time\b/i.test(text)) set("hours", { state: "unknown", source: "listing", note: `Listed as "${ft[0]}" without the weekly hours. Ask whether 35 hours or fewer is possible.` }, ft[0]);
  }
  const st = stateEligibility(text, homeState);
  if (st?.fact) set("wvEligible", st.fact, st.quote);

  // Schedule kind, most flexible first.
  if (/\basync(?:hronous)?\b|\bset your own (?:hours|schedule)\b|\bwork (?:whenever|when) (?:you want|it suits)\b|\bflexible hours\b.*\bdeadlines\b|\bfully flexible schedule\b/i.test(text)) set("schedule", { state: "yes", value: "async", source: "listing" }, "flexible and asynchronous");
  else if (/\b(?:[5-7](?::\d{2})?\s*(?:am|a\.m\.))\s*(?:-|–|—|to)\s*(?:1|2|3)(?::\d{2})?\s*(?:pm|p\.m\.)/i.test(text)) set("schedule", { state: "yes", value: "early", source: "listing" }, "an early day");
  else if (/\brotating shifts?\b|\bshifts? (?:assigned|vary)\b|\bovernight\b|\bsplit shifts?\b/i.test(text)) set("schedule", { state: "yes", value: "shifts", source: "listing" }, "shifts");
  else if (/\bmonday (?:-|–|—|to|through) friday\b|\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\s*(?:-|–|—|to)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm)\b/i.test(text)) set("schedule", { state: "yes", value: "predictable", source: "listing" }, "a set schedule");

  // How much customer contact, from the worst sign found.
  if (facts.phoneHeavy?.state === "yes" || facts.realtimeConstant?.state === "yes") set("interaction", { state: "yes", value: "constant", source: "listing" }, "phone or live queue work");
  else if (facts.meetingsFrequent?.state === "yes" || /\b(?:video calls|zoom|phone calls)\b/i.test(text)) set("interaction", { state: "yes", value: "some", source: "listing" }, "some calls or meetings");
  else if (/\b(?:email|ticket)(?:s|ing)?[\s-]?(?:based|support|queue)\b|\bvia email and tickets\b/i.test(text)) set("interaction", { state: "yes", value: "written", source: "listing" }, "email and tickets");
  else if (/\bback[\s-]office\b|\bno customer (?:contact|interaction)\b|\bbehind the scenes\b|\bdata entry\b|\brecords? (?:management|maintenance)\b/i.test(text)) set("interaction", { state: "yes", value: "none", source: "listing" }, "back office");

  for (const s of SCAM) {
    const m = first(text, s.re);
    if (m) {
      warnings.push(s.warning);
      findings.push({ key: "scam", quote: quoteAround(text, m.index, m.length), warning: s.warning });
    }
  }
  if (warnings.length > 0) set("legitimate", { state: "no", source: "listing", note: warnings.join(" ") }, warnings[0]);
  for (const s of MISLEADING) {
    const m = first(text, s.re);
    if (m) {
      warnings.push(s.warning);
      findings.push({ key: "misleading", quote: quoteAround(text, m.index, m.length), warning: s.warning });
    }
  }
  return { facts, findings, warnings };
}

// ---------- Duplicates and changes ----------

export function normalizeUrl(url: string): string {
  try {
    const u = new URL(url.trim());
    const keep = new URLSearchParams();
    for (const [k, v] of u.searchParams) if (!/^(utm_|ref|source|src|gh_src|lever-source|fbclid|gclid)/i.test(k)) keep.set(k, v);
    const q = keep.toString();
    return `${u.hostname.replace(/^www\./, "").toLowerCase()}${u.pathname.replace(/\/+$/, "").toLowerCase()}${q ? `?${q}` : ""}`;
  } catch {
    return url.trim().toLowerCase();
  }
}

function squash(s: string): string {
  return s.toLowerCase().replace(/\b(?:inc|llc|ltd|co|corp|corporation|company|the)\b/g, "").replace(/\(.*?\)/g, "").replace(/[^a-z0-9]+/g, " ").trim();
}

/** Same employer and same title is the same job, wherever it was found. */
export function dedupeKey(employer: string, title: string): string {
  return `${squash(employer)}|${squash(title).replace(/\b(?:remote|us|usa|work from home|wfh)\b/g, "").replace(/\s+/g, " ").trim()}`;
}

/** A short fingerprint of a listing's text, to notice when it changes. */
export function fingerprint(text: string): string {
  let h = 2166136261;
  const t = text.replace(/\s+/g, " ").trim().toLowerCase();
  for (let i = 0; i < t.length; i++) {
    h ^= t.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0).toString(36);
}

// ---------- Pipeline ----------

export const STATUSES = ["new", "review", "saved", "preparing", "ready", "approved", "submitted", "interview", "offer", "rejected", "closed", "passed"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = {
  new: "Newly found",
  review: "Waiting for his review",
  saved: "Saved",
  preparing: "Preparing the application",
  ready: "Ready for his approval",
  approved: "Approved, not yet submitted",
  submitted: "Submitted",
  interview: "Interviewing",
  offer: "Offer",
  rejected: "Not selected",
  closed: "Position closed",
  passed: "Passed on",
};

/** Status moves a person can make by hand. Approval and submission have their own steps. */
export const MANUAL_MOVES: Record<Status, Status[]> = {
  new: ["review", "saved", "preparing", "passed"],
  review: ["saved", "preparing", "passed"],
  saved: ["review", "preparing", "passed"],
  preparing: ["saved", "passed"],
  ready: ["preparing", "passed"],
  approved: ["preparing", "passed"],
  submitted: ["interview", "rejected", "closed"],
  interview: ["offer", "rejected", "closed"],
  offer: ["closed"],
  rejected: [],
  closed: [],
  passed: ["review"],
};

/** Days after submitting to suggest a polite follow up. */
export const FOLLOW_UP_DAYS = 7;

// ---------- Asking instead of guessing ----------

const ASK: Partial<Record<FactKey, string>> = {
  wvEligible: "Are you able to employ someone who lives in West Virginia?",
  travelOk: "My family travels within the US for part of the year. Could I work from other US states while traveling, if I keep a reliable connection and a quiet workspace?",
  noOffice: "Is the role fully remote, with no office days, site visits, or relocation?",
  payGuaranteed: "Is the pay a guaranteed base wage, separate from any bonus?",
  payMin: "What is the guaranteed base pay range?",
  hours: "How many hours a week is the role? Would 30 to 35 hours a week be possible?",
  commissionOnly: "Is any part of the pay commission?",
  coldCalling: "Does the role involve any outbound calling?",
  salesQuota: "Are there sales, upsell, or retention targets?",
  phoneHeavy: "How much of the work is by phone, compared with email or tickets?",
  meetingsFrequent: "How many scheduled video meetings are there in a typical week?",
  realtimeConstant: "Is the work handled from a live queue, or can it be worked through in order during the day?",
  schedule: "Is the schedule flexible, or are there set hours? If set, which hours and time zone?",
  weekendsOrOnCall: "Are weekends, on call shifts, or overtime ever required?",
  employment: "Is this a W2 employee position or a contract (1099) role?",
};

/** One polite question for each requirement still unknown, in the order they matter. */
export function verificationQuestions(facts: Facts): string[] {
  const out: string[] = [];
  for (const key of ["wvEligible", "travelOk", "noOffice", "payGuaranteed", "payMin", "hours", "commissionOnly", "coldCalling", "salesQuota", "phoneHeavy", "meetingsFrequent", "realtimeConstant", "schedule", "weekendsOrOnCall", "employment"] as FactKey[]) {
    const f = fact(facts, key);
    if (f.state === "unknown" || (key === "schedule" && !f.value)) out.push(ASK[key]!);
  }
  return out;
}

/** A short note to a recruiter asking only what's still unknown. No personal or health details. */
export function verificationNote(facts: Facts, job: { title: string; employer: string }, name: string): string | null {
  const qs = verificationQuestions(facts);
  if (qs.length === 0) return null;
  return `Hello,\n\nI'm interested in the ${job.title} role at ${job.employer}. Before I apply, could you help me with a few questions?\n\n${qs.map((q, i) => `${i + 1}. ${q}`).join("\n")}\n\nThank you for your time.\n\n${name}`.trim();
}

// ---------- Whose search ----------

/**
 * Which search to show someone: the one they last chose when both are open
 * to them, otherwise whichever one is. Null means neither, so they're
 * offered a start.
 */
/**
 * Which search to show. A chosen one wins. Otherwise the partner's, when it's
 * the only one or when my own has never been used (2026-11-29, Jen: her own
 * empty search started showing instead of John's), else my own.
 */
export function chooseSearch(o: { mine: boolean; partnerOpen: boolean; want?: "self" | "partner"; mineUntouched?: boolean }): "self" | "partner" | null {
  if (o.want === "partner" && o.partnerOpen) return "partner";
  if (o.want === "self" && o.mine) return "self";
  if (o.partnerOpen && !o.mine) return "partner";
  if (o.partnerOpen && o.mine && o.mineUntouched) return "partner";
  if (o.mine) return "self";
  return null;
}

// ---------- Re-reading after the rules change ----------

/** Bump when scanListing reads differently, so stored jobs are read again. 2: "full time" alone is a question, not 40 hours. 3: pay figures that are funding, bonuses, or stipends are skipped; remote job boards count as remote. 4: management and (by default) senior titles, and listings that manage people, are left out. 5: a required bachelor's degree or higher sets a job aside. 6: senior levels given by the site or the text, and years of experience in something he hasn't done, set a find aside. */
export const SCAN_VERSION = 6;

/**
 * Re-read a stored listing: facts the scanner wrote are replaced by a fresh
 * reading; facts a person verified, the assistant read with a quote, or a
 * recheck found (whether it's still open) are kept as they are.
 */
export function rescanFacts(old: Facts, text: string, homeState: string, remoteBoard?: string): { facts: Facts; warnings: string[] } {
  const scan = scanListing(text, homeState);
  if (remoteBoard && !scan.facts.remote) scan.facts.remote = remoteBoardFact(remoteBoard);
  const kept: Facts = {};
  for (const key of FACT_KEYS) {
    const f = old[key];
    if (f && (f.source !== "listing" || key === "open")) kept[key] = f;
  }
  return { facts: mergeFacts(scan.facts, kept), warnings: scan.warnings };
}

/** A job listed on a remote-only job board is remote, unless its own words say hybrid or on site (the scanner reads those first). */
export function remoteBoardFact(boardName: string): Fact {
  return { state: "yes", source: "listing", note: `Listed on ${boardName}, a remote only job board.` };
}

// ---------- Degree requirements ----------

/** A bachelor's degree or higher, however a listing writes it. An associate's degree isn't one. */
const DEGREE = /\b(?:bachelor'?s?|baccalaureate|b\.?\s?a\.?(?=[\s,/])|b\.?\s?s\.?(?=[\s,/])|ba\/bs|bs\/ba|four[\s-]year (?:college |university )?degree|4[\s-]year (?:college |university )?degree|college degree|university degree|undergraduate degree|master'?s|mba|ph\.?\s?d|doctorate|graduate degree)\b/i;
/** Wording that makes the degree optional. */
const OPTIONAL = /\b(?:preferred|preferably|a plus|is a plus|nice to have|desired|desirable|bonus|ideally|or equivalent|or an equivalent|equivalent (?:combination|work|professional|practical|relevant)? ?experience|equivalent combination|in lieu|substitute|substituted|or relevant (?:work )?experience|or (?:\d+|one|two|three|four|five) (?:\+ )?years?|or comparable experience|not required|isn't required|is not required|no degree)\b/i;
/** Wording that makes it a must. */
const MANDATORY = /\b(?:required|requires|require|must have|must possess|must hold|mandatory|minimum|at least|is a must|needed|need to have)\b/i;
/** Section headings that list what's required, and ones that list what's preferred. */
const REQUIRED_HEADING = /\b(?:requirements?|required|qualifications|minimum|basic qualifications|must haves?|what you(?:'ll)? need|what we(?:'re)? looking for|who you are|you have|education)\b/i;
const PREFERRED_HEADING = /\b(?:preferred|nice to have|bonus|a plus|plus if you|extra credit)\b/i;

/**
 * Whether a listing makes a bachelor's degree or higher a must. Read line by
 * line under its section headings: a degree with "preferred", "or
 * equivalent experience", or a substitute is optional; one with "required"
 * or "must", or listed under a requirements heading without a softener, is
 * required. Returns the line that says so, or null.
 */
export function requiresDegree(text: string): string | null {
  let heading = "";
  for (const raw of text.replace(/\r/g, "").split(/\n|(?<=[.;])\s+(?=[A-Z•])/)) {
    const line = raw.replace(/^[\s•*\-–—]+/, "").trim();
    if (!line) continue;
    // A short line without a full stop, or one ending in a colon, is a heading.
    if ((line.length < 60 && !/[.;]$/.test(line) && !DEGREE.test(line)) || /:$/.test(line)) {
      heading = line;
      if (!/:$/.test(line) || !DEGREE.test(line)) continue;
    }
    if (!DEGREE.test(line)) continue;
    if (OPTIONAL.test(line)) continue;
    if (MANDATORY.test(line)) return line.slice(0, 200);
    if (REQUIRED_HEADING.test(heading) && !PREFERRED_HEADING.test(heading)) return line.slice(0, 200);
  }
  return null;
}

// ---------- Level and experience (2026-11-13) ----------

/**
 * A job marked senior somewhere other than its title: the level the site
 * gives it (written into the description as "Level: Senior" or "Grade:
 * GS-12" when found), or the listing's own words ("senior-level", "mid-senior").
 * Federal GS-11 and up asks for specialized experience at the level below.
 */
export const SENIOR_TEXT = /\b(?:senior[\s-]level|mid[\s-]senior(?:[\s-]level)?|seniority(?: level)?:?\s*(?:senior|lead|director|executive|principal)|experience level:?\s*(?:senior|expert|lead|director|executive)|level:\s*(?:senior|lead|principal|manager|director|executive|expert)|grade:\s*gs-(?:1[1-5]))\b/i;

export function seniorInText(text: string): string | null {
  const m = SENIOR_TEXT.exec(text);
  return m ? m[0] : null;
}

/** Words that describe experience he has by definition (ten years of customer service) or that say nothing specific. */
const GENERAL_WORDS = new Set("customer customers service services support client clients consumer office administrative admin clerical professional work working relevant related experience experiences environment environments setting settings role roles position positions business communication communications computer computers remote team teams fast paced high volume phone phones telephone email emails chat inbound call calls center centre contact public facing customer-facing similar equivalent field fields industry industries company companies corporate organization organizations general overall previous prior total combined least minimum including such like other any etc front desk retail hospitality".split(" "));
const EXP_STOP = new Set("a an and or the of in with as for to on at by using working doing within from into via plus more than least years year yrs yr experience exp including such".split(" "));
const OPTIONAL_LINE = /\b(?:preferred|preferably|a plus|is a plus|nice to have|desired|desirable|bonus|ideally|helpful|advantageous|beneficial)\b/i;

/** "3+ years of experience in X", "2 years with X", "4 years of X experience": the years and the X. */
export function experienceAsks(text: string): { years: number; subject: string; quote: string }[] {
  const out: { years: number; subject: string; quote: string }[] = [];
  const lines = text.replace(/\r/g, "").split(/\n|(?<=[.;])\s+/);
  const forms = [
    /(\d+)\s*(?:\+|plus|or more)?\s*(?:(?:-|–|to)\s*\d+\s*)?(?:years?|yrs?)\s*(?:of\s+)?(?:(?:professional|relevant|related|direct|hands[\s-]on|recent|progressive|proven|demonstrated|prior|previous)\s+)*(?:experience|exp\.?)?\s*(?:in|with|as an?|as|using|working (?:in|with|as an?|as)|doing|supporting|performing|within|handling|managing)\s+([^.;:\n()]{3,90})/i,
    /(\d+)\s*(?:\+|plus|or more)?\s*(?:(?:-|–|to)\s*\d+\s*)?(?:years?|yrs?)\s+of\s+([^.;:\n()]{3,70}?)\s+experience\b/i,
  ];
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || OPTIONAL_LINE.test(line)) continue;
    for (const re of forms) {
      const m = re.exec(line);
      if (m) {
        out.push({ years: Number(m[1]), subject: m[2].trim(), quote: line.slice(0, 200) });
        break;
      }
    }
  }
  return out;
}

/**
 * The first required "N years of experience in X" he doesn't have: two or
 * more years in something that appears nowhere in his confirmed history or
 * interview answers. General asks (customer service, office, relevant
 * experience) never count against him. Null when his profile is empty, so
 * an unfinished interview doesn't hide every job.
 */
export function missingExperience(text: string, profileText: string): string | null {
  if (profileText.trim().length < 40) return null;
  // Singular forms, and six-letter stems so "billing" meets "bill" and "processing" meets "processed", without "sales" meeting "salesforce".
  const one = (w: string) => w.replace(/(?:ies)$/, "y").replace(/(?<=[a-z]{3})s$/, "");
  const mine = profileText.toLowerCase().replace(/[^a-z0-9+#\s]/g, " ").split(/\s+/).filter(Boolean).map(one);
  const have = new Set(mine);
  const stems = new Set(mine.filter((w) => w.length >= 6).map((w) => w.slice(0, 6)));
  for (const ask of experienceAsks(text)) {
    if (ask.years < 2) continue;
    const words = ask.subject.toLowerCase().replace(/[^a-z0-9+#\s]/g, " ").split(/\s+/).filter((w) => w.length > 2 && !EXP_STOP.has(w) && !GENERAL_WORDS.has(w));
    if (words.length === 0) continue;
    const known = words.map(one).some((w) => have.has(w) || (w.length >= 6 && stems.has(w.slice(0, 6))));
    if (!known) return ask.quote;
  }
  return null;
}


// ---------- What the employer's own posting says about where (2026-11-24) ----------

/**
 * Facts from the employer's own posting, which outrank a job board's copy
 * and a remote-only board's assumption. The locations are the employer's
 * list as written ("USA - Illinois - Chicago", "Remote - US"); remoteType is
 * the board's own field when it has one ("Remote", "Hybrid", "On-Site").
 *
 * Specific cities with no remote word anywhere means it isn't a remote job,
 * whatever the board that relayed it assumed. A list of states that leaves
 * his out means he can't be hired. The listing's own words are read too.
 */
export function employerLocationFacts(p: { locations: string[]; remoteType?: string; description: string; title?: string }, homeState = "West Virginia"): { facts: Facts; summary: string } {
  const facts: Facts = {};
  const where = p.locations.join("; ");
  const rt = (p.remoteType ?? "").toLowerCase();
  const text = `${p.title ?? ""}\n${where}\n${p.description}`;
  const day = new Date().toISOString().slice(0, 10);
  const from = `From the employer's own posting, read ${day}`;
  const remoteWord = /\bremote\b|\banywhere\b|\bwork from home\b|\bwfh\b|\bvirtual\b|\btelecommut/i;
  const remoteSaid = /\b(?:fully|100%|completely) remote\b|\bremote[\s-]first\b|\bwork from (?:home|anywhere)\b|\bthis (?:is a|position is) (?:fully )?remote\b|\bremote (?:position|role|job|opportunity)\b/i.test(p.description);
  const notRemoteSaid = /\bhybrid\b|\bon[\s-]?site\b|\bin[\s-]office\b|\bin the office\b/i.test(p.description);
  const abbrev = homeState === "West Virginia" ? "WV" : null;
  const home = new RegExp(`\\b${homeState}\\b${abbrev ? `|\\b${abbrev}\\b` : ""}`, "i");
  const named = US_STATES.filter((st) => new RegExp(`\\b${st}\\b`, "i").test(where) && !(st === "Virginia" && /\bWest Virginia\b/i.test(where) && !/(?<!West )\bVirginia\b/i.test(where)));
  const abbrs = (where.match(/\b[A-Z]{2}\b/g) ?? []).filter((a) => STATE_ABBR.has(a));

  // A real place: a state (name or abbreviation), "City, Region", or Workday's "USA - Illinois - Chicago". A country alone ("United States", "US", "Anywhere") is not an office.
  const country = /^(?:remote|united states|usa|u\.s\.a?\.?|us|north america|americas|anywhere|global|worldwide|nationwide|canada|united kingdom|uk|europe)(?:\s*(?:only|-|\(|,).*)?$/i;
  const place = (l: string) => {
    const t = l.trim();
    if (US_STATES.some((st) => new RegExp(`\\b${st}\\b`, "i").test(t)) || (t.match(/\b[A-Z]{2}\b/g) ?? []).some((a) => a !== "US" && STATE_ABBR.has(a))) return true;
    if (country.test(t)) return false;
    return /^[^,]+,\s*[^,]+$/.test(t) || t.split(/\s[-\u2013]\s/).length >= 3;
  };
  const specific = p.locations.length > 0 && p.locations.every((l) => !remoteWord.test(l) && place(l));
  const mentionsRemote = remoteWord.test(p.description);
  let remote: Fact["state"] = "unknown";
  let why = "";
  if (rt.includes("remote") || rt.includes("virtual")) {
    remote = "yes";
    why = `the employer marks it ${p.remoteType}`;
  } else if (rt.includes("hybrid") || rt.includes("on-site") || rt.includes("onsite") || rt.includes("on site") || rt.includes("in office")) {
    remote = "no";
    why = `the employer marks it ${p.remoteType}`;
  } else if (remoteWord.test(where)) {
    remote = remoteSaid || !notRemoteSaid ? "yes" : "unknown";
    why = `the employer lists ${where}`;
  } else if (specific && !mentionsRemote) {
    remote = "no";
    why = `the employer lists only ${p.locations.length === 1 ? "one place" : "specific places"} (${p.locations.slice(0, 6).join("; ")}${p.locations.length > 6 ? "; and more" : ""}) and never says remote`;
  } else if (specific && notRemoteSaid && !remoteSaid) {
    remote = "no";
    why = `the employer lists ${p.locations.slice(0, 4).join("; ")} and the posting says hybrid or on site`;
  } else if (specific) {
    // Named places and a mention of remote work somewhere: not enough to say either way. Left for a person to check.
    remote = "unknown";
    why = `the employer lists ${p.locations.slice(0, 4).join("; ")} and mentions remote work; which it is isn't stated plainly`;
  } else if (remoteSaid) {
    remote = "yes";
    why = "the posting says it is remote";
  }
  if (remote !== "unknown") {
    facts.remote = { state: remote, source: "listing", note: `${from}: ${why}.` };
    facts.noOffice = { state: remote, source: "listing", note: `${from}: ${why}.` };
  } else if (why) {
    // Named places plus a mention of remote work: the board's assumption is replaced by an open question, with the reason.
    facts.remote = { state: "unknown", source: "listing", note: `${from}: ${why}. Ask, or read the posting yourself.` };
  }

  // Which states, when the employer says.
  const st = stateEligibility(text, homeState);
  if (st?.fact) {
    facts.wvEligible = { ...st.fact, note: `${from}: ${st.fact.note ?? st.quote}` };
  } else if (home.test(where)) {
    facts.wvEligible = { state: "yes", source: "listing", note: `${from}: ${homeState} is among the locations (${where}).` };
  } else if (remote === "no") {
    facts.wvEligible = { state: "no", source: "listing", note: `${from}: it has to be done from ${p.locations.slice(0, 4).join("; ")}${p.locations.length > 4 ? " or another listed office" : ""}, none in ${homeState}.` };
  } else if (remote === "yes" && p.locations.length >= 2 && p.locations.every((l) => remoteWord.test(l) && place(l)) && (named.length + abbrs.length >= 2) && !/\b(?:united states|usa|us|anywhere|nationwide|all states)\b/i.test(where)) {
    // Every location reads "Remote - Texas", "Remote - Florida": remote, but only from those states.
    facts.wvEligible = { state: "no", source: "listing", note: `${from}: remote only from ${where}; ${homeState} isn't listed.` };
  } else if (remote === "yes" && /\b(?:united states|usa|nationwide|anywhere in the us|all (?:50 )?states)\b/i.test(where)) {
    facts.wvEligible = { state: "yes", source: "listing", note: `${from}: ${where}.` };
  }

  const summary = `${remote === "yes" ? "Remote" : remote === "no" ? "Not a remote job" : "Remote: not stated"}${where ? ` · locations: ${where}` : ""}${p.remoteType ? ` · the employer's word: ${p.remoteType}` : ""}${facts.wvEligible ? ` · ${homeState}: ${facts.wvEligible.state === "yes" ? "yes" : facts.wvEligible.state === "no" ? "not eligible" : "unknown"}` : ` · ${homeState}: not stated`}`;
  return { facts, summary };
}

const STATE_ABBR = new Set(["AL", "AK", "AZ", "AR", "CA", "CO", "CT", "DE", "FL", "GA", "HI", "ID", "IL", "IN", "IA", "KS", "KY", "LA", "ME", "MD", "MA", "MI", "MN", "MS", "MO", "MT", "NE", "NV", "NH", "NJ", "NM", "NY", "NC", "ND", "OH", "OK", "OR", "PA", "RI", "SC", "SD", "TN", "TX", "UT", "VT", "VA", "WA", "WV", "WI", "WY", "DC"]);

// ---------- Keeping reads small ----------

/** The most job text one query reads: half of Convex's 16 MiB ceiling, leaving room for everything else it reads. */
export const READ_BUDGET = 8 * 1024 * 1024;

/** About how many bytes one stored job takes to read, erring high: up to three bytes a letter for the listing, and a flat share for the rest. */
export function jobSize(j: { description: string; applicationQuestions?: string; notes?: string }): number {
  let plain = 0;
  const text = j.description + (j.applicationQuestions ?? "") + (j.notes ?? "");
  for (let i = 0; i < text.length; i++) plain += text.charCodeAt(i) < 128 ? 1 : 3;
  return plain + 6000;
}
