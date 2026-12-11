// Content ideas for ambassadors, in Early's trend-card shape (Early: Ewan's TikTok trends app).
// Formats that keep working on student TikTok and Instagram, written for Mad Monkey. They are
// not live trend data (no growth figures, no sounds that may have died): the timely part comes
// from real dates in the app (draws, trip countdowns, hostel events). Edit or add to them here.
//   platforms: where it works. media: what you post. template: a Story Studio design to make for it.
//   regions limits an idea to UK or US ambassadors; left out, everyone sees it.

import type { Region } from "./region.ts";

export type Effort = "No face" | "No talking" | "Under 2 min" | "Needs editing";
export type IdeaFor = "Giveaway" | "Uni trip" | "Any trip" | "Competition";
export type Platform = "tiktok" | "instagram";
export type Media = "video" | "carousel" | "photo";

export type ContentIdea = {
  id: string;
  name: string;
  kind: "Format" | "Hook" | "Series";
  for: IdeaFor[];
  why_it_works: string;
  /** Three opening lines to test. The first second decides everything. */
  hooks: string[];
  steps: string[];
  angles: { niche: string; how: string }[];
  caption: string;
  hashtags: string;
  effort_tags: Effort[];
  regions?: Region[];
  platforms: Platform[];
  /** What you post: a video (TikTok video, Instagram Reel), a carousel (slides) or one photo. */
  media: Media;
  /** A Story Studio design that makes the picture for this idea. */
  template?: string;
  /** How to run it differently on each platform. */
  tt?: string;
  ig?: string;
  /** The one to make first. */
  is_pick?: boolean;
};

export const CONTENT_IDEAS: ContentIdea[] = [
  {
    id: "group-chat",
    platforms: ["tiktok", "instagram"],
    media: "video",
    tt: "Native sound and text-on-screen. Post it as a normal video, then reshare it to your story.",
    ig: "On Reels put the hook text in the very first frame and pick the same words for the cover.",
    name: "POV: the trip actually made it out of the group chat",
    kind: "Format",
    for: ["Uni trip", "Any trip"],
    is_pick: true,
    why_it_works:
      "Everyone has a group chat full of trips that never happened. It's Mad Monkey's own line, it's instantly relatable, and it tags the mates who need to see it.",
    hooks: [
      "POV: the trip actually made it out of the group chat",
      "Every group chat has one trip that never happens. Not this year.",
      "Me sending the trip link for the 4th time this week",
    ],
    steps: [
      "Screen-record a scroll through a group chat full of 'we should go travelling' messages (yours or mocked up, no real names or numbers).",
      "Cut to the trip page on your phone, or Mad Monkey photos of the destination.",
      "Text on screen: the hook, then the route, then how little planning it takes.",
      "End on 'link in bio' with the trip page open.",
      "Post, then send it straight into your actual group chats.",
    ],
    angles: [
      {
        niche: "Uni trip",
        how: "Name your uni in the first line: 'POV: [uni]'s group chat finally booked it'.",
      },
      {
        niche: "Societies",
        how: "Make it about your society chat: the rugby or netball trip that finally happens.",
      },
      { niche: "Flatmates", how: "Film the flat chat and tag your flatmates in the comments." },
    ],
    caption:
      "the group chat trip that actually happened 🌴 link in bio #ad @madmonkeyhostels ambassador",
    hashtags: "#madmonkey #unitrip #southeastasia #grouptrip #studenttravel #backpacking",
    effort_tags: ["No face", "No talking", "Under 2 min"],
  },
  {
    id: "weekly-price",
    platforms: ["tiktok", "instagram"],
    media: "video",
    template: "weekly",
    tt: "Say the weekly price out loud in the first two seconds.",
    ig: "Make the Price per week graphic in the Story Studio and use it as the Reel cover.",
    name: "What a week in Southeast Asia costs vs. a night out",
    kind: "Format",
    for: ["Uni trip"],
    why_it_works:
      "Price is the first objection. Putting the weekly amount next to something students already spend (a night out, a takeaway) answers it before anyone asks.",
    hooks: [
      "This trip costs less a week than my Friday night out",
      "I did the maths on my uni trip and I'm a bit annoyed",
      "£50 and then… that's it?",
    ],
    steps: [
      "Check the weekly price on your My trip tab (it changes as departure gets closer, so check the day you film).",
      "Film or screenshot what a typical night out costs you: entry, drinks, taxi.",
      "Put the two side by side on screen. Keep it honest: flights aren't included, so say so.",
      "End with what's in: beds, transfers, the parties and activities.",
      "Pin a comment with the trip link.",
    ],
    angles: [
      { niche: "Budget students", how: "Lead with the weekly number and the £50 deposit." },
      { niche: "Planners", how: "Show the payment plan: everything paid off before you fly." },
      { niche: "Mates", how: "Add the £15 off for every mate who books on your link." },
    ],
    caption:
      "did the maths so you don't have to 🧮 flights not included, everything on the ground is. #ad @madmonkeyhostels ambassador",
    hashtags: "#madmonkey #studentbudget #unitrip #travelonabudget #studenttravel",
    effort_tags: ["No face", "Under 2 min"],
    regions: ["UK"],
  },
  {
    id: "campus-interview",
    platforms: ["tiktok", "instagram"],
    media: "video",
    tt: "TikTok rewards fast cuts: 4 answers, then the reveal.",
    ig: "Post the best answer as a Reel, and the rest as a story set with a question sticker.",
    name: "Asking students: where would you go if the trip was free?",
    kind: "Format",
    for: ["Giveaway"],
    why_it_works:
      "Street interviews on campus get watched by everyone at your uni looking for people they know. Ending on 'it actually is free' makes the giveaway the punchline.",
    hooks: [
      "Asking [uni] students where they'd go if a trip was free",
      "I asked strangers on campus one question…",
      "Would you rather: 7 free nights or a free trip?",
    ],
    steps: [
      "Ask people outside the library or SU: 'If a trip to Southeast Asia was free, where would you go?'",
      "Get their OK to post before you film, and don't film anyone who says no.",
      "Cut 4–6 of the best answers together, fast.",
      "Final clip: you to camera, 'Well, Mad Monkey are actually giving one away. Free to enter, link in bio.'",
      "Caption must include #ad and the Instagram line if it's on Instagram.",
    ],
    angles: [
      { niche: "Giveaway", how: "Close on the next draw date from your Giveaway tab." },
      { niche: "Societies", how: "Interview a society at their social instead of strangers." },
      { niche: "Freshers", how: "Ask freshers where they want to go first: 'This year, Vietnam?'" },
    ],
    caption:
      "the answers 😭 it's actually free to enter: link in bio. #ad @madmonkeyhostels ambassador. This promotion is not sponsored, endorsed or administered by, or associated with, Instagram.",
    hashtags: "#madmonkey #giveaway #campus #streetinterview #unilife",
    effort_tags: ["Needs editing"],
    regions: ["UK"],
  },
  {
    id: "ranking",
    platforms: ["tiktok", "instagram"],
    media: "carousel",
    tt: "Photo mode: one slide per trip, ranking on slide 1.",
    ig: "A carousel: slide 1 is the ranking, then one slide per trip. People swipe to argue with you.",
    name: "Ranking Southeast Asia trips as a broke student",
    kind: "Format",
    for: ["Any trip"],
    why_it_works:
      "Rankings get comments: people argue with your order. Every comment pushes it further.",
    hooks: [
      "Ranking every Mad Monkey trip as a broke student",
      "Southeast Asia trips, ranked by how much my mum would worry",
      "I ranked them so you don't have to",
    ],
    steps: [
      "Use a tier-list template or a simple text list on screen.",
      "Go through Vietnam (Hanoi → Ha Giang Loop → Hoi An), Indonesia (Bali → Gili T → Lombok), Cambodia (Angkor Wat → Koh Rong).",
      "Give each one a one-line reason. Stick to what's on the trip pages: no invented prices.",
      "Put your uni's trip at the top 😉",
      "Ask in the caption: 'what's your number one?'",
    ],
    angles: [
      { niche: "Adventure", how: "Rank by adrenaline: the Ha Giang Loop wins." },
      { niche: "Beach", how: "Rank by beaches: Gili T vs Koh Rong." },
      { niche: "Culture", how: "Rank by culture: Angkor Wat, Hoi An's lanterns." },
    ],
    caption: "fight me in the comments 👇 #ad @madmonkeyhostels ambassador",
    hashtags: "#madmonkey #southeastasia #tierlist #backpacking #studenttravel",
    effort_tags: ["No face", "Under 2 min"],
  },
  {
    id: "first-solo",
    platforms: ["tiktok", "instagram"],
    media: "carousel",
    tt: "Text-over-photos works well in TikTok photo mode.",
    ig: "Carousels get saved. Put 'save this' on the last slide.",
    name: "Things nobody tells you before your first trip abroad without your parents",
    kind: "Format",
    for: ["Any trip"],
    why_it_works:
      "Nervous first-timers are exactly who group trips are for. A helpful list gets saved and shared, and 'you'll never be on your own' lands naturally.",
    hooks: [
      "Things nobody tells you before your first trip without your parents",
      "If you're nervous about travelling, watch this",
      "I wish someone had told me this before my first big trip",
    ],
    steps: [
      "List 4–5 honest tips: get insurance, check your government's travel advice (gov.uk in the UK, travel.state.gov in the US), pack light, bring a spare card.",
      "Make the last tip: 'go with a crew so you're never on your own'. Mad Monkey trips are about 20 people.",
      "Text on screen over travel photos, or talk to camera.",
      "Don't give visa or medical advice: point to that travel advice and a doctor.",
      "End with your trip link.",
    ],
    angles: [
      { niche: "Solo", how: "'Going alone? You won't be alone for long.'" },
      { niche: "Parents", how: "'Send this to your mum': safety, a 24/7 local crew." },
      { niche: "Uni trip", how: "'Your first trip, with people from your own uni.'" },
    ],
    caption: "save this for later 📌 #ad @madmonkeyhostels ambassador",
    hashtags: "#travelfirsttime #studenttravel #madmonkey #traveltips #backpacking",
    effort_tags: ["No talking", "Under 2 min"],
  },
  {
    id: "green-screen",
    platforms: ["tiktok", "instagram"],
    media: "video",
    template: "day",
    tt: "The green screen effect is built in.",
    ig: "Same video as a Reel, or use the Day card for a still version.",
    name: "Green screen: reacting to the itinerary",
    kind: "Format",
    for: ["Uni trip"],
    why_it_works:
      "Fastest video to make. Your face reacting to the day-by-day plan sells it better than the plan on its own.",
    hooks: [
      "Reading my uni trip itinerary for the first time",
      "Day 4 of this trip is unreal",
      "Wait, it's ALL included?",
    ],
    steps: [
      "Open your trip page and screenshot the best days.",
      "Use TikTok's green screen effect with the screenshots behind you.",
      "React to 3 days max: the big parties and the big activities.",
      "Say '£50 holds a spot' once, near the end.",
      "Link in bio.",
    ],
    angles: [
      { niche: "Party", how: "Pick the party nights." },
      { niche: "Adventure", how: "Pick the treks, boats and bikes." },
      { niche: "Food", how: "Pick the meals and markets." },
    ],
    caption: "day 4 though 😮‍💨 #ad @madmonkeyhostels ambassador",
    hashtags: "#madmonkey #unitrip #greenscreen #travel #studenttravel",
    effort_tags: ["Under 2 min"],
    regions: ["UK"],
  },
  {
    id: "draw-countdown",
    platforms: ["tiktok", "instagram"],
    media: "video",
    template: "draw",
    tt: "One short clip a day, same opening line.",
    ig: "Do it on stories with the Draw countdown graphic and a countdown sticker.",
    name: "Draw countdown series",
    kind: "Series",
    for: ["Giveaway"],
    why_it_works:
      "A series gives people a reason to follow you. 'Day 3 until someone at [uni] wins a free trip' builds up to the draw.",
    hooks: [
      "5 days until someone at [uni] wins a free trip",
      "Draw day. Is it you?",
      "Reminder: you still haven't entered",
    ],
    steps: [
      "Check the draw dates on your Giveaway tab.",
      "Post a short clip a day for the 5 days before: the prize, how to enter, how to stack entries.",
      "Day 1 is the prize, day 3 is '+5 for every mate', day 5 is 'last chance'.",
      "Same opening line every day, so people recognise it.",
      "After the draw, congratulate the winner (only with their OK).",
    ],
    angles: [
      { niche: "Monthly", how: "7 free nights: 'who's going where?'" },
      { niche: "Termly", how: "A free trip, any trip: 'which one would you pick?'" },
      { niche: "Mates", how: "'Get your flat in: +5 each.'" },
    ],
    caption:
      "day 3 🔔 free to enter: link in bio. #ad @madmonkeyhostels ambassador. This promotion is not sponsored, endorsed or administered by, or associated with, Instagram.",
    hashtags: "#giveaway #madmonkey #freetrip #unilife",
    effort_tags: ["No face", "Under 2 min"],
    regions: ["UK"],
  },
  {
    id: "ambassador-life",
    platforms: ["tiktok", "instagram"],
    media: "video",
    tt: "Fast clips with text on screen.",
    ig: "Great as a Reel; stories work for the raw version.",
    name: "Day in the life: uni ambassador for a hostel brand",
    kind: "Format",
    for: ["Giveaway", "Uni trip"],
    why_it_works:
      "People are nosy about side jobs. Showing yours makes you the person to ask about the trip, and it feels less like an ad.",
    hooks: [
      "I get paid to talk about travelling. Here's my day",
      "Day in the life of a uni ambassador",
      "My side hustle is sending people to Southeast Asia",
    ],
    steps: [
      "Film small moments: putting a poster up, answering a DM, a lecture, the library.",
      "Keep each clip 1–2 seconds.",
      "Text on screen explains what you do: getting your college or uni onto Mad Monkey trips.",
      "Don't show students' names, numbers or DMs.",
      "End with 'ask me anything about it' to get comments.",
    ],
    angles: [
      { niche: "Side hustle", how: "Lead with 'how I make money at uni'." },
      { niche: "Behind the scenes", how: "Show the posters and the QR codes." },
      { niche: "Q&A", how: "Answer comments with video replies." },
    ],
    caption: "ask me anything 👇 #ad @madmonkeyhostels ambassador",
    hashtags: "#dayinthelife #unilife #sidehustle #madmonkey #ambassador",
    effort_tags: ["Needs editing"],
  },
  {
    id: "would-you-rather",
    platforms: ["tiktok", "instagram"],
    media: "video",
    template: "this-or-that",
    tt: "Split screen, then answer with a stitch.",
    ig: "Do it as a story with the This or that graphic and a poll sticker.",
    name: "Would you rather (travel edition)",
    kind: "Hook",
    for: ["Any trip", "Giveaway"],
    why_it_works:
      "Two options, an instant opinion. It's easy to stitch and gets people commenting with their pick.",
    hooks: [
      "Would you rather: Ha Giang Loop or Gili T?",
      "Would you rather: 7 free nights or a free trip?",
      "Would you rather: Angkor Wat sunrise or a Bali sunset?",
    ],
    steps: [
      "Split screen with two Mad Monkey destination clips or photos.",
      "Text: 'Would you rather' plus the two options.",
      "Give people 3 seconds to decide.",
      "Ask for answers in the comments.",
      "Reply to comments with the trip that fits them.",
    ],
    angles: [
      { niche: "Prizes", how: "If Ewan has a prize running, make it one of the options." },
      { niche: "Trip vs trip", how: "Vietnam vs Indonesia." },
      { niche: "Uni rivalry", how: "'Your uni's trip or ours?'" },
    ],
    caption: "comment your pick 👇 #ad @madmonkeyhostels ambassador",
    hashtags: "#wouldyourather #madmonkey #southeastasia #travel",
    effort_tags: ["No face", "No talking", "Under 2 min"],
  },
  {
    id: "tag-the-mate",
    platforms: ["tiktok", "instagram"],
    media: "video",
    tt: "Lines over clips. Pin the link in comments.",
    ig: "Ask people to send it to the mate. Shares matter most on Reels.",
    name: "Tag the mate who…",
    kind: "Hook",
    for: ["Uni trip"],
    why_it_works:
      "Tags put the video in front of new people for free, and mates booking together is where the ladder and the £15 off kick in.",
    hooks: [
      "Tag the mate who'd lose their passport on day 1",
      "Tag who you're dragging on this trip",
      "Tag the one who'll cry at Angkor Wat",
    ],
    steps: [
      "One clip of the destination with a funny 'tag the mate who…' line.",
      "Follow with 3–4 more lines over different clips.",
      "Last line: 'every mate who books on your link gets £15 off'.",
      "Pin a comment with the link.",
      "Reply to everyone who tags someone.",
    ],
    angles: [
      { niche: "Flatmates", how: "'Tag your flat. You're all going.'" },
      { niche: "Societies", how: "'Tag your society president.'" },
      { niche: "Couples", how: "'Tag who you're taking.'" },
    ],
    caption: "you know exactly who 😂 #ad @madmonkeyhostels ambassador",
    hashtags: "#tagafriend #madmonkey #unitrip #grouptrip",
    effort_tags: ["No face", "No talking", "Under 2 min"],
    regions: ["UK"],
  },
  {
    id: "winter-break",
    platforms: ["tiktok", "instagram"],
    media: "video",
    template: "winter-break",
    name: "Winter break: going home vs. Southeast Asia",
    kind: "Format",
    for: ["Any trip"],
    regions: ["US"],
    is_pick: true,
    why_it_works:
      "Everyone's deciding what to do with winter break right now. A split screen of 'my hometown in December' against a beach in Indonesia makes the choice for them.",
    hooks: [
      "Winter break plans: option A vs option B",
      "My mom thinks I'm coming home for winter break",
      "Spending winter break in 80° instead of 30°",
    ],
    steps: [
      "Left side: a grey, cold clip from home (or your dorm window). Right side: Mad Monkey clips of the trip you're selling.",
      "Text on screen: 'Winter break: A or B?'",
      "Second beat: the route, one line ('Hanoi → Ha Giang Loop → Hoi An').",
      "End on 'link in bio' with your booking link.",
      "Reply to every 'B' comment with the link.",
    ],
    angles: [
      {
        niche: "Cold-weather schools",
        how: "The colder your campus, the harder this hits: go big on the snow.",
      },
      { niche: "Groups", how: "'Our whole floor chose B.'" },
      { niche: "Parents", how: "A fake text from mom asking when you're home, then the beach." },
    ],
    caption: "easiest decision of my life 🌴 link in bio #ad @madmonkeyhostels ambassador",
    hashtags: "#winterbreak #collegelife #southeastasia #madmonkey #studytravel",
    effort_tags: ["No talking", "Under 2 min"],
  },
  {
    id: "college-rivalry",
    platforms: ["tiktok", "instagram"],
    media: "video",
    name: "Which college travels hardest?",
    kind: "Hook",
    for: ["Competition"],
    regions: ["US"],
    why_it_works:
      "Rivalries get shared by both schools. Calling out your rival in the hook gets their students in your comments, and that pushes the video further.",
    hooks: [
      "[Your school] vs [rival]: who's actually going to Southeast Asia this winter?",
      "Calling out [rival]: we're booking first",
      "Ranking colleges by how hard they travel",
    ],
    steps: [
      "Pick your real rival school and name them in the first second.",
      "Show your school's spirit (colors, campus, the crowd) then cut to trip clips.",
      "Throw the challenge: 'first school to fill a crew wins bragging rights'. Only promise prizes Ewan has confirmed.",
      "Tag the rival school's student accounts, not the official ones.",
      "Post again whenever someone from your school books.",
    ],
    angles: [
      { niche: "Sports rivals", how: "Time it with the big game." },
      { niche: "Same city", how: "UCLA vs USC, crosstown energy." },
      { niche: "Conference", how: "Whole-conference leaderboard energy." },
    ],
    caption: "your move 👀 #ad @madmonkeyhostels ambassador",
    hashtags: "#collegerivalry #collegelife #madmonkey #winterbreak #travel",
    effort_tags: ["Under 2 min"],
  },
  {
    id: "chapter-challenge",
    platforms: ["tiktok", "instagram"],
    media: "video",
    name: "The chapter challenge",
    kind: "Series",
    for: ["Competition"],
    regions: ["US"],
    why_it_works:
      "Fraternities, sororities and sports clubs already compete at everything. Turn the Squad Leader deal into a race: first group to rally 6 sends its leader free.",
    hooks: [
      "Which chapter is getting their president to Asia for free?",
      "Day 1 of the chapter challenge",
      "We're 2 away from a free trip",
    ],
    steps: [
      "Get the leaders of 3–4 groups to sign up as Squad Leaders (rally 3 for 50% off, 6 to travel free).",
      "Post the race: a simple leaderboard on screen with each group's count.",
      "Update it on your story every time someone books.",
      "Film the moment a group hits 6.",
      "Only add extra prizes Ewan has confirmed in writing.",
    ],
    angles: [
      { niche: "Greek life", how: "Chapter vs chapter." },
      { niche: "Club sports", how: "Team vs team: winner's captain goes free." },
      { niche: "Dorms", how: "Floor vs floor." },
    ],
    caption: "the race is on 🏁 #ad @madmonkeyhostels ambassador",
    hashtags: "#greeklife #collegelife #madmonkey #squadgoals #travel",
    effort_tags: ["No face", "Under 2 min"],
  },
  {
    id: "flight-worth-it",
    platforms: ["tiktok", "instagram"],
    media: "video",
    name: "Yes the flight is long. Here's why it's worth it",
    kind: "Format",
    for: ["Any trip"],
    regions: ["US"],
    why_it_works:
      "The flight is every US student's first objection. Saying it before they do builds trust, and the payoff clips do the selling.",
    hooks: [
      "Yes, the flight to Asia is long. Watch this",
      "Things worth a long flight:",
      "POV: you land in Bali after a 20-hour travel day",
    ],
    steps: [
      "Open with something relatable: an airport, a boarding pass, a tired face.",
      "Cut fast through 5 payoff clips: the bay cruise, the Ha Giang Loop, Gili T, Angkor Wat.",
      "Text: 'once you land, it's all planned'.",
      "Don't quote flight prices: they change daily.",
      "Link in bio.",
    ],
    angles: [
      { niche: "West Coast", how: "'LAX to Asia is easier than you think.'" },
      { niche: "First-timers", how: "'My first time leaving the country.'" },
      { niche: "Value", how: "'The flight's the only thing I had to plan.'" },
    ],
    caption: "worth every hour ✈️ #ad @madmonkeyhostels ambassador",
    hashtags: "#travel #southeastasia #madmonkey #collegetravel #backpacking",
    effort_tags: ["No talking", "Needs editing"],
  },
  {
    id: "study-abroad",
    platforms: ["tiktok", "instagram"],
    media: "video",
    name: "Study abroad energy without the semester",
    kind: "Hook",
    for: ["Any trip"],
    regions: ["US"],
    why_it_works:
      "Lots of students wanted to study abroad and couldn't make it work. Two weeks over winter break gets them the same feeling.",
    hooks: [
      "Couldn't study abroad? Do this instead",
      "The study abroad experience in 14 days",
      "My friends abroad vs me over winter break",
    ],
    steps: [
      "Hook to camera or text on screen.",
      "List what they'd get: new friends from day one, 4–5 places, no planning.",
      "Show the route on a map.",
      "End with the booking link.",
      "Pin a comment answering 'how much?' with 'DM me, prices change'.",
    ],
    angles: [
      { niche: "Busy majors", how: "'For pre-meds and engineers who can't do a semester away.'" },
      { niche: "Budget", how: "'Way cheaper than a semester abroad.'" },
      { niche: "Seniors", how: "'Last winter break before real life.'" },
    ],
    caption: "the 2-week version 🌏 #ad @madmonkeyhostels ambassador",
    hashtags: "#studyabroad #collegelife #madmonkey #winterbreak #travel",
    effort_tags: ["Under 2 min"],
  },
  {
    id: "reasons-carousel",
    name: "7 reasons to do your uni's trip",
    kind: "Format",
    for: ["Uni trip"],
    regions: ["UK"],
    platforms: ["instagram", "tiktok"],
    media: "carousel",
    template: "trip-live",
    ig: "Carousels get saved and shared. Put the strongest reason on slide 2, not slide 7.",
    tt: "Use photo mode with text on each slide and a voiceover or trending sound.",
    why_it_works:
      "A list is easy to swipe, easy to screenshot and easy to send to the mate you want to bring.",
    hooks: [
      "7 reasons your group chat should book this",
      "Reasons to go that aren't 'the beach'",
      "Save this for when you're deciding",
    ],
    steps: [
      "Slide 1: the hook and the destination, using the Trip is live graphic from the Story Studio.",
      "Slides 2 to 7: one reason each. Use only things on your trip page: the people from your uni, everything on the ground in the price, weekly payments, the crew, the activities, the nights out.",
      "Use a Mad Monkey photo on each slide (the Studio has them).",
      "Last slide: the price per week and 'link in bio'. Never promise anything the trip page doesn't say.",
      "Post it, then send it to your group chats.",
    ],
    angles: [
      { niche: "Budget", how: "Lead with the weekly amount and the £50 deposit." },
      { niche: "FOMO", how: "Lead with 'who's already booked' and the spots left." },
      { niche: "Mates", how: "Lead with the £15 mates discount and the ladder." },
    ],
    caption:
      "7 reasons. Send this to the mate who needs convincing 👇 [weekly price] a week, £50 holds your spot. Link in bio.\n#ad @madmonkeyhostels ambassador",
    hashtags: "#unitrip #madmonkey #studenttravel #southeastasia #grouptrip",
    effort_tags: ["No face", "No talking", "Needs editing"],
  },
  {
    id: "included-carousel",
    name: "What's in the price (and what isn't)",
    kind: "Format",
    for: ["Uni trip"],
    regions: ["UK"],
    platforms: ["instagram", "tiktok"],
    media: "carousel",
    why_it_works:
      "People don't book when they don't know what they're paying for. Being straight about what's out (flights, insurance) earns trust.",
    hooks: [
      "What your money actually gets you",
      "Everything that's in. And the stuff that isn't.",
      "No small print: what the trip costs",
    ],
    steps: [
      "Slide 1: the hook with the total and the weekly amount from your My trip tab.",
      "Slide 2: what's in on the ground: beds, transfers, parties and activities, the 24/7 crew.",
      "Slide 3: what isn't: flights, travel insurance (required), spending money.",
      "Slide 4: how paying works: £50 holds your spot, the rest weekly or monthly, paid off before you fly.",
      "Slide 5: the refund and transfer rules, in one line, from the Sell tab. Then 'link in bio'.",
    ],
    angles: [
      { niche: "Sceptics", how: "Open with 'is it a scam? here's exactly where your money goes.'" },
      {
        niche: "Parents",
        how: "Frame it for the parent who'll be asking: the crew, the beds, the rules.",
      },
      {
        niche: "Budget",
        how: "Add up what a night out costs next to the weekly amount, honestly.",
      },
    ],
    caption:
      "No small print: what's in, what's not, how paying works. Questions? Ask me 👇\n#ad @madmonkeyhostels ambassador",
    hashtags: "#unitrip #madmonkey #studentbudget #traveltips",
    effort_tags: ["No face", "No talking", "Needs editing"],
  },
  {
    id: "day-by-day",
    name: "Day by day: our trip as a carousel",
    kind: "Series",
    for: ["Uni trip"],
    regions: ["UK"],
    platforms: ["instagram", "tiktok"],
    media: "carousel",
    template: "day",
    ig: "One Itinerary day card per slide. 14 days is a lot: pick the 6 best and say 'full plan: link in bio'.",
    tt: "Photo mode, one day per slide, with a sound that builds.",
    why_it_works: "People book what they can picture. Seeing day 4 and day 9 makes it real.",
    hooks: [
      "Day 1 to day 14 of our uni trip",
      "Here's exactly what we're doing each day",
      "Read this before you say you can't afford it",
    ],
    steps: [
      "In the Story Studio, pick 'Itinerary day card' and choose a day. Save it. Repeat for the best 6 to 8 days.",
      "Put them in order in a carousel. Day 1 first, the biggest day last.",
      "Caption: the route, the dates, the weekly price and 'link in bio'.",
      "Pin a comment: 'which day are you most excited for?'",
      "Reply to every comment. Ask people to tag who they'd go with.",
    ],
    angles: [
      { niche: "Planners", how: "Show the whole plan and the payment schedule." },
      { niche: "Party people", how: "Pick only the nights out and parties." },
      { niche: "Adventure", how: "Pick only the treks, boats and tours." },
    ],
    caption:
      "The trip, day by day 🌴 Which day are you most excited for? Link in bio.\n#ad @madmonkeyhostels ambassador",
    hashtags: "#unitrip #madmonkey #itinerary #southeastasia #studenttravel",
    effort_tags: ["No face", "No talking", "Needs editing"],
  },
  {
    id: "quote-post",
    name: "A real traveller quote",
    kind: "Format",
    for: ["Any trip"],
    platforms: ["instagram"],
    media: "photo",
    template: "quote",
    ig: "A single clean image gets saved and screenshotted. Put the caption to work: ask a question.",
    why_it_works:
      "Other people saying it is stronger than you saying it. These are quotes Mad Monkey already publishes.",
    hooks: [
      "Don't take my word for it",
      "Mia went on a Mad Monkey trip",
      "What 53,000 travellers rate us (4.9/5)",
    ],
    steps: [
      "In the Story Studio, pick 'Real traveller quote'. Choose a photo. Save it.",
      "Post it as a single photo or as the first slide of a carousel.",
      "Caption: why you picked this quote, then your own one line.",
      "Ask a question to start comments: 'Who would you drag along?'",
      "Only use quotes Mad Monkey has published. Never invent one.",
    ],
    angles: [
      { niche: "Nervous solo", how: "Pick the quote about meeting friends fast." },
      { niche: "Safety", how: "Pick the quote about feeling safe, from the Ha Giang Loop." },
      { niche: "Mates", how: "Pair it with a tag-a-mate line." },
    ],
    caption:
      '"I met 15 amazing girls who will be friends for life." Who would you bring? 👇\n#ad @madmonkeyhostels ambassador',
    hashtags: "#madmonkey #backpacking #studenttravel #grouptrip",
    effort_tags: ["No face", "No talking", "Under 2 min"],
  },
  {
    id: "giveaway-how",
    name: "How to enter in 10 seconds",
    kind: "Format",
    for: ["Giveaway"],
    regions: ["UK"],
    platforms: ["tiktok", "instagram"],
    media: "video",
    template: "enter",
    why_it_works:
      "People skip things that look like effort. Showing it takes 10 seconds, on screen, removes the doubt.",
    hooks: [
      "How I entered a free trip draw in 10 seconds",
      "Free trip to Southeast Asia. Here's the catch: there isn't one.",
      "Screen record: entering the draw",
    ],
    steps: [
      "Screen-record yourself opening your giveaway link, typing your first name, WhatsApp and email, and tapping enter.",
      "Show the +1 appear, then the +5 for every mate who gets in on your link.",
      "Text on screen: 'free to enter, 18+, uni students'.",
      "End on 'link in bio' and the next draw date from your Giveaway tab.",
      "Caption must have #ad and the Instagram line if it's on Instagram.",
    ],
    angles: [
      { niche: "Sceptics", how: "'Is it real? I entered. Here's the page.'" },
      { niche: "Mates", how: "Add: 'every mate who enters on your link is +5 for you'." },
      { niche: "Deadline", how: "Open with the days left to the next draw." },
    ],
    caption:
      "Free to enter, takes 10 seconds, link in bio. Next draw: [draw date].\n#ad @madmonkeyhostels ambassador\nThis promotion is not sponsored, endorsed or administered by, or associated with, Instagram.",
    hashtags: "#giveaway #madmonkey #freetrip #unilife",
    effort_tags: ["No face", "No talking", "Under 2 min"],
  },
  {
    id: "i-booked",
    name: "I booked it. Here's why.",
    kind: "Format",
    for: ["Uni trip"],
    regions: ["UK"],
    platforms: ["tiktok", "instagram"],
    media: "video",
    why_it_works:
      "A real person pressing book is the most persuasive thing you can post. Only do this if you have booked.",
    hooks: [
      "I just paid my £50 and I'm not even sorry",
      "POV: you press book on the uni trip",
      "Here's how I'm paying for it",
    ],
    steps: [
      "Only make this if you've actually booked: the deposit has cleared and you have your booking page.",
      "Film the moment: your booking page, your boarding pass, the progress bar.",
      "Say why you did it in one line, honestly.",
      "Show how you're paying: the weekly amount and the bar filling up.",
      "End with 'there's still [spots] spots: link in bio'.",
    ],
    angles: [
      { niche: "Budget", how: "Show exactly what you pay a week and how you fit it in." },
      { niche: "Friends", how: "Film your mates booking at the same time." },
      { niche: "Nervous", how: "Say what you were worried about first." },
    ],
    caption: "Booked 🌴 [spots] spots left. Link in bio.\n#ad @madmonkeyhostels ambassador",
    hashtags: "#unitrip #madmonkey #booked #studenttravel",
    effort_tags: ["Under 2 min"],
  },
  {
    id: "hundred-days",
    name: "The countdown series",
    kind: "Series",
    for: ["Uni trip"],
    regions: ["UK"],
    platforms: ["tiktok", "instagram"],
    media: "video",
    template: "countdown",
    why_it_works:
      "A recurring post gives people a reason to follow you. 'Day 250' feels like a story.",
    hooks: [
      "250 days until we land in [destination]",
      "Counting down to the uni trip: day [number]",
      "[number] days. Who's coming?",
    ],
    steps: [
      "Use the Days to go graphic from the Story Studio to start each post.",
      "Say the number, the place and one reason to be excited.",
      "Post at the milestones: 200, 150, 100, 50, 30, 14 and 7 days.",
      "Ask a different question each time: 'what are you packing?'.",
      "Share who's booked (only with their say-so).",
    ],
    angles: [
      { niche: "Hype", how: "Show a different photo or clip from the itinerary each time." },
      { niche: "Practical", how: "Use each post for one practical tip." },
      { niche: "FOMO", how: "Say how many spots are left at each milestone." },
    ],
    caption:
      "[number] days to go 🌴 Spots left: [spots]. Link in bio.\n#ad @madmonkeyhostels ambassador",
    hashtags: "#countdown #unitrip #madmonkey #southeastasia",
    effort_tags: ["Under 2 min"],
  },
  {
    id: "myth-bust",
    name: "Myth: group trips are for people with no friends",
    kind: "Hook",
    for: ["Any trip"],
    platforms: ["tiktok", "instagram"],
    media: "video",
    why_it_works:
      "Naming the objection out loud, then answering it, makes the people who were thinking it feel seen.",
    hooks: [
      "'Group trips are for people with no friends'",
      "I used to think group trips were cringe",
      "3 things people get wrong about group trips",
    ],
    steps: [
      "Say the myth to camera, or put it as text on screen.",
      "Answer it with true things: groups are capped at 20, you stay in Mad Monkey hostels and free time is built in.",
      "Show a Mad Monkey photo or a clip of your own crew.",
      "End with the one thing you'd say to someone who's unsure.",
      "'Link in bio' or 'DM me your questions'.",
    ],
    angles: [
      {
        niche: "Solo",
        how: "Myth: 'I'll be the only one on my own.' Most guests come solo, and the trips are built for it.",
      },
      { niche: "Party", how: "Myth: 'It's just drinking.' Show the activities." },
      {
        niche: "Control",
        how: "Myth: 'it's a coach tour.' No 60-person coaches; the group is capped at 20.",
      },
    ],
    caption: "Group trips, debunked. Questions? Ask me 👇\n#ad @madmonkeyhostels ambassador",
    hashtags: "#madmonkey #backpacking #grouptrip #studenttravel",
    effort_tags: ["Under 2 min"],
  },
  {
    id: "packing-carryon",
    name: "Two weeks in a carry-on",
    kind: "Format",
    for: ["Any trip"],
    platforms: ["tiktok", "instagram"],
    media: "video",
    why_it_works: "Packing videos are evergreen and the packing list is what people actually save.",
    hooks: [
      "Everything I'm taking for 2 weeks in Southeast Asia",
      "Packing for the uni trip (carry-on only)",
      "What I'm NOT bringing",
    ],
    steps: [
      "Lay it all out, then pack it in fast cuts.",
      "Show the list as text on screen so people can screenshot it.",
      "Keep to general advice (light clothes, a daypack, a charger). Check your airline's rules.",
      "Add one 'don't bring' for each category.",
      "End with where you're going and 'link in bio'.",
    ],
    angles: [
      { niche: "Minimal", how: "Challenge: everything in one bag." },
      { niche: "Girls", how: "Pair it with your mate for two takes." },
      { niche: "Budget", how: "Add what each thing cost." },
    ],
    caption: "Two weeks, one bag. What did I forget? 👇\n#ad @madmonkeyhostels ambassador",
    hashtags: "#packwithme #carryononly #madmonkey #studenttravel",
    effort_tags: ["Under 2 min", "Needs editing"],
  },
  {
    id: "exam-break",
    name: "The exam-season escape plan",
    kind: "Hook",
    for: ["Uni trip"],
    regions: ["UK"],
    platforms: ["tiktok", "instagram"],
    media: "video",
    why_it_works:
      "Revision season is when students most want a reason to look up. The trip is the reward.",
    hooks: [
      "What's getting me through exams",
      "Revising with the trip page open",
      "My reward for finishing finals",
    ],
    steps: [
      "Film the library, the notes, the energy drink.",
      "Cut to a Mad Monkey photo of the destination.",
      "Text: 'X days until we land in [destination]'.",
      "Say the weekly price so it feels reachable.",
      "End with 'link in bio'.",
    ],
    angles: [
      { niche: "Finalists", how: "'Last exam, then this.'" },
      { niche: "Freshers", how: "'Next summer is sorted.'" },
      { niche: "Group", how: "Film your study group and tag them." },
    ],
    caption:
      "What's keeping me going 😭 [destination] in [days] days.\n#ad @madmonkeyhostels ambassador",
    hashtags: "#examseason #unilife #madmonkey #studentlife",
    effort_tags: ["Under 2 min"],
  },
  {
    id: "meet-crew",
    name: "Meet the people going",
    kind: "Series",
    for: ["Uni trip"],
    regions: ["UK"],
    platforms: ["tiktok", "instagram"],
    media: "video",
    why_it_works:
      "People book when they know who they'll be with. Introducing the group makes it a real thing.",
    hooks: [
      "Meet the people going to [destination] with me",
      "Who's coming? A thread",
      "New booker alert",
    ],
    steps: [
      "Ask each booker if you can post them. Only post people who say yes.",
      "One short clip each: name, what they're most excited for.",
      "Use the same format each time so it becomes a series.",
      "Tag them and ask them to share it.",
      "End each with 'there's room for you: link in bio'.",
    ],
    angles: [
      { niche: "Societies", how: "Introduce a whole society that's booked." },
      { niche: "Flatmates", how: "Introduce your flat." },
      { niche: "Solo bookers", how: "'Booked alone, meet the group.'" },
    ],
    caption:
      "Meet the people going to [destination] 🌴 There's room for you: link in bio.\n#ad @madmonkeyhostels ambassador",
    hashtags: "#unitrip #madmonkey #meetthecrew #studenttravel",
    effort_tags: ["Under 2 min", "Needs editing"],
  },
  {
    id: "route-in-15",
    name: "The route in 15 seconds",
    kind: "Format",
    for: ["Any trip"],
    platforms: ["tiktok", "instagram"],
    media: "video",
    why_it_works:
      "A route is a story with a beginning and an end. Seeing the stops fly past makes people want to see them.",
    hooks: [
      "Two weeks. Four stops. Here's the route.",
      "From [first stop] to [last stop] in 15 seconds",
      "Which stop would you go for?",
    ],
    steps: [
      "Take the route from your My trip tab (or the ALL IN trip's route).",
      "One photo per stop, one second each, with the stop's name on screen.",
      "Use Mad Monkey photos from the Story Studio.",
      "Last frame: dates, weekly price and 'link in bio'.",
      "Ask: 'which stop are you most excited for?'.",
    ],
    angles: [
      { niche: "Beach", how: "Lead with the island stops." },
      { niche: "Culture", how: "Lead with the temples and cities." },
      { niche: "Party", how: "Lead with the nights out." },
    ],
    caption: "The route 🗺️ Which stop first? Link in bio.\n#ad @madmonkeyhostels ambassador",
    hashtags: "#route #southeastasia #madmonkey #studenttravel",
    effort_tags: ["No face", "No talking", "Needs editing"],
  },
  {
    id: "photo-dump",
    name: "Photo dump: what the crew gets up to",
    kind: "Format",
    for: ["Any trip"],
    platforms: ["instagram"],
    media: "carousel",
    ig: "Carousels with a messy, real photo dump feel get saved. Put 8 to 10 slides.",
    why_it_works:
      "Dumps feel real, not like adverts. Mad Monkey's own photos are what the trips actually look like.",
    hooks: ["What two weeks looks like", "Photo dump from a Mad Monkey trip", "This could be us"],
    steps: [
      "Pick 8 to 10 photos in the Story Studio (it has Mad Monkey's own photos).",
      "Post as a carousel with one line of caption.",
      "Say where each photo is from in the comments.",
      "Ask 'who's coming?'.",
      "Never claim a photo is yours if it isn't. Credit: Mad Monkey.",
    ],
    angles: [
      { niche: "Aesthetic", how: "Keep to one colour palette." },
      { niche: "Funny", how: "Caption each photo as a mood." },
      { niche: "FOMO", how: "End on the dates." },
    ],
    caption:
      "This could be us 🌴 Photos: Mad Monkey. Link in bio.\n#ad @madmonkeyhostels ambassador",
    hashtags: "#photodump #madmonkey #southeastasia #studenttravel",
    effort_tags: ["No face", "No talking", "Needs editing"],
  },
  {
    id: "allin-spotlight",
    name: "ALL IN trip spotlight",
    kind: "Series",
    for: ["Any trip"],
    platforms: ["instagram", "tiktok"],
    media: "carousel",
    template: "allin",
    ig: "Slide 1: the ALL IN trip spotlight graphic. Then the route, the best 3 moments and the booking code.",
    tt: "Photo mode with the route on slide 1 and your code on the last.",
    why_it_works: "Pick one trip a week and go deep. Specific beats generic.",
    hooks: [
      "Vietnam, 14 days: here's the route",
      "If you only do one trip this year",
      "Which one's yours?",
    ],
    steps: [
      "Pick one live ALL IN trip and make the spotlight graphic in the Story Studio.",
      "Slide 2: the route. Slide 3 to 5: the best moments from the official itinerary (Sell tab / Concierge).",
      "Last slide: the 'from' price and your booking code.",
      "Don't quote a date or price you haven't checked: use the live ones.",
      "Reply to every question in comments with the Concierge's help.",
    ],
    angles: [
      { niche: "First-timers", how: "Pick the trip with the gentlest pace." },
      { niche: "Adventure", how: "Pick the Ha Giang Loop trip." },
      { niche: "Islands", how: "Pick Indonesia or Cambodia." },
    ],
    caption:
      "[Trip]: [route], [days] days, from $[price]. DM me or use my code [CODE].\n#ad @madmonkeyhostels ambassador",
    hashtags: "#madmonkey #allin #backpacking #southeastasia",
    effort_tags: ["No face", "No talking", "Needs editing"],
  },
  {
    id: "squad-pitch",
    name: "Rally your squad",
    kind: "Hook",
    for: ["Any trip"],
    platforms: ["tiktok", "instagram"],
    media: "video",
    template: "squad",
    why_it_works:
      "Six mates is a real prize: the Squad Leader goes free. Pointing at it turns one booking into a group.",
    hooks: [
      "Get 6 mates, go free",
      "The cheapest way to do Southeast Asia",
      "Tag your squad leader",
    ],
    steps: [
      "Explain it in one line: rally 3 mates and the Squad Leader gets 50% off; rally 6 and they go free.",
      "Show a group photo, or a chat with the squad.",
      "Say who's in charge: 'the Squad Leader'.",
      "Tell people to tag theirs.",
      "'DM me to set it up.'",
    ],
    angles: [
      { niche: "Clubs", how: "Pitch it to a team captain." },
      { niche: "Flats", how: "Pitch it to the flat organiser." },
      { niche: "Fraternities and sororities", how: "Pitch it to the chapter president." },
    ],
    caption: "Rally 6 mates, go free 🙌 DM me to set it up.\n#ad @madmonkeyhostels ambassador",
    hashtags: "#squadgoals #madmonkey #backpacking #studenttravel",
    effort_tags: ["Under 2 min"],
  },
];

// Instagram Stories ---------------------------------------------------------------------------------------------

export type StickerKind =
  "poll" | "quiz" | "question" | "countdown" | "link" | "slider" | "emoji" | "music" | "mention";
export type StoryFrame = { text: string; sticker?: StickerKind; note?: string };

/** A set of stories to post in order: a short sequence with its goal, when to post it and the sticker for each frame. */
export type StoryIdea = {
  id: string;
  name: string;
  goal: string;
  /** Best time to post it. */
  when: string;
  for: IdeaFor[];
  regions?: Region[];
  frames: StoryFrame[];
  /** A Story Studio design that makes the picture for the first frame. */
  template?: string;
  /** What to add in the story itself (the caption doesn't exist on stories). */
  tip: string;
  is_pick?: boolean;
};

export const STORY_IDEAS: StoryIdea[] = [
  {
    id: "s-link-nudge",
    name: "The link nudge",
    goal: "Keep the link in front of people every day without nagging.",
    when: "Daily, usually in the evening",
    for: ["Uni trip"],
    regions: ["UK"],
    template: "trip-live",
    is_pick: true,
    frames: [
      {
        text: "Photo or graphic: 'the trip is live'",
        note: "Use the Trip is live graphic from the Studio.",
      },
      {
        text: "'Tap to see the route and book'",
        sticker: "link",
        note: "Link sticker to your trip page.",
      },
      { text: "'Questions? Ask me 👇'", sticker: "question" },
    ],
    tip: "Change the photo every day so it doesn't look like the same story. One link sticker per set is enough.",
  },
  {
    id: "s-ask",
    name: "Ask me anything",
    goal: "Get people messaging you. DMs are where bookings start.",
    when: "Monday or Tuesday evening",
    for: ["Any trip"],
    template: "question",
    frames: [
      {
        text: "Ask me anything about the trip",
        sticker: "question",
        note: "Use the Ask me anything graphic.",
      },
      {
        text: "Answer #1 (screenshot the question, hide names)",
        note: "Reply on screen, with your face or text.",
      },
      { text: "Answer #2", note: "Keep each answer under 15 seconds." },
      { text: "Answer #3 and 'more in my DMs'", sticker: "link" },
    ],
    tip: "Never show someone's name or number without asking. If you don't know the answer, say you'll find out and use the Concierge or Ask Ewan.",
  },
  {
    id: "s-this-or-that",
    name: "This or that",
    goal: "The quickest engagement of the week: one tap to vote.",
    when: "Wednesday",
    for: ["Any trip"],
    template: "this-or-that",
    frames: [
      {
        text: "Two destinations, two photos",
        sticker: "poll",
        note: "Use the This or that graphic. Poll sticker over the bottom.",
      },
      { text: "'Results are in!' with the winner", note: "Share the result and tag a few voters." },
      { text: "'Want to go to the winner? Link here'", sticker: "link" },
    ],
    tip: "Pick two real choices: Bali or Vietnam, beach or temples. Reply to people who vote.",
  },
  {
    id: "s-spots",
    name: "Spots update",
    goal: "Real scarcity: show how many are left.",
    when: "Friday, once a week",
    for: ["Uni trip"],
    regions: ["UK"],
    template: "spots",
    frames: [
      { text: "The spots board", note: "Use the Spots left graphic: it shows the live number." },
      { text: "'Spots are gone the moment a £50 deposit clears'", sticker: "link" },
    ],
    tip: "Only post it with the real number. Never say 'almost gone' when it isn't.",
  },
  {
    id: "s-draw",
    name: "Giveaway draw countdown",
    goal: "Get people entering before each draw.",
    when: "Every day for the last 5 days before each draw",
    for: ["Giveaway"],
    regions: ["UK"],
    template: "draw",
    frames: [
      {
        text: "The days-to-go graphic",
        note: "Use the Draw countdown graphic: it shows the live days.",
      },
      {
        text: "'Not in yet? It takes 10 seconds'",
        sticker: "link",
        note: "Link sticker to your giveaway page.",
      },
      { text: "'Remind me' for the draw day", sticker: "countdown" },
    ],
    tip: "Keep the disclaimers on: #ad and the Instagram line. The graphics have them.",
  },
  {
    id: "s-enter",
    name: "How to enter, in 3 taps",
    goal: "Turn 'what is this?' into an entry.",
    when: "Start of the week",
    for: ["Giveaway"],
    regions: ["UK"],
    template: "enter",
    frames: [
      { text: "'Free trip. Here's how to enter'", note: "Use the How to enter graphic." },
      {
        text: "Screen-record: your giveaway page, first name, WhatsApp, enter",
        note: "Takes 10 seconds on camera.",
      },
      { text: "'Every mate on your link is +5'", sticker: "link" },
    ],
    tip: "Say it's free and 18+. Don't say anything about winning odds.",
  },
  {
    id: "s-share",
    name: "Share it to your story: +3",
    goal: "Use the weekly +3 entries to spread the giveaway.",
    when: "Once a week, when you post your giveaway post",
    for: ["Giveaway"],
    regions: ["UK"],
    template: "giveaway",
    frames: [
      {
        text: "'Share this post to your story and you get +3 entries'",
        note: "Use the Win a free trip graphic.",
      },
      { text: "'Tag @madmonkeyhostels so we can see it'", sticker: "mention" },
    ],
    tip: "Stick to what the giveaway page says. Check the entry rules before you promise anything.",
  },
  {
    id: "s-quiz",
    name: "Which trip are you?",
    goal: "Quizzes get answered, and the answer tells you what to pitch.",
    when: "Any evening",
    for: ["Any trip"],
    frames: [
      {
        text: "'Which trip is your vibe?' (4 options)",
        sticker: "quiz",
        note: "Beach, temples, motorbikes, parties.",
      },
      { text: "'Here's what each one means'", note: "One line per destination from the Sell tab." },
      { text: "'DM me your answer and I'll match you'", sticker: "question" },
    ],
    tip: "When someone DMs their answer, take it to the Concierge for the best match.",
  },
  {
    id: "s-mates",
    name: "Bring your mates",
    goal: "Turn one interested person into a group.",
    when: "Thursday",
    for: ["Uni trip"],
    regions: ["UK"],
    template: "mates",
    frames: [
      { text: "The mates ladder", note: "Use the Bring your mates graphic." },
      { text: "'Who are you bringing? Tag them'", sticker: "mention" },
      { text: "'Your link is in my story'", sticker: "link" },
    ],
    tip: "£15 off for each mate who books on someone's link, and the ladder perks: keep to what's on the graphic.",
  },
  {
    id: "s-squad",
    name: "Squad Leader",
    goal: "Pitch the free-trip deal to the person who organises.",
    when: "Mid-week",
    for: ["Any trip"],
    template: "squad",
    frames: [
      { text: "'Rally 6 mates, go free'", note: "Use the Squad Leader graphic." },
      { text: "'Who's your group's organiser? Tag them'", sticker: "mention" },
      { text: "'DM me to set it up'", sticker: "question" },
    ],
    tip: "This is for ALL IN trips. Terms come with the application: send them to Ewan.",
  },
  {
    id: "s-days",
    name: "One day at a time",
    goal: "Tease the itinerary a day at a time.",
    when: "A different day every day for a week",
    for: ["Uni trip"],
    regions: ["UK"],
    template: "day",
    frames: [
      {
        text: "'Day 4:' the day card",
        note: "Use the Itinerary day card. Change the day each time.",
      },
      { text: "'Which day are you most excited for?'", sticker: "poll" },
      { text: "'See the whole trip'", sticker: "link" },
    ],
    tip: "Only post days from your official itinerary. Don't add things that aren't on it.",
  },
  {
    id: "s-slider",
    name: "How excited are you?",
    goal: "A zero-effort tap that tells you who's warm.",
    when: "Weekend",
    for: ["Any trip"],
    frames: [
      {
        text: "'How excited are you for [destination]?'",
        sticker: "slider",
        note: "Emoji slider on a photo.",
      },
      { text: "'Everyone at 100%: here's the link'", sticker: "link" },
    ],
    tip: "Message the ones who go high: they're your warmest leads.",
  },
  {
    id: "s-myth",
    name: "Myth or fact",
    goal: "Answer the objection people won't say out loud.",
    when: "Any evening",
    for: ["Any trip"],
    frames: [
      {
        text: "'Group trips are for people with no friends'",
        sticker: "poll",
        note: "Myth / fact poll.",
      },
      {
        text: "The honest answer, in 15 seconds",
        note: "Groups capped at 20, hostels, free time.",
      },
      { text: "'Questions? Ask me'", sticker: "question" },
    ],
    tip: "Keep it to things you know are true. If you're not sure, ask the Concierge.",
  },
  {
    id: "s-booker",
    name: "Booker shout-out",
    goal: "Social proof, and a reason for the booker to share it.",
    when: "As each person books",
    for: ["Uni trip"],
    regions: ["UK"],
    frames: [
      { text: "'[Name] just booked!'", sticker: "mention", note: "Only post people who said yes." },
      { text: "'[X] spots left'", sticker: "link" },
    ],
    tip: "Ask first. Congratulate them in the story so they share it.",
  },
  {
    id: "s-poster",
    name: "Poster scan challenge",
    goal: "Get the posters on campus scanned and shared.",
    when: "After you've put posters up",
    for: ["Giveaway"],
    regions: ["UK"],
    frames: [
      {
        text: "Photo of the poster in the library or SU",
        note: "Check your uni's rules before you put one up.",
      },
      { text: "'Scan it, enter, post your screenshot'", sticker: "link" },
    ],
    tip: "Each poster QR is tagged, so Ewan can see which spot works best.",
  },
  {
    id: "s-winter",
    name: "Winter break: A or B",
    goal: "Own the winter-break decision.",
    when: "Late October to early December",
    for: ["Any trip"],
    regions: ["US"],
    template: "winter-break",
    frames: [
      { text: "'Winter break: A or B?'", sticker: "poll", note: "Use the Winter break graphic." },
      { text: "'B is a crew of ~20 and a free pre-night: DM me'", sticker: "question" },
      { text: "Your booking code and link", sticker: "link" },
    ],
    tip: "Lead with the experience, not the drinking: lots of students are under 21.",
  },
  {
    id: "s-countdown",
    name: "Departure countdown",
    goal: "A running countdown to the trip, so people follow along.",
    when: "At each milestone",
    for: ["Uni trip"],
    regions: ["UK"],
    template: "countdown",
    frames: [
      {
        text: "The days-to-go graphic",
        sticker: "countdown",
        note: "Use the Days to go graphic and a countdown sticker.",
      },
      { text: "'Spots left'", sticker: "link" },
    ],
    tip: "Post at 100, 50, 30, 14 and 7 days.",
  },
];

export const STICKER_LABEL: Record<StickerKind, string> = {
  poll: "Poll sticker",
  quiz: "Quiz sticker",
  question: "Question box",
  countdown: "Countdown sticker",
  link: "Link sticker",
  slider: "Emoji slider",
  emoji: "Emoji reaction",
  music: "Music",
  mention: "Mention sticker",
};

// The weekly rhythm ------------------------------------------------------------------------------------------------

export type PlanDay = {
  day: string;
  kind: "story" | "tiktok" | "carousel" | "reel";
  label: string;
  id: string;
  idea: string;
  story?: boolean;
};
/** Which posting week it is, counted in Mondays from 5 January 2026, so the plan changes every Monday. */
export function planWeek(now = Date.now()): number {
  return Math.floor((now - Date.UTC(2026, 0, 5)) / (7 * 86_400_000));
}

/** A posting week that changes every week: the same rhythm, new picks. An active page is a good page. */
export function weekPlan(week: number, region: Region): PlanDay[] {
  const pick = <T>(list: T[], offset: number) => list[(week * 3 + offset) % list.length]!;
  // These need real people who've booked, so the plan never asks for them: pick them yourself when it's true.
  const NEEDS_BOOKERS = new Set(["s-booker", "i-booked", "meet-crew"]);
  const feed = CONTENT_IDEAS.filter(
    (i) => (!i.regions || i.regions.includes(region)) && !NEEDS_BOOKERS.has(i.id),
  );
  const stories = STORY_IDEAS.filter(
    (i) => (!i.regions || i.regions.includes(region)) && !NEEDS_BOOKERS.has(i.id),
  );
  const videos = feed.filter((i) => i.media === "video");
  const carousels = feed.filter((i) => i.media !== "video");
  const s = (n: number) => pick(stories, n);
  return [
    { day: "Mon", kind: "story", label: "Story set", id: s(0).id, idea: s(0).name, story: true },
    {
      day: "Tue",
      kind: "tiktok",
      label: "TikTok / Reel",
      id: pick(videos, 1).id,
      idea: pick(videos, 1).name,
    },
    { day: "Wed", kind: "story", label: "Story set", id: s(2).id, idea: s(2).name, story: true },
    {
      day: "Thu",
      kind: "carousel",
      label: "Carousel or post",
      id: pick(carousels, 3).id,
      idea: pick(carousels, 3).name,
    },
    { day: "Fri", kind: "story", label: "Story set", id: s(4).id, idea: s(4).name, story: true },
    {
      day: "Sat",
      kind: "reel",
      label: "TikTok / Reel",
      id: pick(videos, 5).id,
      idea: pick(videos, 5).name,
    },
    { day: "Sun", kind: "story", label: "Story set", id: s(6).id, idea: s(6).name, story: true },
  ];
}
