import type { TourPath, TourStep } from "@/components/tour/Tour";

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
  { target: nav("/giveaway"), title: "Giveaway", body: "Students enter at /win/<uni>. Message new entrants on WhatsApp, run the draws, print poster codes." },
  { target: nav("/trips"), title: "Uni trips", body: "Each uni's end-of-year trip at /trip/<uni>: settings, bookings, ladders and commission." },
  { target: nav("/settings"), title: "Settings", body: "The programme in a paragraph, who to look for, the 5,000 follower minimum and TikTok share, and team logins." },
  { target: at("replay"), title: "That's the lot", body: "Replay this any time from here." },
];

const gw = (tab: string) => `[data-tour="gw-tabs"] [data-tab="${tab}"]`;
const tr = (tab: string) => `[data-tour="tr-tabs"] [data-tab="${tab}"]`;

/** The giveaway and the uni trip, in the order Ewan does the work: open a uni, posters, message, draw, then the trip. */
export function studentSteps(name: string): TourStep[] {
  return [
    { title: name ? `Two new things, ${name} \u{1F412}` : "Two new things \u{1F412}", body: "Students now enter the giveaway at /win/<uni> and book their uni's trip at /trip/<uni>. Both run from these two pages. Two minutes." },
    { route: "/giveaway", target: [gw("unis"), nav("/giveaway")], placement: "bottom", title: "1. Open each uni", body: "On Unis, give each one its link name (exeter) and switch it on. That's its giveaway live at /win/exeter." },
    { route: "/giveaway", target: [gw("posters"), nav("/giveaway")], placement: "bottom", title: "2. Poster codes", body: "One QR code per campus spot: library, SU, halls. Everyone who scans is tagged with the spot, so you can see which ones work." },
    { route: "/giveaway", target: [gw("message"), nav("/giveaway")], placement: "bottom", title: "3. Message new entrants", body: "Everyone who enters lands in To message. Open WhatsApp has your welcome ready, with their own links. Send it, then Mark as sent." },
    { route: "/giveaway", target: [gw("everyone"), nav("/giveaway")], placement: "bottom", title: "Everyone", body: "Search anyone by name, number or code. See their entries and the mates on their link, and void anything that wasn't real." },
    { route: "/giveaway", target: [gw("draws"), nav("/giveaway")], placement: "bottom", title: "4. Run the draws", body: "7 free nights on the last day of each month, the free trip on the last day of term. More entries, more chances. Every draw is saved, so Prove it can re-run it." },
    { route: "/giveaway", target: [gw("draws"), nav("/giveaway")], placement: "bottom", title: "Check the winner first", body: "WhatsApp them before announcing. They reply, they follow @madmonkeyhostels, their story shares are real: They check out. If not: Redraw." },
    { route: "/trips", target: [at("trip-form"), tr("trips"), nav("/trips")], title: "5. Set up each trip", body: "Destination, dates, price, caps and the uni's ambassador. Save, then flip the switch and it's live at /trip/<uni>." },
    { route: "/trips", target: [at("release-spots"), tr("trips"), nav("/trips")], title: "Extra spots", body: "When the first spots fill, release the extra ones here and get the ambassador to announce it." },
    { route: "/trips", target: [tr("bookings"), nav("/trips")], placement: "bottom", title: "6. Bookings", body: "£50 holds a spot. The rest comes off their card weekly or monthly on its own. If a card fails they show as Behind and get a pay link." },
    { route: "/trips", target: [tr("bookings"), nav("/trips")], placement: "bottom", title: "Refunds", body: "Mark it refunded here to free the spot, then refund the money in Stripe." },
    { route: "/trips", target: [tr("ladders"), nav("/trips")], placement: "bottom", title: "Ladders", body: "Every mate who books on someone's link gets £15 off, and the booker climbs. Most mates at each uni goes free." },
    { route: "/trips", target: [tr("commission"), nav("/trips")], placement: "bottom", title: "Commission", body: "$50 to the uni's ambassador for every booking at their uni, once the deposit clears. Dropped if it's refunded." },
    { target: [at("students-replay")], placement: "bottom", title: "That's it", body: "Replay this from the Tour button on either page." },
  ];
}

/** `base` is where the portal lives: /portal for real, /demo for the example ambassador. */
export function portalSteps({ firstName, code, preview, base = "/portal" }: { firstName: string; code: string | null; preview: boolean; base?: string }): TourStep[] {
  const tab = (path: string) => `header a[href="${base}${path}"]`;
  const page = (path: string) => `${base}${path}` as TourPath;
  return [
    { title: firstName ? `Welcome, ${firstName} \u{1F44B}` : "Welcome \u{1F44B}", body: "This is your Mad Monkey toolkit: answers for students, things to post, and training. A few minutes and you'll know where everything is." },

    // Talk to students.
    { route: page(""), target: tab(""), placement: "bottom", title: "Concierge: answers", body: "When a student asks you something, bring it here." },
    { route: page(""), target: "main textarea", placement: "top", title: "Paste it in", body: "Their message, exactly as it came. You get a quick read and a reply to send as yourself." },
    { title: "It never guesses", body: "Prices and dates are checked live on the Mad Monkey site. Ready to book, big groups or anything tricky goes to Ewan automatically." },

    // Your trip and giveaway.
    { route: page("/trip"), target: tab("/trip"), placement: "bottom", title: "My trip", body: "Your uni's trip: the dates, the price, how many spots are left, and the link that books students on it." },
    { route: page("/giveaway"), target: tab("/giveaway"), placement: "bottom", title: "Giveaway", body: "Your uni's giveaway link, a QR code for every poster spot, and who has signed up through it. Every sign-up is someone to talk to about the trip." },

    // Marketing and content.
    { route: page("/marketing"), target: ['[data-tour="guide-pdf"]', tab("/marketing")], placement: "bottom", title: "Marketing", body: "The ambassador guide PDF and ready-made posts and messages. Copy, paste, post." },
    { route: page("/ideas"), target: ['[data-tour="ideas-views"]', tab("/ideas")], placement: "bottom", title: "Content ideas", body: <>Ideas for TikTok and Instagram, with hooks to open on. <b className="text-ink">Story studio</b> makes the picture for you, and <b className="text-ink">This week</b> is a posting plan that changes every Monday. Post in portrait.</> },

    // Sell.
    { route: page("/sell"), target: ['[data-tour="sell-lessons"]', '[data-tour="sell-nav"]', tab("/sell")], placement: "right", title: "Sell: learn how", body: "Short lessons: the Mad Monkey method, reading the room, the trips, and what to say when someone hesitates. Start with the method." },
    { route: page("/sell"), target: "main textarea", placement: "top", title: "Deal coach", body: "Paste what a student said, or the whole chat. The coach tells you where they are, whether to hold their hand or go for the close, and writes the reply, plus a softer one." },
    { route: page("/sell"), target: "main textarea", placement: "top", title: "Not every message wants a close", body: "A vague \"idk\" needs a question, not a price. A \"how do I pay?\" needs the link. It also tells you what not to say and what to send if they push back." },

    // Hand over and get help.
    { route: page("/link"), target: tab("/link"), placement: "bottom", title: "Booking link", body: "Pick a trip, a date and how many. You get a checkout link to copy or share." },
    preview
      ? { title: "Their code", body: <>Each ambassador sees their own code here, like <span className="mono text-ink">MAYAEXETER</span>. Every booking with it counts for them.</> }
      : code
        ? { title: "Your code", body: <>Yours is <span className="mono text-ink">{code}</span>. Students can type it at checkout too, and every booking with it counts for you.</> }
        : { title: "Your code", body: "Ewan is setting up your booking code. It'll go on every link you make." },
    { route: page("/leads"), target: tab("/leads"), placement: "bottom", title: "My leads", body: "Everyone you've handed to Ewan, and where they're at." },
    { target: '[data-tour="ask-ewan"]', placement: "bottom", title: "Ask Ewan", body: "Stuck, or something the Concierge couldn't answer? Message Ewan straight from here." },

    // Where to start.
    { route: page(""), title: "Your first week", body: <>Post your giveaway link. Pick one idea from <b className="text-ink">This week</b>. Reply to every student with the Deal coach. Hand anyone serious to Ewan.</> },
    { target: '[data-tour="replay"]', placement: "bottom", title: "You're set", body: "Replay this any time from here." },
  ];
}
