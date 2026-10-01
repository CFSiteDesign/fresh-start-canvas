import type { TourStep } from "@/components/tour/Tour";

// Targets are selectors on things that are on screen almost everywhere (nav links, the assistant button). Where one can be missing, the step lists a fallback; if nothing is on
// screen the card simply sits in the middle.
const nav = (path: string) => `aside nav a[href="${path}"]`;

export const DESK_STEPS: TourStep[] = [
  { target: nav("/"), title: "Your desk", body: "Where everything stands today, and what needs you." },
  { target: nav("/concierge"), title: "Concierge", body: "Paste a traveller's DM and get a read plus a draft reply, with live prices and dates. It never makes a figure up." },
  { target: nav("/leads"), title: "Leads", body: "Every student an ambassador hands you, and any question the Concierge couldn't answer." },
  { target: nav("/facts"), title: "Facts", body: "What the Concierge is allowed to say. Prices and dates come live from the site, so you never type them." },
  { target: nav("/ambassadors"), title: "Ambassadors", body: "Add someone and their booking code is made for you. Give them a login, then see who's active and read their chats." },
  { target: nav("/demo"), title: "Ambassador view", body: "See the portal exactly as an ambassador does." },
  { target: nav("/universities"), title: "Recruiting", body: "Add a uni and press Find students. It looks for students on TikTok and Instagram with 5,000+ followers." },
  { target: nav("/prospects"), title: "Prospects", body: "Everyone it found, each with a fit call. Qualify the good ones, then press Write openers." },
  { target: nav("/queue"), title: "Queue", body: "Their first messages, written for you. Copy one, send it from TikTok or Instagram, then mark it sent." },
  { target: ['button[aria-label="Open AI Assistant"]', nav("/assistant")], placement: "left", title: "AI Assistant", body: "Ask anything about the data, or tell it what to do. It shows you a plan before it acts." },
  { target: nav("/settings"), title: "Settings", body: "The recruiting pitch, who Find students keeps, and team logins." },
  { target: '[data-tour="replay"]', title: "That's the lot", body: "Replay this any time from here." },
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
