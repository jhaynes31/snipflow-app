/**
 * Browser smoke test for the local rig (scripts/test/rig.sh up). Opens every
 * page, signs in, makes a script in each format with the stand-in AI, saves
 * it, and checks the saved list. Fails loudly on crashes, old brand words,
 * or missing text. Screenshots land in .run/shots.
 *
 *   node scripts/test/smoke.mjs
 */
import { createRequire } from "node:module";
import { mkdirSync, rmSync, readdirSync, statSync } from "node:fs";
import { execFileSync } from "node:child_process";
const require = createRequire(import.meta.url);
function loadPlaywright() {
  for (const spec of ["playwright", "/opt/node-tools/node_modules/playwright", "playwright-core"]) {
    try {
      return { pw: require(spec), core: spec === "playwright-core" };
    } catch {
      /* next */
    }
  }
  throw new Error("Playwright is not installed");
}
const { pw, core } = loadPlaywright();
const base = process.env.BASE || "http://127.0.0.1:3000";
const password = process.env.ADMIN_PASSWORD || "smoke-pass-123";
const shots = process.env.SHOTS || new URL("../../.run/shots", import.meta.url).pathname;
mkdirSync(shots, { recursive: true });
const browser = await pw.chromium.launch(core ? { executablePath: process.env.PW_CHROMIUM || "/opt/pw-browsers/chromium" } : {});
const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const problems = [];
page.on("pageerror", (e) => problems.push(`page error on ${page.url()}: ${e.message.slice(0, 160)}`));
page.on("response", (r) => {
  if (r.status() >= 400 && !r.url().endsWith("/nope-404")) problems.push(`${r.status()} ${r.url()}`);
});
const OLD_WORDS = ["Something went wrong", "Financial DM", "tavern", "Tavern", "Quest Board", "Guild", "Roll for", "bartender", "loot", "Loot", "armor", "Armor", "dice", "adventurer", "Summon"];
let failures = 0;
const report = (name, ok, note = "") => {
  if (!ok) failures += 1;
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${note ? " · " + note : ""}`);
};
async function check(path, name, mustHave = []) {
  await page.goto(base + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(300);
  const text = await page.innerText("body");
  const bad = OLD_WORDS.filter((w) => text.includes(w));
  const missing = mustHave.filter((w) => !text.toLowerCase().includes(w.toLowerCase()));
  await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
  report(path, bad.length === 0 && missing.length === 0, [bad.length ? `old words ${JSON.stringify(bad)}` : "", missing.length ? `missing ${JSON.stringify(missing)}` : ""].filter(Boolean).join(" "));
}

// Public pages and sign in.
await check("/", "landing", ["John Haynes", "Money, Broken Down", "TikTok", "YouTube", "LinkedIn", "Money Check-Up"]);
await check("/login", "login", ["Sign in"]);
await page.fill('input[type="password"]', password);
await page.click('button[type="submit"]');
await page.waitForURL(/\/admin/, { timeout: 20000 }).catch(() => report("login", false, "no redirect to /admin"));
await check("/admin", "home", ["John", "Quick actions", "Plan my week"]);

// The script tool: pillar pick, topic, pain point, each format.
await check("/admin/forge?tab=script&view=forge", "forge-script", ["Pick a topic", "Set the tone", "Format, series, and length"]);
await page.click('[data-pillar="paychecks"]');
await page.click("text=Pick 3 topics");
await page.waitForSelector('[data-pillar-picker] ~ div button, section button:has-text("🏷️")', { timeout: 10000 });
await page.waitForTimeout(500);
const topicButtons = page.locator('button:has-text("🏷️")');
report("topics from one pillar", (await topicButtons.count()) === 3, `${await topicButtons.count()} topics`);
await topicButtons.first().click();
await page.waitForTimeout(300);
const painChip = page.locator('button:has-text("“")').first();
await painChip.click();
async function makeScript(format, expectText, name) {
  await page.click(`[data-format="${format}"]`);
  await page.click("[data-make-script]");
  await page.waitForSelector("[data-script-result]", { timeout: 30000 });
  await page.waitForTimeout(300);
  const text = await page.innerText("[data-script-result]");
  const full = await page.innerText("[data-full-script-text]");
  const hook = await page.locator("[data-hook-option]").first().innerText();
  // The one block John reads must carry everything in order: hook, opener, body, sign off.
  const ordered = full.indexOf("I'm John, let's break this down.") > 0 && full.indexOf("I'm John, let's break this down.") < full.indexOf("That's money, broken down. See you tomorrow.") && full.endsWith("That's money, broken down. See you tomorrow.");
  const has = ["I'm John, let's break this down.", "That's money, broken down. See you tomorrow.", "⏱", ...expectText].filter((w) => !text.includes(w));
  if (!ordered) has.push("full script out of order");
  if (!full.startsWith(hook.split("\n").pop().trim().slice(0, 20))) has.push("full script does not start with the chosen hook");
  await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true });
  report(`script · ${format}`, has.length === 0, has.length ? `missing ${JSON.stringify(has)}` : "");
}
await makeScript("talking", ["Gross", "Money Stuff Nobody Told You", "Talking to camera"], "script-talking");
await page.click("[data-regen-hooks]");
await page.waitForTimeout(800);
report("regenerate hooks", (await page.locator("[data-hook-option]").count()) === 3);
await page.click("[data-save-script]");
await page.waitForTimeout(800);
report("save script", (await page.innerText("[data-save-script]")).includes("Saved"));
await makeScript("overlay", ["On screen", "Social Security: 6.2%", "On screen with voiceover"], "script-overlay");
await page.click('[data-series="ask_john"]');
await page.fill("[data-viewer-question]", "Why is my first check so small?");
await makeScript("freeflow", ["Free flowing", "Ask John", "(target)"], "script-freeflow");
await page.click("[data-save-script]");
await page.waitForTimeout(800);

// Saved list shows the formats and the run time.
await check("/admin/forge?tab=script&view=saved", "saved-scripts", ["Talking to camera", "Free flowing", "⏱"]);

// The carousel tool: series, make, follow slide, export every slide as a crisp 1080 PNG.
await check("/admin/forge?tab=carousel&view=forge", "forge-carousel", ["Carousels", "Series"]);
await page.click('[data-pillar="paychecks"]');
await page.click("text=Pick 3 topics");
await page.waitForTimeout(600);
await page.locator('button:has-text("🏷️")').first().click();
await page.waitForTimeout(300);
await page.locator('button:has-text("“")').first().click();
await page.click('[data-series="myth_or_math"]');
await page.click("[data-make-carousel]");
await page.waitForSelector("[data-carousel-result]", { timeout: 30000 });
await page.waitForTimeout(500);
{
  const text = await page.innerText("[data-carousel-result]");
  const slides = await page.locator("[data-slide-index]").count();
  const marks = await page.locator("[data-carousel-result] [data-name-mark]").count();
  const lower = text.toLowerCase();
  const need = ["Myth or Math", "Follow for more", "@johnhaynesmoney", "1080 × 1080", "TikTok caption", "YouTube title"].filter((w) => !lower.includes(w.toLowerCase()));
  await page.screenshot({ path: `${shots}/carousel-result.png`, fullPage: true });
  // Every slide shows the name mark twice: once on screen and once on the export stage.
  report("carousel made", need.length === 0 && slides >= 5 && marks === slides * 2, `${slides} slides, ${marks} name marks${need.length ? ", missing " + JSON.stringify(need) : ""}`);
  const zipDir = `${shots}/zip`;
  rmSync(zipDir, { recursive: true, force: true });
  mkdirSync(zipDir, { recursive: true });
  const [download] = await Promise.all([page.waitForEvent("download", { timeout: 60000 }), page.click("[data-export-zip]")]);
  const zipPath = `${zipDir}/${download.suggestedFilename()}`;
  await download.saveAs(zipPath);
  let sizes = [];
  try {
    execFileSync("unzip", ["-o", "-q", zipPath, "-d", zipDir]);
    const pngs = readdirSync(zipDir).filter((f) => f.endsWith(".png")).sort();
    sizes = pngs.map((f) => execFileSync("identify", ["-format", "%wx%h", `${zipDir}/${f}`]).toString().trim());
    const bytes = pngs.map((f) => statSync(`${zipDir}/${f}`).size);
    report("zip of 1080 PNGs", pngs.length === slides && sizes.every((z) => z === "1080x1080") && bytes.every((b) => b > 20000), `${pngs.length} files ${[...new Set(sizes)].join(",")} · smallest ${Math.min(...bytes)} bytes`);
  } catch (e) {
    report("zip of 1080 PNGs", false, String(e.message).slice(0, 120));
  }
  await page.click("[data-save-carousel]");
  await page.waitForTimeout(800);
  report("save carousel", (await page.innerText("[data-save-carousel]")).includes("Saved"));
}
await check("/admin/forge?tab=carousel&view=saved", "saved-carousels", ["Myth or Math", "saved carousel"]);
// The Week Planner: plan a week, write one day, film from the queue, post from the kit.
await check("/admin/planner?week=2026-03-02", "planner-empty", ["Week Planner", "Plan this week", "Mar 2 to Mar 8, 2026"]);
page.once("dialog", (d) => d.accept());
await page.click("[data-plan-week]");
await page.waitForSelector("[data-review-grid]", { timeout: 60000 });
await page.waitForFunction(() => !document.querySelector("[data-plan-week]")?.textContent?.includes("Planning"), null, { timeout: 60000 });
await page.waitForTimeout(500);
{
  const videos = await page.locator('[data-plan-item][data-kind="video"]').count();
  const carousels = await page.locator('[data-plan-item][data-kind="carousel"]').count();
  const summary = await page.innerText("[data-week-summary]");
  await page.screenshot({ path: `${shots}/planner-grid.png`, fullPage: true });
  report("week planned", videos === 70 && carousels === 14 && summary.includes("70 videos"), `${videos} videos, ${carousels} carousels`);
  let dup = 0;
  for (let d = 0; d < 7; d++) {
    const topics = await page.locator(`[data-day-card="${d}"] [data-plan-item] button > div:first-child > span:nth-child(2)`).allInnerTexts();
    if (new Set(topics).size !== topics.length) dup += 1;
  }
  report("no topic twice in a day", dup === 0, dup ? `${dup} days with a repeat` : "");
  await page.locator('[data-day-card="0"] [data-plan-item][data-kind="video"] > button').first().click();
  await page.click("[data-make-item]");
  await page.waitForSelector("[data-item-script]", { timeout: 60000 });
  const ed = await page.innerText("[data-item-editor]");
  report("script written from the plan", ["Hook:", "⏱", "Rewrite the script", "TikTok caption"].every((w) => ed.toUpperCase().includes(w.toUpperCase())));
  const before = await page.locator('[data-day-card="0"] [data-plan-item]').first().innerText();
  page.once("dialog", (d) => d.accept());
  await page.click("[data-swap-item]");
  await page.waitForTimeout(1500);
  const after = await page.locator('[data-day-card="0"] [data-plan-item]').first().innerText();
  report("swap topic", before.split("\n")[1] !== after.split("\n")[1] && after.includes("no script yet"), `${before.split("\n")[1]} → ${after.split("\n")[1]}`);
  await page.locator('[data-day-card="0"] [data-plan-item][data-kind="carousel"] > button').first().click();
  await page.click("[data-make-item]");
  await page.waitForSelector("[data-item-carousel]", { timeout: 60000 });
  report("carousel made from the plan", (await page.innerText("[data-item-carousel]")).includes("slides"));
  await page.click('[data-write-day="1"]');
  await page.waitForFunction(() => document.querySelector('[data-day-card="1"]')?.textContent?.includes("all written"), null, { timeout: 180000 });
  report("a whole day written", true);
}
await check("/admin/planner?week=2026-03-02&view=film&day=1", "planner-film", ["Filming queue", "Shirt 1", "Shirt 4", "Talking to camera", "Start the prompter queue (10)"]);
{
  const groups = await page.locator("[data-queue-group]").count();
  report("queue grouped by format", groups === 3 && (await page.locator("[data-queue-item]").count()) === 10, `${groups} groups`);
  await page.click("[data-start-queue]");
  await page.waitForTimeout(1500);
  const prompterOpen = (await page.locator("text=1 of 10").count()) > 0;
  await page.screenshot({ path: `${shots}/planner-prompter.png` });
  report("prompter queue opens", prompterOpen);
  await page.goto(base + "/admin/planner?week=2026-03-02&view=film&day=1", { waitUntil: "networkidle" });
  await page.locator("[data-mark-filmed]").first().click();
  await page.waitForTimeout(800);
  report("mark filmed", (await page.locator('[data-status="filmed"]').count()) >= 1);
}
await check("/admin/planner?week=2026-03-02&view=post&day=1", "planner-post", ["YouTube description", "Education, not personal financial advice", "Posted to TikTok"]);
{
  await page.locator("[data-post-status]").first().selectOption("posted_tiktok");
  await page.waitForTimeout(800);
  await page.goto(base + "/admin/planner?week=2026-03-02&view=post&day=1", { waitUntil: "networkidle" });
  report("status saved", (await page.locator("[data-post-status]").first().inputValue()) === "posted_tiktok");
}
await check("/admin/how-to?topic=plan-week", "howto-plan", ["Planning a week"]);

await check("/admin/forge?tab=card&view=forge", "forge-card", ["Social cards"]);
await check("/admin/forge?tab=broll&view=forge", "forge-broll", ["B roll"]);
await check("/admin/studio", "studio", ["Studio"]);
await check("/admin/leads", "leads", ["lead"]);
await check("/admin/quizzes", "quizzes", ["Money Check-Up"]);
await check("/admin/how-to", "howto", ["How To"]);
await check("/admin/how-to?topic=content-scripts", "howto-topic", ["I'm John"]);
await check("/admin/settings", "settings", ["Brand"]);
await check("/admin/settings?view=brand", "settings-brand", ["johnhaynesmoney"]);
await check("/admin/settings?view=email", "settings-email");
// The Money Check-Up, start to guide. The lead form takes a throwaway-looking but real-domain address.
const page2 = await browser.newPage({ viewport: { width: 420, height: 900 } });
page2.on("pageerror", (e) => problems.push(`page error on ${page2.url()}: ${e.message.slice(0, 160)}`));
async function fillLead(p) {
  await p.waitForSelector("[role=dialog]", { timeout: 10000 });
  await p.fill("[role=dialog] input[type=text]", "Smoke Tester");
  await p.fill("[role=dialog] input[type=email]", "smoke.tester@gmail.com");
  await p.fill("[role=dialog] input[type=tel]", "(316) 262-4100");
  await p.selectOption("[data-found-via]", "tiktok");
  await p.click("[role=dialog] button[type=submit]");
}
{
  await page2.goto(base + "/wealth-check", { waitUntil: "networkidle" });
  let text = await page2.innerText("body");
  report("/wealth-check intro", OLD_WORDS.every((w) => !text.includes(w)) && text.includes("Money Check-Up") && text.includes("Start the check-up"));
  await page2.click("[data-start]");
  for (let i = 0; i < 10; i++) {
    await page2.waitForSelector("[data-option]", { timeout: 10000 });
    await page2.locator("[data-option]").nth(i % 4).click();
    await page2.click("[data-next]");
    await page2.waitForTimeout(250);
  }
  await page2.waitForSelector("[data-results]", { timeout: 10000 });
  text = await page2.innerText("[data-results]");
  await page2.screenshot({ path: `${shots}/money-results.png`, fullPage: true });
  report("money results", ["your five areas", "your first move", "get my free guide"].every((w) => text.toLowerCase().includes(w)) && OLD_WORDS.every((w) => !text.includes(w)), (await page2.innerText("[data-tier]")).trim());
  await page2.click("[data-get-guide]");
  await fillLead(page2);
  await page2.waitForSelector("[data-guide-reveal]", { timeout: 20000 });
  const guideId = await page2.getAttribute("[data-guide-reveal]", "data-guide-reveal");
  await page2.screenshot({ path: `${shots}/money-guide.png`, fullPage: true });
  report("money guide after lead", (await page2.innerText("[data-guide-reveal]")).includes("Download the PDF"), guideId);
  const pdf = await page2.request.get(base + `/guides/${guideId}.pdf`);
  report("guide PDF is served", pdf.ok() && (pdf.headers()["content-type"] || "").includes("pdf"), String(pdf.status()));
  await page2.goto(base + `/guides/${guideId}`, { waitUntil: "networkidle" });
  text = await page2.innerText("body");
  await page2.screenshot({ path: `${shots}/guide-page.png`, fullPage: true });
  report("guide page", text.includes("John says") && text.toLowerCase().includes("free guide") && OLD_WORDS.every((w) => !text.includes(w)));
}
// The Life Insurance Check, start to guide.
{
  await page2.goto(base + "/quiz", { waitUntil: "networkidle" });
  let text = await page2.innerText("body");
  report("/quiz intro", OLD_WORDS.every((w) => !text.includes(w)) && text.includes("Life Insurance Check"));
  await page2.click("[data-start]");
  await page2.waitForSelector("[data-dependents]");
  await page2.click('[data-dependent="partner"]');
  await page2.click('[data-dependent="kids"]');
  await page2.click('[data-youngest="5_12"]');
  await page2.click("[data-dependents] [data-next]");
  const picks = ["25 to 34", "75_100", "200_300", "10_25", "some", "2x", "100_250"];
  for (const id of picks) {
    await page2.waitForSelector("[data-option]", { timeout: 10000 });
    await page2.click(`[data-option="${id}"]`);
    await page2.click("[data-next]");
    await page2.waitForTimeout(250);
  }
  await page2.waitForSelector("[data-results]", { timeout: 10000 });
  text = await page2.innerText("[data-results]");
  await page2.screenshot({ path: `${shots}/life-results.png`, fullPage: true });
  // Partner and one child (5 to 12), $87,500 income for 10 years, $250,000 mortgage, $17,500 debts, $25,000 education, $15,000 final expenses: need $1,182,500; coverage 2× salary plus $175,000 = $350,000; gap $832,500.
  report("life results", text.includes("Some coverage") && text.includes("about $1,180,000") && text.includes("about $830,000") && text.includes("DIME") && OLD_WORDS.every((w) => !text.includes(w)), (await page2.innerText("[data-gap]")).trim());
  await page2.click("[data-get-guide]");
  await fillLead(page2);
  await page2.waitForSelector("[data-guide-reveal]", { timeout: 20000 });
  report("life guide after lead", (await page2.getAttribute("[data-guide-reveal]", "data-guide-reveal")) === "beneficiary-check");
}
await page2.close();
// Both leads landed in the admin.
await check("/admin/leads", "leads-after", ["Smoke Tester", "Some coverage", "Money Check-Up:"]);
await check("/nope-404", "notfound");

await browser.close();
if (problems.length) {
  failures += 1;
  console.log("browser problems:\n  " + problems.slice(0, 15).join("\n  "));
}
console.log(failures ? `\n${failures} problem(s)` : "\nall clear");
process.exit(failures ? 1 : 0);
