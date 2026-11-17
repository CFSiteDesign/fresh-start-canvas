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
    { route: "/trips", target: [tr("bookings"), nav("/trips")], placement: "bottom", title: "Refunds", body: "Refund here and the money goes back to their card: what the terms allow if they cancelled, or everything if we did. The spot frees up." },
    { route: "/trips", target: [tr("ladders"), nav("/trips")], placement: "bottom", title: "Ladders", body: "Every mate who books on someone's link gets £15 off, and the booker climbs. Most mates at each uni goes free." },
    { route: "/trips", target: [tr("commission"), nav("/trips")], placement: "bottom", title: "Commission", body: "Each booking carries $50 of commission, shared with the uni's ambassador. It's paid by bank transfer once the booking can't be refunded: when the student's paid 35% of their trip, or 30 days before it. Mark it paid here and the ambassador sees it on their Earnings tab." },
    { target: [at("students-replay")], placement: "bottom", title: "That's it", body: "Replay this from the Tour button on either page." },
  ];
}

/** `base` is where the portal lives: /portal for real, /demo for the example ambassador. The portal's map (nav.ts) has five
 *  sections: on a phone they're in the bottom bar and a section's pages are tabs along its top; on a big screen the
 *  sections are in the header. `link` finds whichever of those is on screen. */
export function portalSteps({ firstName, code, preview, base = "/portal" }: { firstName: string; code: string | null; preview: boolean; base?: string }): TourStep[] {
  const link = (path: string) => [`header a[href="${base}${path}"]`, `.amb-tabs a[href="${base}${path}"]`, `.amb-bottom a[href="${base}${path}"]`];
  const page = (path: string) => `${base}${path}` as TourPath;
  return [
    { title: firstName ? `Welcome, ${firstName} \u{1F44B}` : "Welcome \u{1F44B}", body: "This is your Mad Monkey HQ: what to do today, who to message, things to post, and your trip. Two minutes and you'll know where everything is." },

    // Today.
    { route: page(""), target: ['[data-tour="today-hero"]', ...link("")], placement: "bottom", title: "Today: where you stand", body: "How many bookings to your free trip, how long until you go, and one tap to share the trip in a group chat." },
    { route: page(""), target: ['[data-tour="today-moves"]', ...link("")], placement: "top", title: "Today's three", body: "The three things worth doing today, picked from your sign-ups, your leads and your posts. Five minutes. Tick them off and the trip fills." },

    // Crew.
    { route: page("/crew"), target: ['[data-tour="crew-first"]', '[data-tour="crew-list"]', ...link("/crew")], placement: "bottom", title: "Crew: everyone who signed up", body: "Everyone who entered your giveaway, newest first. Tap Say hi, pick a message, and it's copied while their Instagram opens. A message by name is what turns a sign-up into a booking." },
    { route: page("/leads"), target: link("/leads"), placement: "bottom", title: "My leads", body: "Students you've handed to Ewan, and where they're at." },
    { route: page("/link"), target: link("/link"), placement: "bottom", title: "Booking link", body: "Pick a trip, a date and how many. You get a checkout link to copy or share." },
    preview
      ? { title: "Their code", body: <>Each ambassador sees their own code here, like <span className="mono text-ink">MAYAEXETER</span>. Every booking with it counts for them.</> }
      : code
        ? { title: "Your code", body: <>Yours is <span className="mono text-ink">{code}</span>. Students can type it at checkout too, and every booking with it counts for you.</> }
        : { title: "Your code", body: "Ewan is setting up your booking code. It'll go on every link you make." },

    // Post.
    { route: page("/marketing"), target: ['[data-tour="guide-pdf"]', ...link("/marketing")], placement: "bottom", title: "Post: ready to post", body: "Stories, carousels and reels made with your trip, plus the ambassador guide. Save, copy the caption, post." },
    { route: page("/ideas"), target: ['[data-tour="ideas-views"]', ...link("/ideas")], placement: "bottom", title: "Content ideas", body: <>Ideas for TikTok and Instagram, with hooks to open on. <b className="text-ink">Story studio</b> makes the picture for you, and <b className="text-ink">This week</b> is a posting plan that changes every Monday. Post in portrait.</> },
    { route: page("/giveaway"), target: link("/giveaway"), placement: "bottom", title: "Giveaway", body: "Your giveaway link, a QR code for every poster spot, and the giveaway stories. Every sign-up lands in Crew." },

    // Trip.
    { route: page("/trip"), target: link("/trip"), placement: "bottom", title: "My trip", body: "Your trip: the dates, the price, how many spots are left, and the words to send." },
    { route: page("/sell"), target: ['[data-tour="sell-lessons"]', '[data-tour="sell-nav"]', ...link("/sell")], placement: "right", title: "Sell: learn how", body: "Short lessons: the Mad Monkey method, reading the room, the trips, and what to say when someone hesitates. Start with the method." },
    { route: page("/sell"), target: "main textarea", placement: "top", title: "Deal coach", body: "Paste what a student said, or the whole chat. The coach tells you where they are, whether to hold their hand or go for the close, and writes the reply, plus a softer one." },

    // Me.
    { route: page("/earnings"), target: link("/earnings"), placement: "bottom", title: "Me: earnings", body: "What your bookings earn you: what's on its way, what's being paid and what's paid. Commission is paid by bank transfer once a booking can't be refunded any more: when the student's paid 35% of their trip." },
    { route: page("/league"), target: link("/league"), placement: "bottom", title: "League", body: "How every ambassador is doing this month. Score is your giveaway sign-ups plus 10 for every trip deposit paid." },

    // The Concierge and Ewan.
    { route: page("/concierge"), target: ['[data-tour="concierge-button"]', "main textarea"], placement: "bottom", title: "Ask: the Concierge", body: "A student's question, a caption, a TikTok script, how you're doing. Tap Ask from anywhere. Prices and dates are checked live, and anything tricky goes to Ewan." },
    { route: page("/concierge"), target: "main textarea", placement: "top", title: "Paste it in, or add a screenshot", body: "A student's message exactly as it came, or a screenshot of the DM. You get a reply to send as yourself." },
    { target: '[data-tour="menu"]', placement: "bottom", title: "Ewan, and this tour", body: "Your initial, top right: WhatsApp or email Ewan, replay this tour, or sign out." },

    // Where to start.
    { route: page(""), title: "Your first week", body: <>Do <b className="text-ink">Today's three</b> every day. Say hi to every sign-up in <b className="text-ink">Crew</b>. Reply to students with the <b className="text-ink">Deal coach</b>. Hand anyone serious to Ewan.</> },
    { title: "Want a closer look?", body: <>There are two short deep dives: how the <b className="text-ink">Deal coach</b> works, and how <b className="text-ink">Content ideas</b> works for TikTok, Instagram posts and stories. Look for the <b className="text-ink">Deep dive</b> button on the Sell and Content ideas pages.</> },
  ];
}

const B = ({ children }: { children: React.ReactNode }) => <b className="text-ink">{children}</b>;

/** Deep dive on the Deal coach. It never sends anything, so the steps explain the answer rather than run it. */
export function coachSteps(base = "/portal"): TourStep[] {
  const sell = `${base}/sell` as TourPath;
  return [
    { route: sell, title: "The Deal coach, properly", body: "Two minutes on how to use it well. The coach doesn't try to close every message. It reads where the student is first, then gives you the reply that fits." },
    { route: sell, target: "main textarea", placement: "top", title: "1. Paste what they said", body: "Copy their message, or the whole chat. The coach answers the last message and uses the earlier ones as context. Add anything useful: who they are, what you've already told them." },
    { route: sell, target: ['[data-tour="starters"]', "main textarea"], placement: "top", title: "Not sure what to try?", body: "These four are the messages you'll get most: a vague \"idk\", real questions, \"I'll think about it\", and \"how do I pay?\". Tap one to see how the coach handles it." },
    { route: sell, title: "2. It reads the room", body: <>Every answer starts with <B>Read the room</B>: the stage they're at (curious, has questions, warming up, ready, objecting, going cold or not a fit), what they're really after, and whether to <B>hold their hand</B> or <B>go for the close</B>.</> },
    { route: sell, title: "3. Then you get the reply", body: <>A <B>draft reply</B> written as you, ready to copy. When it asks them for a step, there's also a <B>softer option</B> that asks for less. Pick whichever sounds more like you, and change a word or two.</> },
    { route: sell, title: "4. What not to do", body: "One or two lines on the mistake to avoid with this person, like pitching the price at someone who hasn't said what's worrying them. Read it before you hit send." },
    { route: sell, title: "5. If they say...", body: "Two likely replies and a plan for each, so you're ready for the next message before it arrives. Paste their answer back in and the coach carries on." },
    { route: sell, title: "It only uses the truth", body: "Prices, dates and spots come live from the Mad Monkey site. If it can't confirm something, it says so and sends you to Ewan. It won't invent urgency, and it never promises a spot until the deposit has cleared." },
    { route: sell, title: "When they're ready", body: "A ready student gets the link and what happens next. Big groups and anything tricky come with a ready-made handoff for Ewan, so you only have to send it on." },
    { route: sell, target: ['[data-tour="sell-lessons"]', '[data-tour="sell-nav"]'], placement: "right", title: "Want to learn the why?", body: <>The <B>Master class</B> lessons teach the same method: reading the room, starting conversations and closing without the cringe. The coach gets better the more you understand them.</> },
  ];
}

/** Deep dive on Content ideas: platforms, an idea in full, a story set, the Story studio and the weekly plan. */
export function ideasSteps(base = "/portal"): TourStep[] {
  const ideas = `${base}/ideas` as TourPath;
  const view = (v: string) => `[data-tour="ideas-views"] [data-tab="${v}"]`;
  const platform = (p: string) => `[data-tour="ideas-platform"] [data-tab="${p}"]`;
  const firstCard = '[data-tour="ideas-grid"] > [role=button]';
  return [
    { route: ideas, click: [view("ideas"), platform("tiktok")], title: "Content ideas, properly", body: "How to go from an idea to a post. The routine is the same every time: pick an idea, open it, film it, copy the caption, post it. Always in portrait." },
    { route: ideas, target: '[data-tour="ideas-platform"]', placement: "bottom", title: "1. Pick your platform", body: "TikTok and Instagram want different things, so the ideas, hooks and tips change with the one you pick. Start with TikTok." },
    { route: ideas, target: [firstCard, '[data-tour="ideas-platform"]'], placement: "bottom", title: "Every card is one idea", body: "A card with a lightning bolt is the pick if you only make one today. The tags say who it suits. Tap a card to open it, or Save to keep it for later." },
    { route: ideas, target: '[data-tour="ideas-filter"]', placement: "bottom", title: "Filter to what suits you", body: "Narrow the list to the kind of post you like making, or open Saved for your own shortlist." },
    { route: ideas, click: firstCard, target: ['[data-tour="idea-head"]', '[data-tour="ideas-grid"]'], placement: "bottom", title: "2. Open an idea", body: "Start with why it works, and a note on how it plays on the platform you picked. If the idea has a graphic, there's a button to make it." },
    { route: ideas, target: ['[data-tour="idea-hooks"]', '[data-tour="idea-head"]'], placement: "top", title: "Hooks: the first second", body: "On TikTok and Reels the first second decides whether they stay. Say or show one of these to open. Tap Copy to grab it." },
    { route: ideas, target: ['[data-tour="idea-steps"]', '[data-tour="idea-head"]'], placement: "top", title: "How to make it", body: "Follow the numbers. Film it vertical on your phone, and don't wait for it to be perfect." },
    { route: ideas, target: ['[data-tour="idea-caption"]', '[data-tour="idea-head"]'], placement: "top", title: "Caption and hashtags", body: "Copy both. Change a word or two so it sounds like you." },
    { route: ideas, target: ['[data-tour="idea-angles"]', '[data-tour="idea-head"]'], placement: "top", title: "Angle it", body: "The same idea with a spin for different kinds of page, like a society, a sports team or a travel account. Use the one closest to yours." },
    { route: ideas, target: ['[data-tour="idea-actions"]', '[data-tour="idea-head"]'], placement: "top", title: "Save it, then mark it posted", body: "Mark posted keeps track of what you've already made, so you always know what's next." },
    { route: ideas, click: ['[data-tour="idea-back"]', platform("instagram"), '[data-tour="ideas-ig"] [data-tab="stories"]'], target: ['[data-tour="ideas-ig"]', '[data-tour="ideas-platform"]'], placement: "bottom", title: "3. Instagram stories", body: "On Instagram, switch to Stories. A story set is 2 to 5 frames posted in a row. Post one a day: stories are where people reply, and replies are where bookings start." },
    { route: ideas, click: firstCard, target: ['[data-tour="story-frames"]', '[data-tour="story-head"]'], placement: "top", title: "The frames, in order", body: "Each frame says what to show or say, and the tag is the sticker to add on it, like a poll or a question box. Post them in this order." },
    { route: ideas, target: ['[data-tour="story-make"]', '[data-tour="story-frames"]'], placement: "top", title: "Make the picture", body: "Where a set has a graphic, this button opens the Story studio with the first frame ready to go." },
    { route: ideas, click: view("studio"), target: ['[data-tour="studio-templates"]', '[data-tour="ideas-views"]'], placement: "right", title: "4. Story studio: pick a design", body: "Tap a design. They fill themselves from your uni's real trip, giveaway and code. A greyed-out one needs something that isn't there yet, like a live trip." },
    { route: ideas, target: ['[data-tour="studio-controls"]', '[data-tour="ideas-views"]'], placement: "right", title: "Make it yours", body: "Choose the format: full screen for Stories, Reels and TikToks, or 4:5 for an Instagram post. Both are portrait. Then pick a photo, a colour and your handle." },
    { route: ideas, target: ['[data-tour="studio-preview"]', '[data-tour="ideas-views"]'], placement: "left", title: "Share or save", body: "This is exactly what you'll post. Press Share or save, then add it to your story, Reel or TikTok." },
    { route: ideas, target: ['[data-tour="studio-caption"]', '[data-tour="ideas-views"]'], placement: "left", title: "Caption to post with it", body: "Each graphic comes with a caption. Copy it, post, done." },
    { route: ideas, click: view("plan"), target: ['[data-tour="plan-list"]', '[data-tour="ideas-views"]'], placement: "top", title: "5. This week", body: "Seven posts a week: four story sets and three videos or carousels, picked for you and changing every Monday. Tick each one as you post. Can't do seven? Do four." },
    { route: ideas, title: "Your routine", body: <>Open <B>This week</B>, take today's post, film it, copy the caption, post it, tick it off. Then reply to everyone who answers, with the <B>Deal coach</B>.</> },
  ];
}
