// Content ideas for ambassadors, in Early's trend-card shape (Early: Ewan's
// TikTok trends app). These are formats that keep working on student TikTok
// and Reels, written for Mad Monkey. They are not live trend data: no growth
// figures, no sounds that may have died. Edit or add to them here. `regions`
// limits an idea to UK or US ambassadors; left out, everyone sees it.

import type { Region } from "./region";

export type Effort = "No face" | "No talking" | "Under 2 min" | "Needs editing";
export type IdeaFor = "Giveaway" | "Uni trip" | "Any trip" | "Competition";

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
  /** The one to make first. */
  is_pick?: boolean;
};

export const CONTENT_IDEAS: ContentIdea[] = [
  {
    id: "group-chat",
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
    caption: "the group chat trip that actually happened 🌴 link in bio #ad Mad Monkey ambassador",
    hashtags: "#madmonkey #unitrip #southeastasia #grouptrip #studenttravel #backpacking",
    effort_tags: ["No face", "No talking", "Under 2 min"],
  },
  {
    id: "weekly-price",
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
      "did the maths so you don't have to 🧮 flights not included, everything on the ground is. #ad Mad Monkey ambassador",
    hashtags: "#madmonkey #studentbudget #unitrip #travelonabudget #studenttravel",
    effort_tags: ["No face", "Under 2 min"],
    regions: ["UK"],
  },
  {
    id: "campus-interview",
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
      "the answers 😭 it's actually free to enter: link in bio. #ad Mad Monkey ambassador. This promotion is not sponsored, endorsed or administered by, or associated with, Instagram.",
    hashtags: "#madmonkey #giveaway #campus #streetinterview #unilife",
    effort_tags: ["Needs editing"],
    regions: ["UK"],
  },
  {
    id: "ranking",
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
    caption: "fight me in the comments 👇 #ad Mad Monkey ambassador",
    hashtags: "#madmonkey #southeastasia #tierlist #backpacking #studenttravel",
    effort_tags: ["No face", "Under 2 min"],
  },
  {
    id: "first-solo",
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
    caption: "save this for later 📌 #ad Mad Monkey ambassador",
    hashtags: "#travelfirsttime #studenttravel #madmonkey #traveltips #backpacking",
    effort_tags: ["No talking", "Under 2 min"],
  },
  {
    id: "green-screen",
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
    caption: "day 4 though 😮‍💨 #ad Mad Monkey ambassador",
    hashtags: "#madmonkey #unitrip #greenscreen #travel #studenttravel",
    effort_tags: ["Under 2 min"],
    regions: ["UK"],
  },
  {
    id: "draw-countdown",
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
      "day 3 🔔 free to enter: link in bio. #ad Mad Monkey ambassador. This promotion is not sponsored, endorsed or administered by, or associated with, Instagram.",
    hashtags: "#giveaway #madmonkey #freetrip #unilife",
    effort_tags: ["No face", "Under 2 min"],
    regions: ["UK"],
  },
  {
    id: "ambassador-life",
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
    caption: "ask me anything 👇 #ad Mad Monkey ambassador",
    hashtags: "#dayinthelife #unilife #sidehustle #madmonkey #ambassador",
    effort_tags: ["Needs editing"],
  },
  {
    id: "would-you-rather",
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
    caption: "comment your pick 👇 #ad Mad Monkey ambassador",
    hashtags: "#wouldyourather #madmonkey #southeastasia #travel",
    effort_tags: ["No face", "No talking", "Under 2 min"],
  },
  {
    id: "tag-the-mate",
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
    caption: "you know exactly who 😂 #ad Mad Monkey ambassador",
    hashtags: "#tagafriend #madmonkey #unitrip #grouptrip",
    effort_tags: ["No face", "No talking", "Under 2 min"],
    regions: ["UK"],
  },
  {
    id: "winter-break",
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
    caption: "easiest decision of my life 🌴 link in bio #ad Mad Monkey ambassador",
    hashtags: "#winterbreak #collegelife #southeastasia #madmonkey #studytravel",
    effort_tags: ["No talking", "Under 2 min"],
  },
  {
    id: "college-rivalry",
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
    caption: "your move 👀 #ad Mad Monkey ambassador",
    hashtags: "#collegerivalry #collegelife #madmonkey #winterbreak #travel",
    effort_tags: ["Under 2 min"],
  },
  {
    id: "chapter-challenge",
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
    caption: "the race is on 🏁 #ad Mad Monkey ambassador",
    hashtags: "#greeklife #collegelife #madmonkey #squadgoals #travel",
    effort_tags: ["No face", "Under 2 min"],
  },
  {
    id: "flight-worth-it",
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
    caption: "worth every hour ✈️ #ad Mad Monkey ambassador",
    hashtags: "#travel #southeastasia #madmonkey #collegetravel #backpacking",
    effort_tags: ["No talking", "Needs editing"],
  },
  {
    id: "study-abroad",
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
    caption: "the 2-week version 🌏 #ad Mad Monkey ambassador",
    hashtags: "#studyabroad #collegelife #madmonkey #winterbreak #travel",
    effort_tags: ["Under 2 min"],
  },
];
