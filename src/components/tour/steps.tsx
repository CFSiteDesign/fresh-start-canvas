import type { TourStep } from "@/components/tour/Tour";

// The desk walkthrough follows the work in order, on the real pages: Universities, Prospects, the Queue,
// then the rest of the desk. A step with a route opens that page first. Targets are tried in order and fall
// back to the rail link when the page has nothing to point at yet (no university, nothing to send); if
// nothing is on screen the card simply sits in the middle.
const nav = (path: string) => `aside nav a[href="${path}"]`;
const at = (name: string) => `[data-tour="${name}"]`;

export const DESK_STEPS: TourStep[] = [
  { title: "How it works", body: "Find students on TikTok and Instagram, write their first message here, then send it yourself from the app. Nothing here logs into Instagram or TikTok, and nothing sends on its own." },
  { route: "/universities", target: [at("add-uni"), nav("/universities")], placement: "bottom", title: "1. Add a university", body: "Its name, the city, and the campus as it's tagged on Instagram. Seed accounts like the student union and societies help too." },
  { route: "/universities", target: [at("find-students"), nav("/universities")], title: "2. Find students", body: "Press Find students and give it a few minutes. It searches the web and posts tagged at the campus, checks real follower counts, and keeps students with 5,000+ followers, mostly on TikTok." },
  { route: "/prospects", target: [at("prospect-views"), nav("/prospects")], placement: "bottom", title: "3. Review who it found", body: "New finds wait in To review. Open one, look at their profile, then Qualify them or mark them Not a fit. Only students on this list ever get a message." },
  { route: "/prospects", target: [at("add-student"), nav("/prospects")], placement: "bottom", title: "Found someone yourself?", body: "Add a student with their TikTok or Instagram link. They go straight in as qualified." },
  { route: "/prospects", target: [at("write-openers"), nav("/prospects")], placement: "bottom", title: "4. Write openers", body: "Writes a short first message for every qualified student, for the app they're on, signed by you. They land in the Queue in a minute or two." },
  { route: "/queue", target: [at("send-actions"), at("queue-tabs"), nav("/queue")], title: "5. Send them yourself", body: "Edit it if you like, then Copy. Open TikTok or Instagram, paste it into a message from the Mad Monkey account and send. Then press Mark as sent." },
  { route: "/prospects", target: [at("stage"), at("prospect-views"), nav("/prospects")], title: "6. Replies happen in the app", body: "Answer them there. When someone replies or says they're keen, change their stage here (Replied, then Interested) so everyone can see where they're at." },
  { route: "/", target: [at("needs"), nav("/")], title: "Your desk", body: "Start here each day: what's left to send, who's waiting for a review, and who replied." },
  { target: nav("/ambassadors"), title: "Ambassadors", body: "When a student's in, add them here. Their login and booking code are made for you." },
  { target: nav("/demo"), title: "Ambassador view", body: "See the portal exactly as an ambassador does." },
  { target: nav("/concierge"), title: "Concierge", body: "Paste a traveller's DM and get a read plus a draft reply, with live prices and dates. It never makes a figure up." },
  { target: nav("/leads"), title: "Leads", body: "Every student an ambassador hands you, and any question the Concierge couldn't answer." },
  { target: nav("/facts"), title: "Facts", body: "What the Concierge is allowed to say. Prices and dates come live from the site, so you never type them." },
  { target: ['button[aria-label="Open AI Assistant"]', nav("/assistant")], placement: "left", title: "AI Assistant", body: "Ask it anything, or tell it what to do: find students at a uni, write openers, mark someone as sent. It shows you a plan before it acts." },
  { target: nav("/settings"), title: "Settings", body: "The programme in a paragraph, who to look for, the 5,000 follower minimum and TikTok share, and team logins." },
  { target: at("replay"), title: "That's the lot", body: "Replay this any time from here." },
];

/** `base` is where the portal lives: /portal for real, /demo for the example ambassador. */
export function portalSteps({ firstName, code, preview, base = "/portal" }: { firstName: string; code: string | null; preview: boolean; base?: string }): TourStep[] {
  return [
    { title: firstName ? `Welcome, ${firstName} \u{1F44B}` : "Welcome \u{1F44B}", body: "This is your Mad Monkey toolkit. Two minutes and you're set." },
    { target: `header a[href="${base}"]`, placement: "bottom", title: "Concierge", body: "When a student asks you something, bring it here." },
    { target: "main textarea", placement: "top", title: "Paste it in", body: "Their message, exactly as it came. You get a quick read and a reply to send as yourself." },
    { title: "It never guesses", body: "Prices and dates are checked live on the Mad Monkey site. Ready to book, big groups or anything tricky goes to Ewan automatically." },
    { target: `header a[href="${base}/link"]`, placement: "bottom", title: "Booking link", body: "Pick a trip, a date and how many. You get a checkout link to copy or share." },
    preview
      ? { title: "Their code", body: <>Each ambassador sees their own code here, like <span className="mono text-ink">MAYAEXETER</span>. Every booking with it counts for them.</> }
      : code
        ? { title: "Your code", body: <>Yours is <span className="mono text-ink">{code}</span>. Students can type it at checkout too, and every booking with it counts for you.</> }
        : { title: "Your code", body: "Ewan is setting up your booking code. It'll go on every link you make." },
    { target: `header a[href="${base}/leads"]`, placement: "bottom", title: "My leads", body: "Everyone you've handed to Ewan, and where they're at." },
    { target: '[data-tour="replay"]', placement: "bottom", title: "You're set", body: "Replay this any time from here." },
  ];
}
