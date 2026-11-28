/**
 * Where the Lookout looks, and how each source's answer is read. Pure: the
 * fetching is in discover.ts. Every source here is a public feed or API the
 * site offers for reading its listings, so nothing is scraped.
 *
 * Employers' own boards come first: Greenhouse, Lever, Ashby, Workable,
 * SmartRecruiters, and Recruitee host companies' official listings and
 * application pages. Add one by pasting the company's careers page link
 * (boardFromUrl). Then the remote job boards with open feeds: Remotive,
 * Himalayas, Remote OK, We Work Remotely, Jobicy, Working Nomads, and The
 * Muse. Several ask for a link back, shown on each job, and a light touch;
 * the once-a-day limit in discover.ts keeps it.
 *
 * Indeed, LinkedIn, Glassdoor, and ZipRecruiter don't allow automated
 * reading, so jobs from there are pasted in by hand and get every check;
 * researchLinks opens a search on Indeed and ZipRecruiter for him.
 *
 * We Work Remotely was retired on 2026-11-20 (Jen): applying there costs a
 * monthly subscription, and its feed names the company but never gives the
 * company's own application page. Its finds from before point at the
 * company instead (findAtEmployer).
 */

export type SourceKind = "greenhouse" | "lever" | "ashby" | "workable" | "smartrecruiters" | "recruitee" | "remotive" | "himalayas" | "remoteok" | "weworkremotely" | "jobicy" | "workingnomads" | "themuse" | "rss" | "usajobs" | "adzuna" | "workday" | "bamboohr" | "breezy" | "jooble";

export interface Source {
  kind: SourceKind;
  /** The employer's board name for employer boards; a category or search words for job boards. */
  token: string;
  name: string;
  enabled: boolean;
  /** Which saved search preset this source belongs to ("insurance"); absent for his main search. */
  preset?: string;
}

export const SOURCE_KIND_LABEL: Record<SourceKind, string> = {
  greenhouse: "Employer board on Greenhouse",
  lever: "Employer board on Lever",
  ashby: "Employer board on Ashby",
  workable: "Employer board on Workable",
  smartrecruiters: "Employer board on SmartRecruiters",
  recruitee: "Employer board on Recruitee",
  remotive: "Remotive (remote job board)",
  himalayas: "Himalayas (remote job board)",
  remoteok: "Remote OK (remote job board)",
  weworkremotely: "We Work Remotely (retired: applying there costs a subscription)",
  jobicy: "Jobicy (remote job board)",
  workingnomads: "Working Nomads (remote job board)",
  themuse: "The Muse (job board)",
  rss: "A job feed (RSS) from any site",
  usajobs: "USAJOBS (federal jobs; needs the free API key in Settings)",
  adzuna: "Adzuna (jobs from many sites; needs the free app ID and key in Settings)",
  workday: "Employer board on Workday",
  bamboohr: "Employer board on BambooHR",
  breezy: "Employer board on Breezy",
  jooble: "Jooble (jobs from many sites; needs the free API key in Settings)",
};

/** Job boards that only list remote jobs (The Muse is searched for "Flexible / Remote" only). */
export const REMOTE_ONLY: Partial<Record<string, string>> = { usajobs: "USAJOBS (remote search)", remotive: "Remotive", himalayas: "Himalayas", remoteok: "Remote OK", weworkremotely: "We Work Remotely", jobicy: "Jobicy", workingnomads: "Working Nomads", themuse: "The Muse (remote search)" };

/**
 * Sources no longer searched. Dropped from every search's list on the next
 * version merge and never offered again. We Work Remotely (2026-11-20):
 * applying there costs a monthly subscription, and the feed gives no way to
 * the company's own posting.
 */
export const RETIRED_KINDS: SourceKind[] = ["weworkremotely"];

/** Kinds that are one employer's own board, as opposed to a job board listing many employers. */
export const EMPLOYER_KINDS: SourceKind[] = ["greenhouse", "lever", "ashby", "workable", "smartrecruiters", "recruitee", "workday", "bamboohr", "breezy"];

/** Where each site's public listing page is, for the link back several of them ask for. */
export const BOARD_HOME: Partial<Record<SourceKind, { name: string; url: string }>> = {
  remotive: { name: "Remotive", url: "https://remotive.com" },
  himalayas: { name: "Himalayas", url: "https://himalayas.app" },
  remoteok: { name: "Remote OK", url: "https://remoteok.com" },
  weworkremotely: { name: "We Work Remotely", url: "https://weworkremotely.com" },
  jobicy: { name: "Jobicy", url: "https://jobicy.com" },
  workingnomads: { name: "Working Nomads", url: "https://www.workingnomads.com" },
  themuse: { name: "The Muse", url: "https://www.themuse.com" },
  usajobs: { name: "USAJOBS", url: "https://www.usajobs.gov" },
  adzuna: { name: "Adzuna", url: "https://www.adzuna.com" },
  jooble: { name: "Jooble", url: "https://jooble.org" },
};

/**
 * The starting list, with the version each entry arrived in. A search made
 * before an entry existed gets it added once (mergeNewDefaults), so new
 * sources reach existing searches without bringing back ones removed.
 * Example employer boards are off until turned on, because a board name can
 * change; the search note says when one doesn't answer.
 */
export const SOURCES_VERSION = 9;
export const DEFAULT_SOURCES: (Source & { since: number })[] = [
  { kind: "remotive", token: "customer-support", name: "Remotive: customer support", enabled: true, since: 1 },
  { kind: "remotive", token: "all-others", name: "Remotive: operations and other", enabled: true, since: 1 },
  { kind: "remotive", token: "writing", name: "Remotive: writing and documentation", enabled: true, since: 2 },
  { kind: "himalayas", token: "customer-support", name: "Himalayas: customer support", enabled: true, since: 1 },
  { kind: "himalayas", token: "operations", name: "Himalayas: operations", enabled: true, since: 1 },
  { kind: "himalayas", token: "data entry", name: "Himalayas: data entry and records", enabled: true, since: 2 },
  { kind: "himalayas", token: "claims", name: "Himalayas: claims and benefits", enabled: true, since: 2 },
  { kind: "remoteok", token: "all", name: "Remote OK: newest remote jobs", enabled: true, since: 2 },
  { kind: "jobicy", token: "customer support", name: "Jobicy: customer support", enabled: true, since: 2 },
  { kind: "jobicy", token: "operations", name: "Jobicy: operations", enabled: true, since: 2 },
  { kind: "jobicy", token: "data entry", name: "Jobicy: data entry", enabled: true, since: 2 },
  { kind: "workingnomads", token: "all", name: "Working Nomads: newest remote jobs", enabled: true, since: 2 },
  { kind: "themuse", token: "Customer Service", name: "The Muse: customer service, remote", enabled: true, since: 2 },
  { kind: "themuse", token: "Administration and Office", name: "The Muse: administration, remote", enabled: true, since: 2 },
  { kind: "themuse", token: "Data and Analytics", name: "The Muse: data and records, remote", enabled: true, since: 2 },
  { kind: "remotive", token: "search:claims", name: "Remotive: claims", enabled: true, since: 3 },
  { kind: "remotive", token: "search:billing", name: "Remotive: billing", enabled: true, since: 3 },
  { kind: "remotive", token: "search:data entry", name: "Remotive: data entry", enabled: true, since: 3 },
  { kind: "himalayas", token: "billing", name: "Himalayas: billing", enabled: true, since: 3 },
  { kind: "himalayas", token: "insurance", name: "Himalayas: insurance", enabled: true, since: 3 },
  { kind: "himalayas", token: "quality assurance specialist", name: "Himalayas: quality review", enabled: true, since: 3 },
  { kind: "himalayas", token: "order", name: "Himalayas: order processing", enabled: true, since: 3 },
  { kind: "himalayas", token: "documentation", name: "Himalayas: documentation", enabled: true, since: 3 },
  { kind: "himalayas", token: "content moderator", name: "Himalayas: content review", enabled: true, since: 3 },
  { kind: "jobicy", token: "claims", name: "Jobicy: claims", enabled: true, since: 3 },
  { kind: "jobicy", token: "billing", name: "Jobicy: billing", enabled: true, since: 3 },
  { kind: "jobicy", token: "administrative", name: "Jobicy: administrative", enabled: true, since: 3 },
  { kind: "rss", token: "https://www.realworkfromanywhere.com/rss.xml", name: "Real Work From Anywhere", enabled: true, since: 3 },
  { kind: "usajobs", token: "claims", name: "USAJOBS: claims, remote", enabled: true, since: 4 },
  { kind: "usajobs", token: "customer service", name: "USAJOBS: customer service, remote", enabled: true, since: 4 },
  { kind: "usajobs", token: "administrative", name: "USAJOBS: administrative, remote", enabled: true, since: 4 },
  { kind: "usajobs", token: "records", name: "USAJOBS: records and data, remote", enabled: true, since: 4 },
  { kind: "usajobs", token: "benefits", name: "USAJOBS: benefits and billing, remote", enabled: true, since: 4 },
  { kind: "adzuna", token: "customer service", name: "Adzuna: remote customer service", enabled: true, since: 5 },
  { kind: "adzuna", token: "claims", name: "Adzuna: remote claims", enabled: true, since: 5 },
  { kind: "adzuna", token: "data entry", name: "Adzuna: remote data entry", enabled: true, since: 5 },
  { kind: "adzuna", token: "administrative assistant", name: "Adzuna: remote administrative", enabled: true, since: 5 },
  { kind: "adzuna", token: "billing specialist", name: "Adzuna: remote billing", enabled: true, since: 5 },
  { kind: "adzuna", token: "order processing", name: "Adzuna: remote order processing", enabled: true, since: 5 },
  { kind: "adzuna", token: "customer care", name: "Adzuna: remote customer care", enabled: true, since: 6 },
  { kind: "adzuna", token: "insurance verification", name: "Adzuna: remote insurance verification", enabled: true, since: 6 },
  { kind: "adzuna", token: "prior authorization", name: "Adzuna: remote prior authorization", enabled: true, since: 6 },
  { kind: "adzuna", token: "medical billing", name: "Adzuna: remote medical billing", enabled: true, since: 6 },
  { kind: "adzuna", token: "quality assurance analyst customer", name: "Adzuna: remote quality review", enabled: true, since: 6 },
  { kind: "adzuna", token: "email support", name: "Adzuna: remote email support", enabled: true, since: 6 },
  { kind: "adzuna", token: "back office", name: "Adzuna: remote back office", enabled: true, since: 6 },
  { kind: "usajobs", token: "contact representative", name: "USAJOBS: contact representative, remote", enabled: true, since: 6 },
  { kind: "usajobs", token: "legal instruments examiner", name: "USAJOBS: legal instruments examiner, remote", enabled: true, since: 6 },
  { kind: "usajobs", token: "program support assistant", name: "USAJOBS: program support assistant, remote", enabled: true, since: 6 },
  { kind: "himalayas", token: "customer care", name: "Himalayas: customer care", enabled: true, since: 6 },
  { kind: "himalayas", token: "email support", name: "Himalayas: email support", enabled: true, since: 6 },
  { kind: "remotive", token: "search:customer service", name: "Remotive: customer service", enabled: true, since: 6 },
  { kind: "jobicy", token: "customer service", name: "Jobicy: customer service", enabled: true, since: 6 },
  { kind: "jooble", token: "customer service", name: "Jooble: remote customer service", enabled: true, since: 7 },
  { kind: "jooble", token: "customer support specialist", name: "Jooble: remote customer support", enabled: true, since: 7 },
  { kind: "jooble", token: "claims processor", name: "Jooble: remote claims", enabled: true, since: 7 },
  { kind: "jooble", token: "data entry", name: "Jooble: remote data entry", enabled: true, since: 7 },
  { kind: "jooble", token: "billing specialist", name: "Jooble: remote billing", enabled: true, since: 7 },
  { kind: "jooble", token: "administrative assistant", name: "Jooble: remote administrative", enabled: true, since: 7 },
  { kind: "jooble", token: "order processing", name: "Jooble: remote order processing", enabled: true, since: 7 },
  { kind: "jooble", token: "insurance verification", name: "Jooble: remote insurance verification", enabled: true, since: 7 },
  { kind: "jooble", token: "chat support", name: "Jooble: remote email and chat support", enabled: true, since: 7 },
  // More of the same kind of work, by other names (Jen, 2026-11-28: more options).
  { kind: "adzuna", token: "receptionist", name: "Adzuna: remote receptionist", enabled: true, since: 9 },
  { kind: "adzuna", token: "scheduling coordinator", name: "Adzuna: remote scheduling", enabled: true, since: 9 },
  { kind: "adzuna", token: "intake coordinator", name: "Adzuna: remote intake", enabled: true, since: 9 },
  { kind: "adzuna", token: "enrollment specialist", name: "Adzuna: remote enrollment", enabled: true, since: 9 },
  { kind: "adzuna", token: "member services", name: "Adzuna: remote member services", enabled: true, since: 9 },
  { kind: "adzuna", token: "patient access", name: "Adzuna: remote patient access", enabled: true, since: 9 },
  { kind: "adzuna", token: "help desk", name: "Adzuna: remote help desk", enabled: true, since: 9 },
  { kind: "adzuna", token: "dispatcher", name: "Adzuna: remote dispatcher", enabled: true, since: 9 },
  { kind: "adzuna", token: "records clerk", name: "Adzuna: remote records", enabled: true, since: 9 },
  { kind: "adzuna", token: "virtual assistant", name: "Adzuna: remote virtual assistant", enabled: true, since: 9 },
  { kind: "jooble", token: "receptionist", name: "Jooble: remote receptionist", enabled: true, since: 9 },
  { kind: "jooble", token: "scheduling coordinator", name: "Jooble: remote scheduling", enabled: true, since: 9 },
  { kind: "jooble", token: "enrollment specialist", name: "Jooble: remote enrollment", enabled: true, since: 9 },
  { kind: "jooble", token: "member services", name: "Jooble: remote member services", enabled: true, since: 9 },
  { kind: "jooble", token: "help desk", name: "Jooble: remote help desk", enabled: true, since: 9 },
  { kind: "jooble", token: "records", name: "Jooble: remote records", enabled: true, since: 9 },
  { kind: "himalayas", token: "receptionist", name: "Himalayas: receptionist", enabled: true, since: 9 },
  { kind: "himalayas", token: "scheduling", name: "Himalayas: scheduling", enabled: true, since: 9 },
  { kind: "himalayas", token: "enrollment", name: "Himalayas: enrollment", enabled: true, since: 9 },
  { kind: "himalayas", token: "virtual assistant", name: "Himalayas: virtual assistant", enabled: true, since: 9 },
  { kind: "remotive", token: "search:receptionist", name: "Remotive: receptionist", enabled: true, since: 9 },
  { kind: "remotive", token: "search:scheduling", name: "Remotive: scheduling", enabled: true, since: 9 },
  { kind: "remotive", token: "search:virtual assistant", name: "Remotive: virtual assistant", enabled: true, since: 9 },
  { kind: "themuse", token: "Project Management", name: "The Muse: coordination, remote", enabled: true, since: 9 },
  { kind: "greenhouse", token: "gitlab", name: "GitLab", enabled: false, since: 1 },
  { kind: "ashby", token: "zapier", name: "Zapier", enabled: false, since: 1 },
  { kind: "greenhouse", token: "automatticcareers", name: "Automattic", enabled: false, since: 1 },
  { kind: "lever", token: "doist", name: "Doist", enabled: false, since: 1 },
];

/** The default sources as a plain list, without their version. */
export function defaultSources(): Source[] {
  return DEFAULT_SOURCES.map(({ since, ...src }) => (void since, src));
}

/**
 * His own extra title words (Settings) become searches on the boards that
 * take a search, so a word he added finds listings instead of only matching
 * titles the fixed searches happen to return (2026-11-28). Skips any search
 * already on his list.
 */
export function keywordSources(keywords: string[], current: Source[]): Source[] {
  const has = new Set(current.map((x) => `${x.kind}:${x.token.toLowerCase()}`));
  const out: Source[] = [];
  for (const raw of keywords.slice(0, 12)) {
    const w = raw.trim().toLowerCase().replace(/["']/g, "");
    if (!w || w.length > 60) continue;
    for (const kind of ["adzuna", "jooble", "himalayas"] as const) {
      const token = w;
      if (has.has(`${kind}:${token}`)) continue;
      has.add(`${kind}:${token}`);
      out.push({ kind, token, name: `${kind === "adzuna" ? "Adzuna" : kind === "jooble" ? "Jooble" : "Himalayas"}: ${w} (your word)`, enabled: true });
    }
    const r = `search:${w}`;
    if (!has.has(`remotive:${r}`)) {
      has.add(`remotive:${r}`);
      out.push({ kind: "remotive", token: r, name: `Remotive: ${w} (your word)`, enabled: true });
    }
  }
  return out;
}

/** Add the defaults that arrived after a search was made, skipping any it already has, and drop retired sites. */
export function mergeNewDefaults(current: Source[], fromVersion: number): Source[] {
  const kept = current.filter((x) => !RETIRED_KINDS.includes(x.kind));
  const has = new Set(kept.map((x) => `${x.kind}:${x.token.toLowerCase()}`));
  const added = DEFAULT_SOURCES.filter((d) => d.since > fromVersion && !has.has(`${d.kind}:${d.token.toLowerCase()}`)).map(({ since, ...src }) => (void since, src));
  return [...kept, ...added];
}

/**
 * Research on the sites that don't allow automated reading (Jen, 2026-11-20:
 * Indeed and ZipRecruiter). A remote search for the words, opened by hand;
 * what he finds there is pasted into Add a job and gets every check.
 */
export function researchLinks(words: string): { name: string; url: string }[] {
  const q = words.trim().replace(/\s+/g, " ");
  if (!q) return [];
  return [
    { name: "Indeed", url: `https://www.indeed.com/jobs?q=${encodeURIComponent(q)}&l=Remote&sc=0kf%3Aattr%28DSQF7%29%3B` },
    { name: "ZipRecruiter", url: `https://www.ziprecruiter.com/jobs-search?search=${encodeURIComponent(q)}&location=Remote+%28USA%29` },
  ];
}

/**
 * The same job at the company itself, for a find from a site that charges
 * to apply. The company's careers page first (a web search for it; the
 * Lookout never guesses a company's address), then the job by name on
 * Indeed and ZipRecruiter, where the listing usually links to the employer.
 */
export function findAtEmployer(employer: string, title: string): { name: string; url: string }[] {
  const e = employer.trim();
  const t = title.trim();
  if (!e) return [];
  const both = t ? `${e} ${t}` : e;
  return [
    { name: `${e} careers page`, url: `https://duckduckgo.com/?q=${encodeURIComponent(`"${e}" careers ${t}`)}` },
    ...researchLinks(both).map((l) => ({ name: `${l.name}: this job at ${e}`, url: l.url })),
  ];
}

/**
 * An employer's job board from a link to it: the careers page, a job on it,
 * or the application page. Null when the link isn't on a board the Lookout
 * can read; then the company's jobs are added by hand.
 */
export function boardFromUrl(input: string): { kind: SourceKind; token: string } | null {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const seg = u.pathname.split("/").filter(Boolean);
  const first = seg[0] ? decodeURIComponent(seg[0]).toLowerCase() : "";
  const ok = (t: string) => /^[a-z0-9][a-z0-9._-]{0,79}$/i.test(t);
  if ((host === "boards.greenhouse.io" || host === "job-boards.greenhouse.io") && ok(first) && first !== "embed") return { kind: "greenhouse", token: first };
  if ((host === "boards.greenhouse.io" || host === "job-boards.greenhouse.io") && first === "embed") {
    const t = u.searchParams.get("for");
    return t && ok(t) ? { kind: "greenhouse", token: t.toLowerCase() } : null;
  }
  if (host === "boards-api.greenhouse.io" && seg[2] && ok(seg[2])) return { kind: "greenhouse", token: seg[2].toLowerCase() };
  if (host === "jobs.lever.co" && ok(first)) return { kind: "lever", token: first };
  if (host === "jobs.ashbyhq.com" && ok(first)) return { kind: "ashby", token: first };
  if (host === "apply.workable.com" && ok(first) && first !== "api") return { kind: "workable", token: first };
  if ((host === "jobs.smartrecruiters.com" || host === "careers.smartrecruiters.com") && ok(first)) return { kind: "smartrecruiters", token: seg[0] };
  const wd = /^([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com$/.exec(host);
  if (wd) {
    // The path may start with a language ("en-US") before the board's own name.
    const site = seg.find((x) => !/^[a-z]{2}-[a-z]{2}$/i.test(x) && x !== "wday" && x !== "cxs" && x !== wd[1] && !/^job$|^details$/i.test(x));
    return site && ok(site) ? { kind: "workday", token: `${host}|${wd[1]}|${site}` } : null;
  }
  const bamboo = /^([a-z0-9-]+)\.bamboohr\.com$/.exec(host);
  if (bamboo && bamboo[1] !== "www") return { kind: "bamboohr", token: bamboo[1] };
  const breezy = /^([a-z0-9-]+)\.breezy\.hr$/.exec(host);
  if (breezy && breezy[1] !== "www" && breezy[1] !== "app") return { kind: "breezy", token: breezy[1] };
  const rec = /^([a-z0-9-]+)\.recruitee\.com$/.exec(host);
  if (rec && rec[1] !== "www") return { kind: "recruitee", token: rec[1] };
  return null;
}

/** The plan's discovery categories, as title words. A title must match one to be kept. */
export const TITLE_WORDS = [
  "documentation", "knowledge base", "knowledge management", "technical writer", "content specialist",
  "customer operations", "support operations", "service operations", "operations specialist", "operations coordinator", "operations associate",
  "back office", "order processing", "order management", "fulfillment specialist", "order specialist",
  "email support", "ticket", "support specialist", "support associate", "customer support", "customer service", "customer care", "support agent", "help desk",
  "quality assurance", "quality analyst", "qa specialist", "quality specialist", "service quality", "quality reviewer", "audit",
  "process improvement", "workflow", "data entry", "records", "data specialist", "data coordinator", "data administrator",
  "content review", "content moderator", "trust and safety", "verification", "fraud analyst", "risk analyst",
  "onboarding specialist", "onboarding coordinator", "implementation coordinator",
  "claims", "benefits administrator", "billing specialist", "accounts receivable", "payments specialist",
  "crm", "administrator", "administrative", "coordinator", "virtual assistant", "scheduler", "transcription",
  // Federal titles for the same work.
  "contact representative", "program support", "support assistant", "legal instruments examiner", "records technician", "office automation", "benefits advisor", "claims assistant", "claims examiner", "management assistant",
];

/**
 * Titles that are some other line of work even when a word above matches
 * ("Systems Administrator", "Stock Administrator", "People Operations
 * Coordinator", "Clinical Data Coordinator"). Dropped before reading further.
 */
export const OTHER_WORK_TITLE = /\b(?:engineer(?:ing)?|developer|software|devops|sre|programmer|architect|data scientist|machine learning|designer|ux|ui|product manager|marketing|seo|nurse|rn|lpn|cna|physician|therapist|pharmac\w*|clinical|clinician|counselor|social worker|teacher|tutor|instructor|driver|warehouse|forklift|field technician|mechanic|electrician|director|vice president|vp|head of|chief|attorney|lawyer|accountant|cpa|financial analyst|investment|equity|stock|tax|people operations|human resources|hr|talent|payroll manager|(?:systems?|database|network|salesforce|it|cloud|security) administrator|(?:systems?|network|security) analyst)\b/i;

/** Titles that point to sales work, dropped before any further reading. */
export const SALES_TITLE = /\b(?:account executive|sales|business development|bdr|sdr|closer|inside sales|account manager|lead generation|telemarket|appointment setter|recruiter)\b/i;

/**
 * Seniority (Jen, 2026-11-04: the jobs coming in were too senior for him).
 * Management and leadership titles are always left out. Senior, lead,
 * principal, staff, and level III and up are left out unless Settings
 * lets "Senior" titles in (he did apply to a Senior Specialist role).
 */
export const MANAGEMENT_TITLE = /\b(?:manager|management|supervisor|superintendent|director|head|vp|vice president|chief|executive|officer|president|owner|founder|partner|principal|staff|architect|strategist|consultant)\b|\bteam lead\b/i;
export const SENIOR_TITLE = /\b(?:senior|sr|lead|iii|iv|v|level [3-5])\b/i;

export function seniorityFits(title: string, allowSenior = false): boolean {
  if (MANAGEMENT_TITLE.test(title)) return false;
  if (!allowSenior && SENIOR_TITLE.test(title.replace(/\./g, ""))) return false;
  return true;
}

/** Listings that are management in all but the title: direct reports, running a team, years of supervising. */
export const MANAGES_PEOPLE = /\b(?:direct reports|manage (?:a|the|our) team|people management|people leader|supervis(?:e|ing) (?:a |the )?(?:team|staff|agents|representatives)|lead(?:ing)? a team of|hire, train,? (?:and )?(?:manage|coach|develop)|performance reviews for (?:your|the) team|\d+\+? years (?:of )?(?:people |team )?(?:management|leadership|supervisory)(?: experience)?)\b/i;

export function titleFits(title: string, extra: string[] = [], allowSenior = false): boolean {
  if (SALES_TITLE.test(title)) return false;
  const own = extra.some((w) => w && title.toLowerCase().includes(w.toLowerCase()));
  if (!own && !seniorityFits(title, allowSenior)) return false;
  if (OTHER_WORK_TITLE.test(title) && !extra.some((w) => w && title.toLowerCase().includes(w.toLowerCase()))) return false;
  const t = title.toLowerCase();
  return [...TITLE_WORDS, ...extra.map((w) => w.toLowerCase())].some((w) => t.includes(w));
}

export function sourceUrl(s: Source): string {
  const t = encodeURIComponent(s.token.trim());
  switch (s.kind) {
    case "greenhouse":
      return `https://boards-api.greenhouse.io/v1/boards/${t}/jobs?content=true`;
    case "lever":
      return `https://api.lever.co/v0/postings/${t}?mode=json`;
    case "ashby":
      return `https://api.ashbyhq.com/posting-api/job-board/${t}?includeCompensation=true`;
    case "workable":
      return `https://apply.workable.com/api/v1/widget/accounts/${t}?details=true`;
    case "smartrecruiters":
      return `https://api.smartrecruiters.com/v1/companies/${t}/postings?limit=100`;
    case "recruitee":
      return `https://${t}.recruitee.com/api/offers/`;
    case "remotive":
      // "search:words" searches every category; anything else is a category.
      return s.token.startsWith("search:") ? `https://remotive.com/api/remote-jobs?search=${encodeURIComponent(s.token.slice(7).trim())}&limit=100` : `https://remotive.com/api/remote-jobs?category=${t}&limit=100`;
    case "himalayas":
      return `https://himalayas.app/jobs/api/search?q=${t}&country=US&sort=recent`;
    case "remoteok":
      return "https://remoteok.com/api";
    case "weworkremotely":
      return s.token === "remote-jobs" ? "https://weworkremotely.com/remote-jobs.rss" : `https://weworkremotely.com/categories/${t}.rss`;
    case "rss":
      return s.token.trim();
    case "workday": {
      // token is "host|tenant|site"; the list is a POST (discover.ts sends the body).
      const [host, tenant, site] = s.token.split("|");
      return `https://${host}/wday/cxs/${tenant}/${site}/jobs`;
    }
    case "bamboohr":
      return `https://${t}.bamboohr.com/careers/list`;
    case "breezy":
      return `https://${t}.breezy.hr/json`;
    case "jooble":
      // A POST to jooble.org/api/<key>; discover.ts adds the key and the body.
      return "https://jooble.org/api/";
    case "adzuna":
      // The app ID and key are added in discover.ts. Only the US, the last 30 days, "remote" in the search.
      return `https://api.adzuna.com/v1/api/jobs/us/search/1?results_per_page=50&max_days_old=30&sort_by=date&what=${encodeURIComponent(`remote ${s.token.trim()}`)}&content-type=application/json`;
    case "usajobs":
      // Remote jobs only, newest first. Needs the Authorization-Key and User-Agent headers (discover.ts).
      return `https://data.usajobs.gov/api/search?Keyword=${t}&RemoteIndicator=True&ResultsPerPage=100&SortField=opendate&SortDirection=desc`;
    case "jobicy":
      return `https://jobicy.com/api/v2/remote-jobs?count=50&geo=usa&tag=${t}`;
    case "workingnomads":
      return "https://www.workingnomads.com/api/exposed_jobs/";
    case "themuse":
      return `https://www.themuse.com/api/public/jobs?category=${t}&location=${encodeURIComponent("Flexible / Remote")}&page=0&descending=true`;
  }
}

/** RSS feeds are read as text; everything else is JSON. */
export function isFeed(kind: SourceKind): boolean {
  return kind === "weworkremotely" || kind === "rss";
}

/** One listing as every source is turned into. */
export interface Posting {
  sourceKind: SourceKind;
  sourceName: string;
  sourceId: string;
  title: string;
  employer: string;
  url: string;
  applyUrl?: string;
  location?: string;
  description: string;
  postedAt?: number;
  deadline?: string;
  /** Structured pay when the source gives it. Appended to the description so the scanner reads it too. */
  payLine?: string;
  /** The level the site itself gives the job ("Senior", "Mid-level", "GS-11"), when it gives one. */
  seniority?: string;
  /** The preset whose source found it, if any. */
  preset?: string;
}

/** HTML to readable text: block tags become line breaks, entities decoded, tags dropped. */
export function htmlToText(html: string): string {
  const decoded = html.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;|&#x27;/g, "'").replace(/&amp;/g, "&");
  return decoded
    .replace(/<(script|style)[\s\S]*?<\/\1>/gi, "")
    .replace(/<\s*(br|\/p|\/div|\/li|\/h\d|\/tr)\s*\/?>/gi, "\n")
    .replace(/<\s*li[^>]*>/gi, "\n• ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

type J = Record<string, unknown>;
const str = (x: unknown): string => (typeof x === "string" ? x : typeof x === "number" ? String(x) : "");
const obj = (x: unknown): J => (x && typeof x === "object" && !Array.isArray(x) ? (x as J) : {});
const arr = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);
const time = (x: unknown): number | undefined => {
  if (typeof x === "number") return x < 1e12 ? x * 1000 : x;
  if (typeof x === "string" && x) {
    const t = Date.parse(x);
    return Number.isFinite(t) ? t : undefined;
  }
  return undefined;
};

/** Read one source's JSON into postings. Unknown shapes give an empty list, never a throw. */
export function parseSource(source: Source, data: unknown): Posting[] {
  const base = { sourceKind: source.kind, sourceName: source.name, ...(source.preset ? { preset: source.preset } : {}) };
  const out: Posting[] = [];
  if (source.kind === "greenhouse") {
    for (const j of arr(obj(data).jobs).map(obj)) {
      out.push({
        ...base,
        sourceId: str(j.id),
        title: str(j.title),
        employer: str(j.company_name) || source.name,
        url: str(j.absolute_url),
        applyUrl: str(j.absolute_url) || undefined,
        location: str(obj(j.location).name) || undefined,
        description: htmlToText(str(j.content)),
        postedAt: time(j.first_published) ?? time(j.updated_at),
      });
    }
  } else if (source.kind === "lever") {
    for (const j of arr(data).map(obj)) {
      const cat = obj(j.categories);
      const lists = arr(j.lists).map(obj).map((l) => `${str(l.text)}\n${htmlToText(str(l.content))}`).join("\n\n");
      const sal = obj(j.salaryRange);
      out.push({
        ...base,
        sourceId: str(j.id),
        title: str(j.text),
        employer: source.name,
        url: str(j.hostedUrl),
        applyUrl: str(j.applyUrl) || undefined,
        location: [str(cat.location), str(j.workplaceType)].filter(Boolean).join(", ") || undefined,
        description: [str(j.descriptionPlain), lists, str(j.additionalPlain), str(cat.commitment)].filter(Boolean).join("\n\n"),
        postedAt: time(j.createdAt),
        payLine: sal.min ? `Pay range: $${str(sal.min)} to $${str(sal.max)} ${str(sal.currency)} per ${/hour|week|month|year/.exec(str(sal.interval))?.[0] ?? "year"}` : undefined,
      });
    }
  } else if (source.kind === "ashby") {
    for (const j of arr(obj(data).jobs).map(obj)) {
      const comp = obj(j.compensation);
      out.push({
        ...base,
        sourceId: str(j.id) || str(j.jobUrl),
        title: str(j.title),
        employer: source.name,
        url: str(j.jobUrl),
        applyUrl: str(j.applyUrl) || undefined,
        location: [str(j.location), j.isRemote ? "Remote" : ""].filter(Boolean).join(", ") || undefined,
        description: [str(j.descriptionPlain) || htmlToText(str(j.descriptionHtml)), str(j.employmentType)].filter(Boolean).join("\n\n"),
        postedAt: time(j.publishedAt),
        payLine: str(comp.compensationTierSummary) || str(comp.scrapeableCompensationSalarySummary) || undefined,
      });
    }
  } else if (source.kind === "remotive") {
    for (const j of arr(obj(data).jobs).map(obj)) {
      out.push({
        ...base,
        sourceId: str(j.id),
        title: str(j.title),
        employer: str(j.company_name),
        url: str(j.url),
        location: str(j.candidate_required_location) || undefined,
        description: [htmlToText(str(j.description)), str(j.job_type)].filter(Boolean).join("\n\n"),
        postedAt: time(j.publication_date),
        payLine: str(j.salary) ? `Salary: ${str(j.salary)}` : undefined,
      });
    }
  } else if (source.kind === "himalayas") {
    for (const j of arr(obj(data).jobs).map(obj)) {
      const min = Number(j.minSalary);
      const max = Number(j.maxSalary);
      const restrictions = arr(j.locationRestrictions).map((x) => (typeof x === "string" ? x : str(obj(x).name))).filter(Boolean);
      out.push({
        ...base,
        sourceId: str(j.guid) || str(j.applicationLink),
        title: str(j.title),
        employer: str(j.companyName),
        url: str(j.applicationLink) || str(j.guid),
        applyUrl: str(j.applicationLink) || undefined,
        location: restrictions.length ? restrictions.join(", ") : undefined,
        description: [htmlToText(str(j.description) || str(j.excerpt)), str(j.employmentType), restrictions.length ? `Location restrictions: ${restrictions.join(", ")}` : ""].filter(Boolean).join("\n\n"),
        postedAt: time(j.pubDate),
        deadline: j.expiryDate ? new Date(time(j.expiryDate) ?? 0).toISOString().slice(0, 10) : undefined,
        payLine: Number.isFinite(min) && min > 0 ? `Salary range: $${min}${Number.isFinite(max) && max > 0 ? ` to $${max}` : ""} ${str(j.currency) || "USD"} per year` : undefined,
        seniority: arr(j.seniority).map(str).join(", ") || str(j.seniority) || undefined,
      });
    }
  } else if (source.kind === "workable") {
    const d = obj(data);
    for (const j of arr(d.jobs).map(obj)) {
      out.push({
        ...base,
        sourceId: str(j.shortcode) || str(j.url),
        title: str(j.title),
        employer: str(d.name) || source.name,
        url: str(j.url) || str(j.shortlink),
        applyUrl: str(j.application_url) || undefined,
        location: [str(j.city), str(j.state), str(j.country), j.telecommuting ? "Remote" : ""].filter(Boolean).join(", ") || undefined,
        description: [htmlToText(str(j.description)), str(j.employment_type)].filter(Boolean).join("\n\n"),
        postedAt: time(j.published_on) ?? time(j.created_at),
      });
    }
  } else if (source.kind === "smartrecruiters") {
    for (const j of arr(obj(data).content).map(obj)) {
      const loc = obj(j.location);
      const id = str(j.id);
      // The list has no description; discover.ts fills it in for the few that fit.
      out.push({
        ...base,
        sourceId: id,
        title: str(j.name),
        employer: str(obj(j.company).name) || source.name,
        url: `https://jobs.smartrecruiters.com/${encodeURIComponent(source.token)}/${id}`,
        location: [str(loc.fullLocation) || [str(loc.city), str(loc.region), str(loc.country)].filter(Boolean).join(", "), loc.remote ? "Remote" : ""].filter(Boolean).join(", ") || undefined,
        description: [str(obj(j.typeOfEmployment).label), loc.remote ? "Remote" : ""].filter(Boolean).join("\n"),
        postedAt: time(j.releasedDate),
      });
    }
  } else if (source.kind === "recruitee") {
    for (const j of arr(obj(data).offers).map(obj)) {
      const sal = obj(j.salary);
      out.push({
        ...base,
        sourceId: str(j.id),
        title: str(j.title),
        employer: str(j.company_name) || source.name,
        url: str(j.careers_url),
        applyUrl: str(j.careers_apply_url) || undefined,
        location: [str(j.location), j.remote ? "Remote" : ""].filter(Boolean).join(", ") || undefined,
        description: [htmlToText(str(j.description)), htmlToText(str(j.requirements)), str(j.employment_type_code)].filter(Boolean).join("\n\n"),
        postedAt: time(j.published_at) ?? time(j.created_at),
        payLine: sal.min ? `Pay range: $${str(sal.min)} to $${str(sal.max)} ${str(sal.currency)} per ${/hour|week|month|year/.exec(str(sal.period))?.[0] ?? "year"}` : undefined,
      });
    }
  } else if (source.kind === "remoteok") {
    // The first item is the site's legal notice, not a job.
    for (const j of arr(data).map(obj).filter((x) => x.id && x.position)) {
      const min = Number(j.salary_min);
      const max = Number(j.salary_max);
      out.push({
        ...base,
        sourceId: str(j.id),
        title: str(j.position),
        employer: str(j.company),
        url: str(j.url) || `https://remoteok.com/remote-jobs/${str(j.id)}`,
        applyUrl: str(j.apply_url) || undefined,
        location: str(j.location) || undefined,
        description: [htmlToText(str(j.description)), arr(j.tags).map(str).join(", ")].filter(Boolean).join("\n\n"),
        postedAt: time(j.date) ?? time(j.epoch),
        payLine: Number.isFinite(min) && min > 0 ? `Salary range: $${min}${Number.isFinite(max) && max > 0 ? ` to $${max}` : ""} USD per year` : undefined,
      });
    }
  } else if (source.kind === "jobicy") {
    for (const j of arr(obj(data).jobs).map(obj)) {
      const min = Number(j.annualSalaryMin);
      const max = Number(j.annualSalaryMax);
      out.push({
        ...base,
        sourceId: str(j.id),
        title: htmlToText(str(j.jobTitle)),
        employer: str(j.companyName),
        url: str(j.url),
        location: str(j.jobGeo) || undefined,
        description: [htmlToText(str(j.jobDescription) || str(j.jobExcerpt)), arr(j.jobType).map(str).join(", ")].filter(Boolean).join("\n\n"),
        postedAt: time(j.pubDate),
        payLine: Number.isFinite(min) && min > 0 ? `Salary range: $${min}${Number.isFinite(max) && max > 0 ? ` to $${max}` : ""} ${str(j.salaryCurrency) || "USD"} per year` : undefined,
        seniority: str(j.jobLevel) || undefined,
      });
    }
  } else if (source.kind === "workingnomads") {
    for (const j of arr(data).map(obj)) {
      out.push({
        ...base,
        sourceId: str(j.url),
        title: str(j.title),
        employer: str(j.company_name),
        url: str(j.url),
        location: str(j.location) || undefined,
        description: [htmlToText(str(j.description)), str(j.category_name), str(j.tags)].filter(Boolean).join("\n\n"),
        postedAt: time(j.pub_date),
      });
    }
  } else if (source.kind === "themuse") {
    for (const j of arr(obj(data).results).map(obj)) {
      out.push({
        ...base,
        sourceId: str(j.id),
        title: str(j.name),
        employer: str(obj(j.company).name),
        url: str(obj(j.refs).landing_page),
        location: arr(j.locations).map((l) => str(obj(l).name)).filter(Boolean).join("; ") || undefined,
        description: htmlToText(str(j.contents)),
        postedAt: time(j.publication_date),
      });
    }
  } else if (source.kind === "weworkremotely") {
    for (const item of feedItems(typeof data === "string" ? data : "")) {
      // Titles read "Company: Job title".
      const i = item.title.indexOf(": ");
      out.push({
        ...base,
        sourceId: item.link,
        title: i > 0 ? item.title.slice(i + 2) : item.title,
        employer: i > 0 ? item.title.slice(0, i) : "",
        url: item.link,
        location: item.region || undefined,
        description: htmlToText(item.description),
        postedAt: time(item.pubDate),
      });
    }
  } else if (source.kind === "workday") {
    const [host, , site] = source.token.split("|");
    for (const j of arr(obj(data).jobPostings).map(obj)) {
      const path = str(j.externalPath);
      if (!path) continue;
      out.push({
        ...base,
        sourceId: path,
        title: str(j.title),
        employer: source.name,
        url: `https://${host}/${site}${path}`,
        location: str(j.locationsText) || undefined,
        // Filled in from the job's own page for the ones that fit (discover.ts).
        description: [str(j.locationsText), arr(j.bulletFields).map(str).join(", ")].filter(Boolean).join("\n"),
        postedAt: workdayPosted(str(j.postedOn)),
      });
    }
  } else if (source.kind === "bamboohr") {
    for (const j of arr(obj(data).result).map(obj)) {
      const loc = obj(j.location);
      const id = str(j.id);
      out.push({
        ...base,
        sourceId: id,
        title: str(j.jobOpeningName),
        employer: source.name,
        url: `https://${source.token}.bamboohr.com/careers/${id}`,
        location: [str(loc.city), str(loc.state), j.isRemote ? "Remote" : str(j.locationType) === "1" ? "Remote" : ""].filter(Boolean).join(", ") || undefined,
        description: [str(j.departmentLabel), str(j.employmentStatusLabel), j.isRemote ? "Remote" : ""].filter(Boolean).join("\n"),
      });
    }
  } else if (source.kind === "breezy") {
    for (const j of arr(data).map(obj)) {
      const loc = obj(j.location);
      out.push({
        ...base,
        sourceId: str(j.id) || str(j.friendly_id),
        title: str(j.name),
        employer: str(obj(j.company).name) || source.name,
        url: str(j.url),
        location: [str(loc.name), loc.is_remote ? "Remote" : ""].filter(Boolean).join(", ") || undefined,
        description: [htmlToText(str(j.description)), str(obj(j.type).name), loc.is_remote ? "Remote" : "", str(j.salary) ? `Pay: ${str(j.salary)}` : ""].filter(Boolean).join("\n\n"),
        postedAt: time(j.published_date),
      });
    }
  } else if (source.kind === "jooble") {
    for (const j of arr(obj(data).jobs).map(obj)) {
      const salary = str(j.salary);
      out.push({
        ...base,
        sourceId: str(j.id) || str(j.link),
        title: htmlToText(str(j.title)),
        employer: str(j.company),
        url: str(j.link),
        location: str(j.location) || undefined,
        description: [htmlToText(str(j.snippet)), str(j.type), str(j.source) ? `Found by Jooble on ${str(j.source)}` : ""].filter(Boolean).join("\n\n"),
        postedAt: time(j.updated),
        payLine: salary ? `Pay: ${salary}` : undefined,
      });
    }
  } else if (source.kind === "adzuna") {
    for (const j of arr(obj(data).results).map(obj)) {
      const min = Number(j.salary_min);
      const max = Number(j.salary_max);
      // Adzuna fills in an estimate when the employer gave no pay; only stated pay counts.
      const stated = String(j.salary_is_predicted) === "0" && Number.isFinite(min) && min > 0;
      out.push({
        ...base,
        sourceId: str(j.id),
        title: htmlToText(str(j.title)),
        employer: str(obj(j.company).display_name),
        url: str(j.redirect_url),
        location: str(obj(j.location).display_name) || undefined,
        description: [htmlToText(str(j.description)), str(j.contract_time).replace("_", " "), str(j.contract_type)].filter(Boolean).join("\n\n"),
        postedAt: time(j.created),
        payLine: stated ? `Salary range: $${min}${Number.isFinite(max) && max > min ? ` to $${max}` : ""} ${min < 1000 ? "per hour" : "per year"}` : undefined,
      });
    }
  } else if (source.kind === "usajobs") {
    const items = arr(obj(obj(data).SearchResult).SearchResultItems).map((x) => obj(obj(x).MatchedObjectDescriptor));
    for (const j of items) {
      const pay = obj(arr(j.PositionRemuneration)[0]);
      const unit = str(pay.RateIntervalCode) === "PH" ? "hour" : str(pay.RateIntervalCode) === "PA" ? "year" : "";
      const details = obj(obj(j.UserArea).Details);
      const grade = str(details.LowGrade) ? `${str(obj(arr(j.JobGrade)[0]).Code) || "GS"}-${str(details.LowGrade)}` : "";
      const schedule = arr(j.PositionSchedule).map((x) => str(obj(x).Name)).filter(Boolean).join(", ");
      out.push({
        ...base,
        sourceId: str(j.PositionID) || str(j.PositionURI),
        title: str(j.PositionTitle),
        employer: [str(j.OrganizationName), str(j.DepartmentName)].filter(Boolean).filter((x, i, a) => a.indexOf(x) === i).join(", "),
        url: str(j.PositionURI),
        applyUrl: str(arr(j.ApplyURI)[0]) || undefined,
        location: str(j.PositionLocationDisplay) || undefined,
        description: [str(details.JobSummary), arr(details.MajorDuties).map(str).join("\n"), str(j.QualificationSummary), schedule ? `Schedule: ${schedule}` : "", details.TeleworkEligible ? "Telework eligible" : "", str(details.RemoteIndicator) === "true" || details.RemoteIndicator === true ? "Remote job" : ""].filter(Boolean).join("\n\n"),
        postedAt: time(j.PublicationStartDate),
        deadline: str(j.ApplicationCloseDate).slice(0, 10) || undefined,
        payLine: unit && Number(pay.MinimumRange) > 0 ? `Base pay range: $${Number(pay.MinimumRange)} to $${Number(pay.MaximumRange)} per ${unit}` : undefined,
        seniority: grade || undefined,
      });
    }
  } else if (source.kind === "rss") {
    for (const item of feedItems(typeof data === "string" ? data : "")) {
      // Feeds write titles as "Company: Title", "Title at Company", or just the title.
      const colon = item.title.indexOf(": ");
      const at = / at ([^,]+)$/.exec(item.title);
      out.push({
        ...base,
        sourceId: item.link,
        title: colon > 0 ? item.title.slice(colon + 2) : at ? item.title.slice(0, at.index) : item.title,
        employer: colon > 0 ? item.title.slice(0, colon) : at ? at[1] : "",
        url: item.link,
        location: item.region || undefined,
        description: htmlToText(item.description),
        postedAt: time(item.pubDate),
      });
    }
  }
  return out.filter((p) => p.title && p.url);
}

/** RSS items: title, link, date, description, and the region We Work Remotely adds. */
export function feedItems(xml: string): { title: string; link: string; pubDate: string; description: string; region: string }[] {
  const unwrap = (x: string | undefined) => (x ?? "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
  const tag = (block: string, name: string) => unwrap(new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i").exec(block)?.[1]);
  const out: { title: string; link: string; pubDate: string; description: string; region: string }[] = [];
  for (const m of xml.matchAll(/<item\b[^>]*>([\s\S]*?)<\/item>/gi)) {
    const b = m[1];
    out.push({ title: htmlToText(tag(b, "title")), link: tag(b, "link") || tag(b, "guid"), pubDate: tag(b, "pubDate"), description: tag(b, "description"), region: htmlToText(tag(b, "region")) });
  }
  return out;
}

/** A US-friendly location line, or one with no location limit. Postings limited to other countries are dropped. */
export function usFriendly(location: string | undefined): boolean {
  if (!location) return true;
  const l = location.toLowerCase();
  // Anything naming the US (or anywhere) is fine; "remote" alone says nothing about the country.
  if (/\b(?:us|usa|u\.s\.a?\.?|united states|america|americas|north america|worldwide|anywhere|global)\b/.test(l)) return true;
  return !/\b(?:canada|uk|united kingdom|england|scotland|ireland|europe|eu|emea|germany|france|spain|portugal|italy|netherlands|poland|romania|ukraine|india|philippines|pakistan|bangladesh|nigeria|kenya|south africa|egypt|latam|latin america|apac|asia|australia|new zealand|brazil|mexico|argentina|colombia|chile|peru|japan|singapore|israel|turkey|vietnam|indonesia|malaysia)\b/.test(l);
}

/** Words a listing page shows once the job is gone. */
const CLOSED_WORDS = /\b(?:no longer (?:accepting applications|available|open)|position has been filled|this job (?:has )?(?:expired|closed)|job (?:is )?no longer (?:available|posted)|the job you are looking for (?:is no longer|was not found)|page (?:you requested )?(?:could not be|was not) found|posting (?:has been )?(?:closed|removed))\b/i;

/**
 * Whether a recheck says the job is still open. A 404 or 410, or a page
 * that says it's gone, is closed. Anything else that answers is open as far
 * as can be told; a page that won't answer stays unknown.
 */
export function openFromPage(status: number, body: string): "yes" | "no" | "unknown" {
  if (status === 404 || status === 410) return "no";
  if (status >= 200 && status < 300) return CLOSED_WORDS.test(htmlToText(body).slice(0, 20000)) ? "no" : "yes";
  return "unknown";
}

/** One from each list in turn until the limit: variety over volume. */
export function takeInTurns<T>(lists: T[][], limit: number): T[] {
  const out: T[] = [];
  for (let i = 0; out.length < limit; i++) {
    let any = false;
    for (const l of lists) {
      if (i < l.length) {
        any = true;
        out.push(l[i]);
        if (out.length >= limit) break;
      }
    }
    if (!any) break;
  }
  return out;
}

/** Workday says "Posted Today", "Posted Yesterday", "Posted 3 Days Ago", or "Posted 30+ Days Ago". */
export function workdayPosted(text: string, now = Date.now()): number | undefined {
  const t = text.toLowerCase();
  if (t.includes("today")) return now;
  if (t.includes("yesterday")) return now - 86400000;
  const m = /(\d+)\+?\s*days?/.exec(t);
  return m ? now - Number(m[1]) * 86400000 : undefined;
}

// ---------- The employer's own posting (2026-11-24) ----------

/**
 * Jen's catch: a job board's copy said "United States only" and the board
 * is remote only, but the employer's own Workday posting listed ten office
 * cities and never said remote. So a found job whose apply link is on a
 * board the Lookout can read is followed to the employer's own posting,
 * and what that says wins (discover.ts readEmployerPosting).
 */
export interface PostingRef {
  kind: SourceKind;
  token: string;
  /** The posting's id, shortcode, slug, or (Workday) its path. */
  id: string;
}

/** The employer's own posting behind a link, when it's on a board the Lookout can read. */
export function postingFromUrl(input: string): PostingRef | null {
  let u: URL;
  try {
    u = new URL(/^https?:\/\//i.test(input.trim()) ? input.trim() : `https://${input.trim()}`);
  } catch {
    return null;
  }
  const host = u.hostname.toLowerCase().replace(/^www\./, "");
  const seg = u.pathname.split("/").filter(Boolean).map((x) => decodeURIComponent(x));
  const ok = (t: string) => /^[a-z0-9][a-z0-9._-]{0,79}$/i.test(t);
  if ((host === "boards.greenhouse.io" || host === "job-boards.greenhouse.io") && seg[0] && seg[1] === "jobs" && /^\d+$/.test(seg[2] ?? "") && ok(seg[0])) return { kind: "greenhouse", token: seg[0].toLowerCase(), id: seg[2] };
  if (host === "boards-api.greenhouse.io" && seg[2] && seg[3] === "jobs" && /^\d+$/.test(seg[4] ?? "")) return { kind: "greenhouse", token: seg[2].toLowerCase(), id: seg[4] };
  const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (host === "jobs.lever.co" && seg[0] && uuid.test(seg[1] ?? "") && ok(seg[0])) return { kind: "lever", token: seg[0], id: seg[1] };
  if (host === "jobs.ashbyhq.com" && seg[0] && uuid.test(seg[1] ?? "") && ok(seg[0])) return { kind: "ashby", token: seg[0], id: seg[1] };
  if (host === "apply.workable.com" && seg[0] && seg[1] === "j" && seg[2] && ok(seg[0]) && ok(seg[2])) return { kind: "workable", token: seg[0], id: seg[2] };
  if ((host === "jobs.smartrecruiters.com" || host === "careers.smartrecruiters.com") && seg[0] && /^\d+/.test(seg[1] ?? "") && ok(seg[0])) return { kind: "smartrecruiters", token: seg[0], id: /^\d+/.exec(seg[1])![0] };
  const wd = /^([a-z0-9-]+)\.(wd\d+)\.myworkdayjobs\.com$/.exec(host);
  if (wd) {
    const i = seg.findIndex((x) => x === "job");
    const site = seg.slice(0, i).find((x) => !/^[a-z]{2}-[a-z]{2}$/i.test(x));
    if (i > 0 && site && seg[i + 1] && ok(site)) return { kind: "workday", token: `${host}|${wd[1]}|${site}`, id: `/${seg.slice(i).map(encodeURIComponent).join("/")}` };
  }
  const bamboo = /^([a-z0-9-]+)\.bamboohr\.com$/.exec(host);
  if (bamboo && bamboo[1] !== "www" && seg[0] === "careers" && /^\d+$/.test(seg[1] ?? "")) return { kind: "bamboohr", token: bamboo[1], id: seg[1] };
  const rec = /^([a-z0-9-]+)\.recruitee\.com$/.exec(host);
  if (rec && rec[1] !== "www" && seg[0] === "o" && seg[1] && ok(seg[1])) return { kind: "recruitee", token: rec[1], id: seg[1] };
  return null;
}

/** Where to read that posting. Ashby has no single-posting call, so its whole board is read and the one job picked out. */
export function postingUrl(ref: PostingRef): string {
  const t = encodeURIComponent(ref.token);
  const id = encodeURIComponent(ref.id);
  switch (ref.kind) {
    case "greenhouse":
      return `https://boards-api.greenhouse.io/v1/boards/${t}/jobs/${id}`;
    case "lever":
      return `https://api.lever.co/v0/postings/${t}/${id}`;
    case "ashby":
      return `https://api.ashbyhq.com/posting-api/job-board/${t}?includeCompensation=true`;
    case "workable":
      return `https://apply.workable.com/api/v2/accounts/${t}/jobs/${id}`;
    case "smartrecruiters":
      return `https://api.smartrecruiters.com/v1/companies/${t}/postings/${id}`;
    case "workday": {
      const [host, tenant, site] = ref.token.split("|");
      return `https://${host}/wday/cxs/${tenant}/${site}${ref.id}`;
    }
    case "bamboohr":
      return `https://${t}.bamboohr.com/careers/${id}/detail`;
    case "recruitee":
      return `https://${t}.recruitee.com/api/offers/${id}`;
    default:
      return "";
  }
}

export interface EmployerPosting {
  title: string;
  description: string;
  /** Every location the employer lists, as written. */
  locations: string[];
  /** The employer's own word for it ("Remote", "Hybrid", "On-Site"), when the board has such a field. */
  remoteType?: string;
}

/** The employer's posting as each board returns it. Null when the answer isn't a posting. */
export function parseEmployerPosting(ref: PostingRef, data: unknown): EmployerPosting | null {
  const d = obj(data);
  const list = (xs: unknown[]) => xs.map(str).map((x) => x.trim()).filter(Boolean);
  if (ref.kind === "greenhouse") {
    if (!str(d.title)) return null;
    const offices = arr(d.offices).map(obj).map((o) => str(o.location) || str(o.name));
    return { title: str(d.title), description: htmlToText(str(d.content)), locations: [...new Set(list([str(obj(d.location).name), ...offices]))] };
  }
  if (ref.kind === "lever") {
    if (!str(d.text)) return null;
    const cat = obj(d.categories);
    const lists = arr(d.lists).map(obj).map((l) => `${str(l.text)}\n${htmlToText(str(l.content))}`).join("\n\n");
    return { title: str(d.text), description: [str(d.descriptionPlain), lists, str(d.additionalPlain)].filter(Boolean).join("\n\n"), locations: [...new Set(list([str(cat.location), ...arr(cat.allLocations)]))], remoteType: str(d.workplaceType) || undefined };
  }
  if (ref.kind === "ashby") {
    const j = arr(d.jobs).map(obj).find((x) => str(x.id) === ref.id || str(x.jobUrl).includes(ref.id));
    if (!j) return null;
    return { title: str(j.title), description: str(j.descriptionPlain) || htmlToText(str(j.descriptionHtml)), locations: [...new Set(list([str(j.location), ...arr(j.secondaryLocations).map((x) => str(obj(x).location))]))], remoteType: j.isRemote === true ? "Remote" : j.isRemote === false ? "Not marked remote" : undefined };
  }
  if (ref.kind === "workday") {
    const j = obj(d.jobPostingInfo);
    if (!str(j.title)) return null;
    return { title: str(j.title), description: [htmlToText(str(j.jobDescription)), str(j.timeType)].filter(Boolean).join("\n\n"), locations: [...new Set(list([str(j.location), ...arr(j.additionalLocations)]))], remoteType: str(j.remoteType) || undefined };
  }
  if (ref.kind === "workable") {
    if (!str(d.title)) return null;
    const loc = obj(d.location);
    const where = [str(loc.city), str(loc.region), str(loc.country)].filter(Boolean).join(", ");
    const wp = str(d.workplace);
    return { title: str(d.title), description: [htmlToText(str(d.description)), htmlToText(str(d.requirements)), htmlToText(str(d.benefits))].filter(Boolean).join("\n\n"), locations: [...new Set(list([where, ...arr(d.locations).map((x) => { const o = obj(x); return [str(o.city), str(o.region), str(o.country)].filter(Boolean).join(", "); })]))], remoteType: wp ? wp.replace("_", " ") : d.telecommuting === true ? "Remote" : undefined };
  }
  if (ref.kind === "smartrecruiters") {
    if (!str(d.name)) return null;
    const loc = obj(d.location);
    const sections = obj(obj(d.jobAd).sections);
    const text = Object.values(sections).map((x) => htmlToText(str(obj(x).text))).filter(Boolean).join("\n\n");
    return { title: str(d.name), description: text, locations: list([str(loc.fullLocation) || [str(loc.city), str(loc.region), str(loc.country)].filter(Boolean).join(", ")]), remoteType: loc.remote === true ? "Remote" : loc.remote === false ? "Not marked remote" : undefined };
  }
  if (ref.kind === "bamboohr") {
    const j = obj(obj(d.result).jobOpening);
    if (!str(j.jobOpeningName)) return null;
    const loc = obj(j.location);
    return { title: str(j.jobOpeningName), description: htmlToText(str(j.description)), locations: list([[str(loc.city), str(loc.state), str(loc.country)].filter(Boolean).join(", ")]), remoteType: j.isRemote === true || str(j.locationType) === "1" ? "Remote" : str(j.locationType) === "2" ? "Hybrid" : undefined };
  }
  if (ref.kind === "recruitee") {
    const j = obj(d.offer);
    if (!str(j.title)) return null;
    return { title: str(j.title), description: [htmlToText(str(j.description)), htmlToText(str(j.requirements))].filter(Boolean).join("\n\n"), locations: list([str(j.location)]), remoteType: j.remote === true ? "Remote" : undefined };
  }
  return null;
}
