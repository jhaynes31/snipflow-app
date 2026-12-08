import type { ReactNode } from "react";
import { BRAND_HANDLE, BRAND_NAME, SCRIPT_OPENER, SCRIPT_SIGNOFF } from "~/lib/brand";

/**
 * The words of each How To topic, keyed by topic id (see lib/howTo.ts).
 * Plain steps, in John's language. Short on purpose: one screen each.
 */

const card = "rounded-xl border border-[#24364f] bg-[#111a28] p-4 space-y-3";
const h = "font-display text-[#c8a24b] text-lg";
const p = "text-[#e8e4da] text-sm leading-relaxed";
const li = "text-[#e8e4da] text-sm leading-relaxed";

function Steps({ title, intro, steps, tip }: { title: string; intro?: string; steps: string[]; tip?: string }) {
  return (
    <section className={card}>
      <h2 className={h}>{title}</h2>
      {intro && <p className={p}>{intro}</p>}
      <ol className="list-decimal pl-5 space-y-1.5">
        {steps.map((s) => (
          <li key={s} className={li}>{s}</li>
        ))}
      </ol>
      {tip && <p className="text-[#9aa3b2] text-xs">{tip}</p>}
    </section>
  );
}

export const TOOL_TOPICS: Record<string, () => ReactNode> = {
  "plan-week": () => (
    <Steps
      title="Planning a week in one press"
      intro="The Week Planner lays out ten videos a day (five talking to camera, three with voiceover, two free flowing) and one or two carousels a day, spread across the pillars and series."
      steps={[
        "Open Week Planner. Use the arrows to reach the week you want, pick a tone, and press Plan this week.",
        "Every day gets its topics, facts, formats, and series. Insurance stays a small share of the week, and no topic shows up twice on the same day.",
        "Tap any item to change its format, series, length, or tone, fix the topic or fact, or press Swap topic for a fresh one.",
        "Press Write the day (or Write everything still missing) to write the scripts and carousels. Each one lands in the saved libraries too.",
        "For an Ask John video, add a video to the day, set its series to Ask John, and type the viewer's question in their words. Never type their name.",
      ]}
      tip="The bank holds a few hundred topic and fact pairs, so topics come back during a week with a different fact and angle. Add topics in the project folder (src/server/seed-facts.ts) to widen it."
    />
  ),
  "plan-film": () => (
    <Steps
      title="Filming from the queue"
      steps={[
        "Open the Filming queue tab and pick the day. The videos are grouped by format so the setup only changes three times.",
        "Change your shirt (or the background) each time the list says Shirt 1, Shirt 2, and so on. Same-day posts should not look like one sitting.",
        "Press Start the prompter queue to read the scripts one after another. Between scripts it pauses and shows what is next.",
        "A script read to the end is marked Filmed. You can also press Filmed on any row, or print the list and take it to the camera.",
      ]}
    />
  ),
  "plan-post": () => (
    <Steps
      title="Posting from the kit"
      steps={[
        "Open the Posting kit tab and pick the day.",
        "Each piece has copy buttons: the TikTok caption, the YouTube title, the YouTube description (with the links and the education disclaimer), and the tags.",
        "Paste them into TikTok or YouTube, then set the status to Posted to TikTok or Posted to YouTube so the week shows what is done.",
      ]}
      tip="The posting kit never books a call or sells anything: it asks people to follow, comment, or share."
    />
  ),
  "content-overview": () => (
    <Steps
      title="How a piece of content gets made"
      intro="Every script, carousel, and card follows the same four steps, so once you know one tool you know them all."
      steps={[
        "Open Content and pick the tab: Script, Carousel, Social Card, or B Roll.",
        "Step 1: pick a topic. Three come up at a time; pick one, then pick the exact worry the viewer has.",
        "Step 2: pick a tone. Informative, Warm, Funny, or Mix.",
        "Step 3: make it. Read it, fix anything you would say differently, then save it or export it.",
      ]}
      tip="Everything the tools write is a draft for you to say in your own words. Nothing posts by itself."
    />
  ),
  "content-topics": () => (
    <Steps
      title="Picking a topic and a pain point"
      steps={[
        "Press Pick 3 topics. Each card shows a topic and one true fact about it.",
        "Press Pick again for three new ones. The same topic never comes back twice in a row.",
        "Tap a topic to choose it. Below it, tap the viewer's situation you want to speak to, or write your own.",
        "Press Edit the fact if you want to reword the fact. The number must stay the same.",
      ]}
      tip="Every fact and number traces to a source. The list is in the project folder under docs/content-sources.md."
    />
  ),
  "content-scripts": () => (
    <Steps
      title="Scripts, hooks, and the prompter"
      intro={`Every script follows the same shape: the hook, then "${SCRIPT_OPENER}", then the body, then "${SCRIPT_SIGNOFF}".`}
      steps={[
        "Pick a topic and tone, then press Make the script.",
        "The finished script sits at the top, start to finish, with the opener and sign off already in. Press Copy the script to take it anywhere.",
        "Three hooks come back below it. Pick the one you would actually say and the script updates. Press Regenerate hooks for three more.",
        "Check the run time under the script. The target is 1 to 3 minutes.",
        "Press Prompter to read it on screen while you film. Press Record this to open it in the Studio.",
        "Save it so it shows up in Saved Scripts and can be planned for a day.",
      ]}
    />
  ),
  "content-carousels": () => (
    <Steps
      title="Carousels and exporting slides"
      steps={[
        "Pick a topic and tone, then press Make the carousel.",
        "Click any slide text to edit it. Use the colors panel to change the look of one slide or all of them.",
        `Every slide carries the name mark (${BRAND_NAME} and ${BRAND_HANDLE}) and the last slide says Follow for more.`,
        "Press Export all as PNGs. You get a zip with one sharp 1080 by 1080 picture per slide.",
        "Copy the TikTok caption or the YouTube title and description from the posting panel.",
      ]}
    />
  ),
  "content-saved": () => (
    <Steps
      title="Saved work"
      steps={[
        "Each Content tab has a Saved button at the top. It shows everything you saved on that tab, newest first.",
        "Open a saved piece to read it again, export it, or send it to the prompter or the Studio.",
        "Delete removes it for good. Download gives you a text file to keep.",
      ]}
    />
  ),
  "record-studio": () => (
    <Steps
      title="The Recording Studio"
      steps={[
        "Open Studio. Start a new video, or press Record this on any saved script.",
        "Script step: check the words, or choose to record without a script.",
        "Record step: pick the camera and microphone, check the level meter, and press record. The prompter scrolls your script.",
        "Edit step: trim the ends and add captions.",
        "Save step: download the file and mark it Ready or Posted.",
      ]}
      tip="The Studio runs in the browser. Chrome, Brave, and Safari on iPhone all work. Allow camera and microphone when asked."
    />
  ),
  "record-broll": () => (
    <Steps
      title="B roll and the clip library"
      steps={[
        "On the B Roll tab, make a script first, then press Find footage.",
        "Each line of the script gets stock clip ideas. Press Search to see real clips and Save to keep one.",
        "Your own clips live in the clip library. Upload a file or paste a link and tag it with a few words.",
      ]}
      tip="Stock search needs a free Pexels or Pixabay key in the server settings. Without one, the library still works."
    />
  ),
  "quizzes-leads": () => (
    <Steps
      title="The quizzes and the Leads page"
      steps={[
        "Quizzes shows both public quizzes with a Preview button. Send people to the quiz address from your bio.",
        "When someone finishes a quiz and leaves their details, they appear in Leads and you get an email if email is set up.",
        "Open a lead to see their quiz result. Change the status as you contact them.",
        "Add a lead by hand for someone who messaged you directly.",
      ]}
      tip="Quiz answers stay in Leads. They are never sent to the writing tools or put in an email."
    />
  ),
  "settings-brand": () => (
    <Steps
      title="Changing the name, links, and fixed lines"
      intro="Your name, tagline, handle, social links, opener, sign off, domain, posting mix, and colors live in one file: src/lib/brand.ts."
      steps={[
        "Open Settings and press Brand to see every current value.",
        "Tell Jen or Claude the new value. It is changed in that one file and ships with the next deploy.",
        "Every page, caption, slide, and prompt reads from that file, so nothing else needs touching.",
      ]}
    />
  ),
  "settings-password": () => (
    <Steps
      title="Password and email"
      steps={[
        "Settings, then Password changes the password for these private pages.",
        "Settings, then Email shows whether sending is set up and the wording of every email the site sends.",
        "Forgot the password? Set a new ADMIN_PASSWORD in Vercel and redeploy. That resets it.",
      ]}
    />
  ),
};
