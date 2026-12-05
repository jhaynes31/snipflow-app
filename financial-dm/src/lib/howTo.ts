/**
 * The How To tab's list of topics: every guide John can pick from the
 * dropdown or find by searching, one topic on screen at a time. The words
 * themselves live in components/admin/ToolGuide.tsx; this is only the index.
 */

export type HowToGroup = "Planning the week" | "Making content" | "Recording" | "Quizzes and leads" | "Settings";

export interface HowToTopic {
  id: string;
  group: HowToGroup;
  title: string;
  /** Extra words a search should hit, in John's language. */
  keywords: string[];
}

export const HOW_TO_GROUPS: HowToGroup[] = ["Planning the week", "Making content", "Recording", "Quizzes and leads", "Settings"];

export const HOW_TO_TOPICS: HowToTopic[] = [
  { id: "plan-week", group: "Planning the week", title: "Planning a week in one press", keywords: ["plan", "week", "planner", "ten videos", "carousels", "swap", "pillar", "series", "90 days", "repeat"] },
  { id: "plan-film", group: "Planning the week", title: "Filming from the queue", keywords: ["film", "queue", "shirt", "prompter", "teleprompter", "print", "filmed", "status"] },
  { id: "plan-post", group: "Planning the week", title: "Posting from the kit", keywords: ["post", "tiktok", "youtube", "caption", "title", "description", "hashtags", "disclaimer", "status", "posted"] },
  { id: "content-overview", group: "Making content", title: "How a piece of content gets made", keywords: ["script", "carousel", "card", "topic", "pain point", "tone", "overview", "start"] },
  { id: "content-topics", group: "Making content", title: "Picking a topic and a pain point", keywords: ["topic", "pain point", "fact", "edit the fact", "pick again", "pillar"] },
  { id: "content-scripts", group: "Making content", title: "Scripts, hooks, and the prompter", keywords: ["script", "hook", "opener", "sign off", "prompter", "teleprompter", "run time", "minutes", "words"] },
  { id: "content-carousels", group: "Making content", title: "Carousels and exporting slides", keywords: ["carousel", "slides", "export", "png", "zip", "1080", "caption", "hashtags"] },
  { id: "content-saved", group: "Making content", title: "Saved work", keywords: ["saved", "library", "find", "old", "delete", "download"] },
  { id: "record-studio", group: "Recording", title: "The Recording Studio", keywords: ["record", "camera", "microphone", "background", "take", "studio", "video"] },
  { id: "record-broll", group: "Recording", title: "B roll and the clip library", keywords: ["b roll", "footage", "stock", "clips", "upload", "pexels", "pixabay"] },
  { id: "quizzes-leads", group: "Quizzes and leads", title: "The quizzes and the Leads page", keywords: ["quiz", "money check up", "life insurance check", "lead", "status", "contacted", "email"] },
  { id: "settings-brand", group: "Settings", title: "Changing the name, links, and fixed lines", keywords: ["brand", "name", "handle", "tagline", "tiktok", "youtube", "linkedin", "opener", "sign off", "domain", "colors"] },
  { id: "settings-password", group: "Settings", title: "Password and email", keywords: ["password", "sign in", "email", "notifications", "smtp"] },
];

export function topicById(id: string | undefined): HowToTopic | undefined {
  return id ? HOW_TO_TOPICS.find((t) => t.id === id) : undefined;
}

/** Plain word search over titles, groups, and keywords. Every word typed must appear somewhere. */
export function searchTopics(query: string): HowToTopic[] {
  const words = query.toLowerCase().split(/\s+/).map((w) => w.trim()).filter(Boolean);
  if (!words.length) return HOW_TO_TOPICS;
  return HOW_TO_TOPICS.filter((t) => {
    const hay = `${t.group} ${t.title} ${t.keywords.join(" ")}`.toLowerCase();
    return words.every((w) => hay.includes(w));
  });
}

/** The topic before and after this one in the list, for "next" links. */
export function neighbours(id: string): { prev?: HowToTopic; next?: HowToTopic } {
  const i = HOW_TO_TOPICS.findIndex((t) => t.id === id);
  return { prev: i > 0 ? HOW_TO_TOPICS[i - 1] : undefined, next: i >= 0 && i < HOW_TO_TOPICS.length - 1 ? HOW_TO_TOPICS[i + 1] : undefined };
}
