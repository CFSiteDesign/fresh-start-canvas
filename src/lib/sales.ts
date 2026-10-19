// Sales playbooks for ambassadors. Every fact here comes from the Concierge's
// section 1 (docs/concierge/INSTRUCTIONS-v4.2.md) or the uni trip rules in
// supabase/functions/_shared/student. Same cardinal rule as the Concierge: if
// it isn't confirmed, it goes to Ewan. Prices aren't written here because
// they change: the Concierge and My trip show the live ones.

import type { Region } from "./region";

export type Playbook = {
  id: string;
  title: string;
  sub: string;
  group: "Basics" | "Trips" | "Conversations";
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
          "Refunds: the £50 deposit isn't refundable. What they've paid on top is fully refundable up to 60 days before departure, 50% between 60 and 30 days, and not within 30 days. Actually cancelling or changing a booking goes to Ewan.",
        ],
      },
      {
        heading: "Use the mates ladder",
        points: [
          "Every mate who books on someone's link gets £15 off.",
          "The person who brought them climbs the ladder: 1 mate, a free-flow drinks voucher on arrival night. 2 mates, 10% off food and drink all trip. 3 mates, £30 off. 4 mates, £60 off.",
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
    title: "Thailand and Laos (coming soon)",
    sub: "How to keep someone keen while the details are being finalised.",
    group: "Trips",
    sections: [
      {
        heading: "What you can say",
        points: [
          "Thailand: 11 days, Bangkok → Chiang Mai → Pai. Laos: 9 days, Luang Prabang → Nong Khiaw → Vang Vieng.",
          "Prices and dates aren't confirmed, so never quote either.",
          "Tease the route and the vibe, then hand them to Ewan with the Concierge so he can come back to them first.",
          "In the meantime, offer a Mad Monkey stay. There are hostels in Bangkok, Chiang Mai, Pai, Phuket, Luang Prabang and Vang Vieng.",
        ],
        say: "Thailand's coming: Bangkok, Chiang Mai and Pai. They're just finalising prices and dates, so I'll get Ewan to message you first. If you're going before then, Mad Monkey have hostels in Bangkok, Chiang Mai and Pai you can base yourself in.",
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
          "Your uni trip: the same rule. The £50 deposit isn't refundable; the rest is fully refundable up to 60 days before departure, 50% between 60 and 30 days, and not within 30 days.",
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
          "The Marketing tab's posts already include both.",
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
];
