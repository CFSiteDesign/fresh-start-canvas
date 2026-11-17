// Sales playbooks for ambassadors. Every fact here comes from the Concierge's
// section 1 (docs/concierge/INSTRUCTIONS-v4.2.md) or the uni trip rules in
// supabase/functions/_shared/student. Same cardinal rule as the Concierge: if
// it isn't confirmed, it goes to Ewan. Prices aren't written here because
// they change: the Concierge and My trip show the live ones.

import type { Region } from "./region.ts";
import { AFTER_TRIP, LADDER } from "../student/trip.ts";

export type Playbook = {
  id: string;
  title: string;
  sub: string;
  group: "Basics" | "Trips" | "Conversations" | "Master class";
  /** Who sees it. Left out: everyone. */
  regions?: Region[];
  sections: { heading: string; points: string[]; say?: string }[];
};

export const PLAYBOOKS: Playbook[] = [
  {
    id: "talk-about-us",
    title: "How to talk about Mad Monkey",
    sub: "Who we are in one breath, and how to sound like it.",
    group: "Basics",
    sections: [
      {
        heading: "The one-liner",
        points: [
          "Trips that make it out of the group chat.",
          "You join a crew of about 20, with zero planning, real Mad Monkey beds and a party atmosphere.",
        ],
        say: "Mad Monkey do group trips round Southeast Asia: you join a crew of about 20, everything's planned, you stay in their hostels and it's a proper laugh. It's the trip that actually makes it out of the group chat.",
      },
      {
        heading: "Why people trust us",
        points: [
          "Rated 4.9/5 by 53,000+ Mad Monkey travellers.",
          "25+ hostels across 7 countries: Cambodia, Indonesia, Laos, the Philippines, Thailand, Vietnam and Australia.",
          "Running since 2011, with 150+ tours and experiences.",
          "A 24/7 local crew on every trip.",
        ],
      },
      {
        heading: "How to sound",
        points: [
          "Backpacker to backpacker: friendly, high energy, never corporate or pushy.",
          "1–3 emojis, not a wall of them.",
          "Answer their actual question first, then give one next step.",
          "Talk about the experience (the people, the places), not just the price.",
        ],
      },
    ],
  },
  {
    id: "uni-trip",
    title: "Selling your uni trip",
    sub: "Your uni's own end-of-year trip: what to lead with and what to say.",
    group: "Trips",
    regions: ["UK"],
    sections: [
      {
        heading: "Lead with",
        points: [
          "It's your uni's own trip: people they know, the end of the year, limited spots.",
          "£50 holds a spot. The rest goes weekly or monthly, all paid off 30 days before they fly.",
          "The weekly price is the headline. Check it on My trip the day you post, because it changes as departure gets closer.",
          "Everything on the ground is in: beds, transfers, the parties and the activities.",
        ],
        say: "It's our uni's own trip at the end of the year, so you'll know loads of people on it. £50 holds your spot and you pay the rest off weekly, so it's done before you fly. Spots are limited though. Want the link?",
      },
      {
        heading: "Be straight about",
        points: [
          "Flights aren't included (unless My trip says they are for your uni).",
          "A spot only counts once the deposit clears. Until then it isn't held, so don't tell anyone it is.",
          "Refunds: the £50 deposit isn't refundable. What they've paid on top is fully refundable until they've paid 35% of the trip (the deposit counts), and never within 30 days of departure. After 35%, nothing's refundable. Actually cancelling or changing a booking goes to Ewan.",
        ],
      },
      {
        heading: "Use the mates ladder",
        points: [
          "Every mate who books on someone's link gets £15 off.",
          `The person who brought them climbs the ladder: ${LADDER.map((r) => `${r.mates} ${r.mates === 1 ? "mate" : "mates"}, ${r.you.charAt(0).toLowerCase()}${r.you.slice(1).replace(" your trip", "")}`).join(". ")}.`,
          `Sell the whole group chat: they're all doing Southeast Asia this summer anyway, so start it together on the trip. Everyone on it gets ${AFTER_TRIP.percent}% off Mad Monkey beds for ${AFTER_TRIP.days} days after, to keep going.`,
          "Whoever brings the most mates at your uni goes free.",
          "Find the student who's organising their flat or society, and sell to them first.",
        ],
      },
    ],
  },
  {
    id: "vietnam",
    title: "How to sell the Vietnam trip",
    sub: "Vietnam North to Central, and the 7-day version for tighter budgets.",
    group: "Trips",
    sections: [
      {
        heading: "The trip",
        points: [
          "14 days: Hanoi → Lan Ha Bay → Ha Giang Loop → Danang → Hoi An.",
          "Highlights: Hanoi's Old Quarter, an overnight bay cruise, motorbikes on the Ha Giang Loop, lantern-lit Hoi An.",
          "Best for: the full north-to-central bucket list, adventure plus culture plus nightlife, 2+ weeks off.",
        ],
        say: "The Vietnam one's 14 days: Hanoi, an overnight bay cruise, motorbikes on the Ha Giang Loop and then lantern-lit Hoi An. It's the full bucket list. What sort of dates are you thinking?",
      },
      {
        heading: "Shorter or cheaper",
        points: [
          "The Vietnam 7-Day Adventure is Hanoi → Ha Giang Loop. It's the lowest entry price of any ALL IN trip and good for about a week off.",
          "Just want the loop? The Ha Giang Loop tour runs from Mad Monkey Hanoi. Lead with the 4 days / 3 nights version.",
          "\"The Vietnam one\" usually means the 14-day. If they mention money or a week off, it's the 7-day. If it's not clear, ask.",
        ],
      },
      {
        heading: "Prices and dates",
        points: [
          "Ask the Concierge for the live 'from' price, and make a link on the Booking link tab.",
          "Never give a departure date from memory: ask their travel window and check.",
          "Licences and insurance for the motorbikes go to Ewan. Never advise on them.",
        ],
      },
    ],
  },
  {
    id: "indonesia",
    title: "How to sell the Bali trip",
    sub: "Indonesia Island Hopping, and the 7-day Gili T and Lombok version.",
    group: "Trips",
    sections: [
      {
        heading: "The trip",
        points: [
          "12 days: Bali → Gili T → Lombok → Uluwatu.",
          "Highlights: sunset at Uluwatu, a pre-dawn Mt Batur trek, Nusa Penida island hopping, a Gili T bike tour, surf camp at Kuta Lombok.",
          "Best for: island hopping, beaches, surf, big party energy, first-timers who want the full Bali experience.",
        ],
        say: "The Bali trip's 12 days of island hopping: Bali, Gili T, Lombok and Uluwatu, with a sunrise volcano trek and surf camp thrown in. You're with a crew of about 20 the whole way. When are you thinking of going?",
      },
      {
        heading: "Shorter",
        points: [
          "The 7-day Gili T + Kuta Lombok trip is for less time off, a tighter budget, or adding onto Bali plans they already have.",
        ],
      },
    ],
  },
  {
    id: "cambodia",
    title: "How to sell the Cambodia trip",
    sub: "Coast to Coast: temples, then islands.",
    group: "Trips",
    sections: [
      {
        heading: "The trip",
        points: [
          "14 days: Phnom Penh → Siem Reap → Koh Rong → Koh Sdach.",
          "Highlights: Angkor Wat, island life on Koh Rong, remote Koh Sdach, a closing community BBQ with the local team.",
          "Best for: temples plus islands, an off-the-beaten-path vibe, a mid budget.",
        ],
        say: "Cambodia's 14 days: Angkor Wat, then island life on Koh Rong and Koh Sdach, finishing with a BBQ with the local team. It's temples and beaches without the crowds. Fancy it?",
      },
    ],
  },
  {
    id: "tbc-trips",
    title: "Laos (new) and Thailand (private)",
    sub: "Laos has just gone on sale; Thailand is only sold in private chats.",
    group: "Trips",
    sections: [
      {
        heading: "Laos Ultimate: now on sale",
        points: [
          "Laos Ultimate is 10 days: Luang Prabang → Nong Khiaw → Muang Ngoi → Luang Prabang → Vang Vieng.",
          "Highlights: Kuang Si Falls, a mountain-top camp above Nong Khiaw, a river village homestay in Muang Ngoi, a sunset paramotor flight and tubing in Vang Vieng.",
          "It leaves every week. The live dates and price are on the Booking link tab and in the Concierge: never quote one from memory.",
          "It's the one for people who've done Thailand or Bali, or want somewhere off the usual route.",
        ],
        say: "Laos Ultimate's just gone on sale: 10 days from Luang Prabang to Vang Vieng, with Kuang Si Falls, a mountain camp, a river village homestay and a sunset paramotor flight. It leaves every week. What dates are you thinking? I'll send you a link with your spot ready.",
      },
      {
        heading: "Thailand: private chats only",
        points: [
          "Thailand is on sale, but only through private sale for now. Mad Monkey can't advertise it yet.",
          "Never post about it, put it in a story, a caption or a group chat, or recommend it to people who haven't asked.",
          "If someone asks you about it in a private chat, you can talk about it. Ask the Concierge for the details and the link.",
          "If you're writing a post or caption about 'our trips', leave Thailand out.",
        ],
        say: "Yes, Thailand's possible. I can't put details out publicly, but I can tell you about it here. When were you thinking?",
      },
    ],
  },
  {
    id: "objections",
    title: 'Handling "yeah but…"',
    sub: "The things students say, and what to say back.",
    group: "Conversations",
    regions: ["UK"],
    sections: [
      {
        heading: '"It\'s too expensive"',
        points: [
          "Reframe on value: beds, transfers, boats, every activity, meals as per the itinerary and loads of free drinks are in. Flights and insurance aren't.",
          "For your uni trip: £50 today, the rest weekly.",
          "For ALL IN trips: offer the cheapest fit (the 7-day Vietnam or 7-day Indonesia), the deposit and payment plans.",
          "Got mates? The ladder (uni trip) or Squad Leader deal (ALL IN) makes it cheaper.",
        ],
        say: "Honestly when you add it up it's mostly sorted: beds, transfers, activities and loads of drinks are in, so you spend way less out there. And it's £50 now then weekly, so you're not finding it all at once.",
      },
      {
        heading: '"I don\'t know anyone going" / "I\'m nervous"',
        points: [
          "It's built for exactly that. A crew of about 20 means nobody's solo for long.",
          "There's a 24/7 local crew on every trip.",
        ],
        say: "That's literally who it's for 😂 you're with about 20 people from day one, so you won't be on your own for long.",
      },
      {
        heading: '"Is it just partying?"',
        points: [
          "There's a party atmosphere, yes, but every trip has real activities, culture and beaches. Name the specific highlights from the trip's playbook.",
        ],
      },
      {
        heading: '"My parents are worried"',
        points: [
          "There's a 24/7 local crew, and they stay in Mad Monkey hostels every night.",
          "For visas, jabs and safety, point them to gov.uk/foreign-travel-advice and their GP or a travel clinic. Don't advise beyond that.",
        ],
      },
      {
        heading: '"What if I can\'t go?"',
        points: [
          "ALL IN trips: the $99 deposit isn't refundable. The balance is fully refundable up to 60 days before departure, 50% between 60 and 30 days, and not within 30 days.",
          "Or they can transfer the whole spot to someone else for free, up to the day before.",
          "Hostel stays have their own cancellation rules: check the hostel's page.",
          "Your uni trip is different: the £50 deposit isn't refundable, and the rest is fully refundable only until they've paid 35% of the trip (the deposit counts), never within 30 days of departure. After 35%, nothing's refundable.",
          "To actually cancel or change a booking, it goes to Ewan.",
        ],
      },
      {
        heading: '"My mates aren\'t sure"',
        points: [
          "Get them all in a chat and send the trip link there.",
          "Point out that every mate who books on their link gets £15 off, and the organiser climbs the ladder.",
        ],
      },
    ],
  },
  {
    id: "close",
    title: "How to close the deal",
    sub: 'From "sounds sick" to a paid deposit.',
    group: "Conversations",
    regions: ["UK"],
    sections: [
      {
        heading: "Do",
        points: [
          "Give one next step, not three. Usually: 'want the link?' or 'what dates are you thinking?'",
          "Send the link while they're keen: in the DM, in the moment, not 'later'.",
          "Ask who they'd go with. Groups book, and the organiser brings everyone else.",
          "Follow up once, a couple of days later, with something new: spots left, a draw coming up, a mate who's booked.",
          "Use real scarcity only. The spots count on My trip is live.",
        ],
        say: "Want me to send you the link now? It's £50 to hold your spot and you can sort the rest weekly.",
      },
      {
        heading: "Hand it to Ewan when",
        points: [
          "They want to book an ALL IN trip or have a spot held.",
          "They're a group of 10 or more.",
          "They want a price that isn't a listed 'from' price, or a discount that isn't written down.",
          "It's about refunds, cancellations or changes to a booking.",
          "It's about visas, jabs, insurance, licences or anything medical.",
          "The Concierge does this for you: paste their message in and it writes the handoff.",
        ],
      },
      {
        heading: "Don't",
        points: [
          "Chase more than twice.",
          "Promise a spot, a discount, a refund or a date.",
          "Pressure anyone who's said no.",
        ],
      },
    ],
  },
  {
    id: "rules",
    title: "The rules",
    sub: "Short, and they matter.",
    group: "Basics",
    sections: [
      {
        heading: "Never lie to close",
        points: [
          "If it isn't on the trip page, in these playbooks or confirmed by the Concierge, you don't say it. A lost sale is fine; a made-up fact isn't.",
          "'I'll check with Ewan' is always a good answer.",
        ],
      },
      {
        heading: "Label your posts",
        points: [
          "Anything you post for Mad Monkey needs '#ad' or 'Mad Monkey ambassador'. That's the law for paid promotion.",
          "Giveaway posts on Instagram also need: 'This promotion is not sponsored, endorsed or administered by, or associated with, Instagram.'",
          "The captions on Ready to post already include both.",
        ],
      },
      {
        heading: "Look after people's details",
        points: [
          "Only pass on a student's number or email if they've said they're happy to be contacted.",
          "Never post anyone's name, number or DMs.",
          "Your commission is between you and Mad Monkey: don't put it in messages to students.",
        ],
      },
    ],
  },
  {
    id: "us-students",
    title: "Selling to US students",
    sub: "What's different in the US, and what to lead with.",
    group: "Basics",
    regions: ["US"],
    sections: [
      {
        heading: "Lead with",
        points: [
          "Winter break. It's Southeast Asia's dry season, and it's the one long gap in the college year.",
          "Adventure first: the Ha Giang Loop by motorbike, island hopping in Indonesia, sunrise at Angkor Wat.",
          "Zero planning: transfers, beds, activities and a 24/7 local crew are sorted, so the only thing they book is the flight.",
          "A crew of about 20, so they won't be on their own even if their friends bail.",
        ],
        say: "Instead of going home for winter break, a crew of us are doing Southeast Asia: motorbikes on the Ha Giang Loop, island hopping, the lot. Everything's planned for you, you just get the flight. Want the details?",
      },
      {
        heading: "Be straight about",
        points: [
          "Flights aren't included, and from the US they're the biggest cost. Say so up front: it builds trust.",
          "Prices are 'from' prices in US dollars. Get the live one from the Concierge.",
          "Never give a departure date from memory. Check the Booking link tab for real winter departures.",
        ],
      },
      {
        heading: "Keep it campus-friendly",
        points: [
          "Lots of college students are under 21. Talk about the places and the people, not the drinking.",
          "Don't put up posters or run anything on campus without checking your college's rules.",
        ],
      },
    ],
  },
  {
    id: "competition",
    title: "Use the competition",
    sub: "Groups, rivalries and leaderboards sell trips.",
    group: "Basics",
    regions: ["US"],
    sections: [
      {
        heading: "Why it works",
        points: [
          "Nobody books a trip alone. A group challenge gets a whole chapter, team or club deciding together.",
          "Rivalry is free marketing: 'which school travels hardest?' gets shared by both sides.",
          "The Squad Leader deal is the prize that already exists: rally 3 mates and the leader gets 50% off, rally 6 and they travel free.",
        ],
      },
      {
        heading: "How to run one",
        points: [
          "Pick groups that already compete: fraternities and sororities, sports clubs, dorm floors.",
          "Make the leader of each group your Squad Leader, and send them your booking link.",
          "Post the race: which group gets to 6 first. Update it on your story.",
          "Only offer prizes Ewan has confirmed in writing. Any giveaway or prize draw needs his OK first, because US contest rules are strict.",
        ],
        say: "Quick one: whoever gets 6 of their chapter booked on the winter trip goes free. Want to be your chapter's Squad Leader?",
      },
    ],
  },
  {
    id: "us-objections",
    title: 'Handling "yeah but…" (US)',
    sub: "What US students say, and what to say back.",
    group: "Conversations",
    regions: ["US"],
    sections: [
      {
        heading: '"The flight is so expensive"',
        points: [
          "Agree, then reframe: once they land, beds, transfers, boats, activities and meals as per the itinerary are covered, and Southeast Asia is cheap to spend in.",
          "West Coast airports usually have the best routes to Asia.",
          "Book flights early, and use the deposit and payment plans for the trip itself.",
          "Squad Leader: rally 3 mates for 50% off, 6 to travel free.",
        ],
        say: "Yeah, the flight's the big one. But once you land it's basically all covered: beds, transfers, boats, the activities. And if you get 3 friends on it you get 50% off the trip.",
      },
      {
        heading: '"My parents won\'t let me"',
        points: [
          "There's a 24/7 local crew, and they stay in Mad Monkey hostels every night. Mad Monkey has been running since 2011 and is rated 4.9/5 by 53,000+ travellers.",
          "For visas, vaccinations and safety, point them to travel.state.gov and their doctor. Don't advise beyond that.",
        ],
      },
      {
        heading: '"What if I can\'t go?"',
        points: [
          "The $99 deposit isn't refundable. The balance is fully refundable up to 60 days before departure, 50% between 60 and 30 days, and not within 30 days.",
          "Or they can transfer the whole spot to someone else for free, up to the day before.",
          "Anything else about refunds or changes goes to Ewan.",
        ],
      },
      {
        heading: '"I don\'t know anyone going"',
        points: [
          "It's built for that: a crew of about 20 from day one.",
          "Or make it a group challenge: see 'Use the competition'.",
        ],
      },
    ],
  },
  {
    id: "us-close",
    title: "How to close the deal (US)",
    sub: 'From "that looks sick" to a deposit.',
    group: "Conversations",
    regions: ["US"],
    sections: [
      {
        heading: "Do",
        points: [
          "One next step: 'what dates over winter break?' or 'want the link?'",
          "Make the link on the Booking link tab while they're keen. It carries your code, so the booking counts for you.",
          "Ask who they'd go with, and make the organiser the Squad Leader.",
          "Follow up once, a couple of days later, with something new.",
        ],
        say: "Want me to send you the link for the winter dates? The deposit holds your spot and you can sort the rest on a payment plan.",
      },
      {
        heading: "Hand it to Ewan when",
        points: [
          "They're a group of 10 or more.",
          "They want a price that isn't a listed 'from' price, or a discount that isn't written down.",
          "It's about refunds, changes, visas, vaccinations, insurance or licences.",
          "The Concierge does this for you: paste their message in.",
        ],
      },
    ],
  },
  // Master class ------------------------------------------------------------------------------------
  {
    id: "mc-method",
    title: "The Mad Monkey method",
    sub: "Five steps from 'what's this?' to 'where do I pay?'. Learn this one first.",
    group: "Master class",
    sections: [
      {
        heading: "The five steps",
        points: [
          "1. READ the room. Where are they: curious, asking questions, warming up, ready, objecting or going cold? Your next message depends on the answer.",
          "2. RELATE. Reply like a person. Match their energy, their length and their emojis. Nobody books from a script.",
          "3. RESOLVE. Answer what they actually asked, honestly, before you sell anything.",
          "4. RECOMMEND. One trip, one reason, one next step. Choice overload kills deals.",
          "5. REQUEST. Ask for the next step in plain words: 'want the link?', 'which date works?'. Then stop talking.",
        ],
        say: "Haha yes it's real 🙌 Everything on the ground is sorted: beds, transfers, activities, a crew of about 20. What dates were you thinking?",
      },
      {
        heading: "The five rules",
        points: [
          "A question is a buying signal. Someone who asks 'is it safe?' is imagining going.",
          "Answer first, sell second. If you pitch before you've answered, they stop trusting you.",
          "One question per message. Two questions get zero answers.",
          "Never lie to close. A lost sale is fine; a made-up fact is not. 'I'll check with Ewan' is always a good answer.",
          "People decide with a feeling and justify with facts. Paint the picture, then give them the facts to tell their parents.",
        ],
      },
      {
        heading: "Speed and tone",
        points: [
          "Reply while they're warm: the same hour beats the next day.",
          "Short beats long. Two or three lines is plenty in a DM.",
          "Sound like their friend, not a brochure: casual, friendly, 1 to 3 emojis.",
          "Use their name once, early. Then never again.",
        ],
      },
    ],
  },
  {
    id: "mc-read",
    title: "Read the room: the six stages",
    sub: "Not every message wants a closing reply. Work out where they are first.",
    group: "Master class",
    sections: [
      {
        heading: "Curious: 'sounds sick', 'tell me more'",
        points: [
          "Signals: short, vague, friendly. No specifics yet.",
          "Do: be warm, answer in a line, ask one easy question (who with, roughly when).",
          "Don't: send the link, the price list or the itinerary. They didn't ask.",
        ],
        say: "It's basically a group trip across Southeast Asia, all planned for you, with a crew of about 20. Who would you go with?",
      },
      {
        heading: "Has questions: price, dates, what's included, safety",
        points: [
          "Signals: specific questions about the trip or the money.",
          "Do: answer the question fully and honestly, then one gentle question.",
          "Don't: dodge the price, or answer a question with a pitch. Hold their hand.",
        ],
        say: "Good question. It's [weekly price] a week after a £50 deposit, and flights and insurance aren't included. Want me to talk you through what is?",
      },
      {
        heading: "Warming up: 'what if...', tagging a mate",
        points: [
          "Signals: they're picturing it. They ask about the day-by-day, share it, ask what to bring.",
          "Do: add one specific detail from the real itinerary, plus a true piece of social proof. Suggest a small step: look at the trip page, add a mate to the chat.",
          "Don't: jump to the close. Let them walk towards it.",
        ],
        say: "Day 4 is the one everyone talks about. Show your mate the trip page and see what they say 👀",
      },
      {
        heading: "Ready: 'how do I book?', 'I'm in'",
        points: [
          "Signals: how to pay, which date, 'can I hold a spot?', 'I'm in'.",
          "Do: close cleanly. Send the link, say that £50 holds the spot, say what happens next. Make it effortless.",
          "Don't: re-pitch, or add steps. They've said yes: help them do it.",
        ],
        say: "Amazing 🙌 Here's the link: [trip link]. £50 holds your spot, and you'll get your booking page straight after. Shout if anything's unclear.",
      },
      {
        heading: "Objecting: price, timing, parents, 'not sure'",
        points: [
          "Signals: 'it's a lot', 'I'll have to ask', 'maybe next year'.",
          "Do: acknowledge it, find out what's really behind it, answer with a fact, offer a smaller step.",
          "Don't: argue, repeat the pitch or get defensive. See 'Handling yeah but' and 'More objections'.",
        ],
      },
      {
        heading: "Going cold: 'I'll think about it', long gaps",
        points: [
          "Signals: short replies, slow replies, vague promises.",
          "Do: one low-pressure nudge with something new (a real update, a question). Then let it rest.",
          "Don't: 'just checking in', or chase more than twice. See 'Follow-up that doesn't annoy'.",
        ],
      },
    ],
  },
  {
    id: "mc-open",
    title: "Starting conversations",
    sub: "Comments, DMs, story replies, group chats and in person.",
    group: "Master class",
    sections: [
      {
        heading: "Story replies and DMs",
        points: [
          "Someone replied to your story: they're warm. Reply to what they said, not with a pitch.",
          "Reply with a question about them: 'where would you go?' beats 'want to book?'.",
          "Move to the Concierge when you need facts, and take the draft reply it gives you.",
        ],
        say: "Ha love that 😂 Where would you go if you could pick anywhere?",
      },
      {
        heading: "Comments",
        points: [
          "Answer every comment within the day. Public answers sell to the people watching too.",
          "Keep the first reply short and friendly, then invite a DM for details.",
          "Never put someone's price, phone number or personal details in a public comment.",
        ],
        say: "It's £[weekly price] a week after the £50 deposit 🙌 I'll DM you the details!",
      },
      {
        heading: "Group chats and societies",
        points: [
          "Ask the admin before you post: a good message from you is welcome, a spam link isn't.",
          "Lead with something useful or fun, not the link: a story from the itinerary, a question.",
          "Offer to answer questions in the chat. People ask when they're ready.",
        ],
      },
      {
        heading: "In person: the SU, halls, the library, a society social",
        points: [
          "Talk like a human. 'Have you seen the uni trip?' beats 'Hi, can I tell you about...'.",
          "Have your phone ready with the trip page and a story from it.",
          "Check your uni's rules before putting up posters or tabling.",
        ],
        say: "Have you seen the Mad Monkey trip our uni's doing? Two weeks in Southeast Asia, it's about £[weekly price] a week. I'll show you.",
      },
    ],
  },
  {
    id: "mc-discovery",
    title: "The questions that sell for you",
    sub: "Ask the right question and the person sells themselves.",
    group: "Master class",
    sections: [
      {
        heading: "Ask one at a time",
        points: [
          "Who would you go with? (Tells you if there's a group to win.)",
          "When are you free? (Dates, and whether it fits.)",
          "What would make it a great trip for you: beaches, nights out, adventure, culture? (The picture to paint.)",
          "Have you travelled like this before? (Nerves, and what to reassure.)",
          "What's your main worry? (The objection, before it becomes one.)",
        ],
      },
      {
        heading: "Listen, then use their words",
        points: [
          "If they say 'I want to actually meet people', your answer is the crew of about 20, not the price.",
          "If they say 'money's tight', your answer is the weekly amount and the 'what's included' list.",
          "Repeat their exact words back: 'so you want somewhere beachy with proper nights out?'",
        ],
      },
      {
        heading: "Don't interrogate",
        points: [
          "Two questions in a row feels like a form. Answer something of theirs, then ask.",
          "If they don't answer a question, don't ask it again. Move on.",
        ],
        say: "Sounds like you want a bit of everything 😄 Which matters more: the beaches or the nights out?",
      },
    ],
  },
  {
    id: "mc-picture",
    title: "Selling the experience",
    sub: "Paint a picture they can step into, with true details.",
    group: "Master class",
    sections: [
      {
        heading: "Be specific",
        points: [
          "'Amazing trip' sells nothing. 'Sunrise at Angkor Wat, then a boat to Koh Rong' sells.",
          "Use one real detail from the official itinerary. Check it in the Concierge or your My trip tab.",
          "Say what a day looks like: where you wake up, what you do, who you're with.",
        ],
        say: "On day four you're watching sunrise at Angkor Wat, and that night you're out with your whole crew on Pub Street.",
      },
      {
        heading: "Use real social proof",
        points: [
          "Mad Monkey is rated 4.9/5 by 53,000+ travellers, with hostels across Southeast Asia since 2011.",
          "Mad Monkey says 82% of its guests come solo, and most are 23 to 31. Groups are capped at 20.",
          "Use real quotes only, like the ones in the Story Studio. Never make one up.",
        ],
      },
      {
        heading: "Answer the real worry",
        points: [
          "Nervous about going alone: a crew of about 20, so you're never on your own for long.",
          "Worried about safety: a 24/7 local crew, and you stay in Mad Monkey hostels. Visas and medical questions: point to official advice, not yours.",
          "Worried it's just partying: there's real itinerary, activities and culture, and a non-drinking option every night.",
        ],
      },
    ],
  },
  {
    id: "mc-close",
    title: "Closing, without the cringe",
    sub: "Seven ways to ask, and when not to.",
    group: "Master class",
    sections: [
      {
        heading: "The seven closes",
        points: [
          "1. The simple ask: 'Want the link?'",
          "2. The choice: 'Does the 2nd or the 9th work better?' (only real departures)",
          "3. The summary: 'So it's the Vietnam one, two of you, March. Want me to send the link?'",
          "4. The small step: 'The deposit holds your spot, and the rest is weekly.'",
          "5. The mate close: 'Want me to send it to you both so you can book together?'",
          "6. The real deadline: only when it's true: 'there are [spots] left' (from your My trip tab).",
          "7. The link in the DM: send it, say what it does, and ask them to shout if they get stuck.",
        ],
        say: "Sounds like you're sorted on dates 🙌 Want the link so you can lock your spot? It's £50 to hold it.",
      },
      {
        heading: "When NOT to close",
        points: [
          "They've just said hello, or asked a question you haven't answered yet.",
          "They've got an objection you haven't dealt with.",
          "They've said no. Thank them and leave the door open.",
        ],
      },
      {
        heading: "After the yes",
        points: [
          "Make it effortless: send the link, say what happens next.",
          "Remind them that a link isn't a held spot: the deposit is.",
          "Ask who else is coming. The mate who books on their link gets £15 off on a uni trip.",
          "Any refund or change goes to Ewan.",
        ],
      },
    ],
  },
  {
    id: "mc-follow",
    title: "Follow-up that doesn't annoy",
    sub: "Persistent is good. Pushy isn't.",
    group: "Master class",
    sections: [
      {
        heading: "The rhythm",
        points: [
          "First follow-up: 2 days after, with something new.",
          "Second: 5 days after that, a question or a small update.",
          "Then stop. Ten days of silence is an answer. Leave a door open: 'no rush, shout when you're ready'.",
        ],
      },
      {
        heading: "What to send",
        points: [
          "A real update: spots left, a draw coming up, someone from your uni just booked (with their OK).",
          "A story from the itinerary, or a photo from the trip.",
          "A question: 'did you chat to your mates?'.",
          "Never: 'just checking in', 'did you see my message?', or a guilt trip.",
        ],
        say: "Quick one: three people from our uni booked this week 🙌 Did you get to chat to your mates about it?",
      },
    ],
  },
  {
    id: "mc-groups",
    title: "Selling to groups",
    sub: "One organiser can bring ten people. Find them.",
    group: "Master class",
    sections: [
      {
        heading: "Find the organiser",
        points: [
          "Every group has one: the flat's planner, the team captain, the society president, the friend who sends the links.",
          "Sell to them first. If they say yes, the rest follow.",
          "Ask: 'who's the one who organises everything?'",
        ],
      },
      {
        heading: "Give the organiser a reason",
        points: [
          "On a uni trip: every mate who books on their link gets £15 off, and the organiser climbs the mates ladder. Whoever brings the most mates at your uni travels free.",
          "On an ALL IN trip: the Squad Leader gets 50% off at 3 mates and travels free at 6.",
          "Groups of 10 or more need Mad Monkey's approval before booking: hand to Ewan.",
        ],
        say: "Who organises everything in your flat? If you got everyone on it, you'd get your own trip discounted, and everyone gets £15 off.",
      },
      {
        heading: "Run it like a campaign",
        points: [
          "Post the race in your story: which group gets there first.",
          "Update it every time someone books (with their OK).",
          "Keep it friendly: rivalry is fun, pressure isn't.",
        ],
      },
    ],
  },
  {
    id: "mc-more-objections",
    title: "More objections",
    sub: "The ones that come up after the first 'yeah but'.",
    group: "Master class",
    sections: [
      {
        heading: '"I need to ask my parents"',
        points: [
          "Take it seriously. It's a real step.",
          "Offer to help: 'I can send you the facts to show them'. 24/7 local crew, Mad Monkey hostels, insurance is required, and the refund and transfer rules.",
          "Offer a small follow-up date: 'want me to check in on Friday?'.",
        ],
        say: "Totally fair! I can send you a one-pager for them: the crew, the hostels, how paying works. Want it?",
      },
      {
        heading: '"I can do it cheaper myself"',
        points: [
          "Don't argue. They might be right on a bed price.",
          "The honest difference: it's all planned and moving with a crew, with no booking five things, and you meet people on day one.",
          "Offer a fair comparison: 'add up the transfers, tours and nights out'.",
        ],
        say: "You could, for sure. The difference is it's all sorted and you're with a crew from day one, so you're not planning 5 bookings and travelling alone. Want me to talk you through what's in?",
      },
      {
        heading: "\"I don't have the time / I'm too busy\"",
        points: [
          "Ask what's in the way: dates, work, exams?",
          "Check the real departures with the Concierge for another date.",
          "If it's really not this year, say you'll message them when new dates open.",
        ],
      },
      {
        heading: '"None of my mates are coming"',
        points: [
          "That's who it's built for: solo travellers join a crew of about 20.",
          "Don't promise who'll be on it. Say what's true: groups are capped at 20 and set up so solos meet people fast.",
          "Offer to introduce them to others from your uni who are going.",
        ],
        say: "That's honestly most people. It's built for it: the crew of about 20 are mostly solos, and you'll know everyone by day two.",
      },
      {
        heading: '"I\'ll think about it"',
        points: [
          "It's not a no. Find out what they're thinking about: 'is it the money, the dates or the people?'",
          "Agree a time: 'shall I check in Friday?'.",
          "Then leave it. See 'Follow-up that doesn't annoy'.",
        ],
      },
    ],
  },
  {
    id: "mc-dms",
    title: "Selling in DMs, comments and story replies",
    sub: "Where most of your deals will happen.",
    group: "Master class",
    sections: [
      {
        heading: "Your DM rules",
        points: [
          "Reply fast, and keep it short. Two or three lines.",
          "Voice notes are great for warm leads: they hear you're a real person.",
          "Never send the price list as a screenshot. Answer what they asked.",
          "Use the link from your My trip tab so the booking is credited to your uni and you.",
        ],
      },
      {
        heading: "When it gets tricky",
        points: [
          "Paste what they said into the Deal coach: it reads the room and drafts the reply.",
          "Anything about refunds, group prices, visas, medical needs or a discount goes to Ewan.",
          "Only record a student's number or email in a lead if they're happy to be contacted.",
        ],
      },
      {
        heading: "Move it forward",
        points: [
          "Every message ends with one easy next step: a question or a link.",
          "If they go quiet, don't pile on. One nudge, then wait.",
          "Save the great conversations and use them (anonymously) to improve your replies.",
        ],
      },
    ],
  },
  {
    id: "mc-mistakes",
    title: "Ten mistakes that lose deals",
    sub: "Avoid these and you're ahead of most sellers.",
    group: "Master class",
    sections: [
      {
        heading: "The list",
        points: [
          "1. Pitching before they've asked.",
          "2. Replying to a question with a link and nothing else.",
          "3. Asking two questions in one message.",
          "4. Fake urgency ('only 2 left!' when it isn't true).",
          "5. Promising what you can't: a spot, a discount, a refund, a date.",
          "6. Arguing with an objection instead of listening to it.",
          "7. Going silent for a week, then sending 'just checking in'.",
          "8. Sending the same copy-paste message to everyone.",
          "9. Forgetting the group: the organiser is the deal.",
          "10. Not asking for the next step at all.",
        ],
      },
    ],
  },
  {
    id: "mc-week",
    title: "Your first week",
    sub: "Do this and you'll have conversations by Friday.",
    group: "Master class",
    sections: [
      {
        heading: "Day by day",
        points: [
          "Mon: open My trip and the Sell tab. Learn your trip's top three details.",
          "Tue: post your first story set from the Content ideas tab, with the link sticker.",
          "Wed: reply to everyone who responded. Use the Deal coach on the tricky ones.",
          "Thu: message five people who'd love it. Ask a question, don't pitch.",
          "Fri: post a video or carousel, and follow up with anyone warm.",
          "Weekend: tell your group chats, and check your Giveaway tab for new sign-ups.",
        ],
      },
      {
        heading: "How you know it's working",
        points: [
          "People reply to your stories. That's the first sign.",
          "People ask questions in your DMs. That's the second.",
          "Someone books on your link. Check My trip for the spots count going down.",
        ],
      },
    ],
  },
];
