import { describe, expect, it } from "vitest";

import { GOOD_TIMES, TAG_STEP } from "@/lib/good-times";
import {
  chatStories,
  christmasPick,
  christmasSeason,
  christmasStories,
  twelveDays,
  giveawayPush,
  liveStories,
  priceOptions,
  reelRecipes,
  revealStories,
  selfieStories,
  storyKit,
  storyOfTheDay,
  twoLines,
  type KitStory,
  type KitTrip,
} from "@/lib/story-kit";
import { PHOTOS } from "@/lib/story-art";
import { itineraryFor } from "@/lib/student/shared";

// Liverpool's Indonesia trip as the portal reads it on a November day: £395, £13.80 a week, 24 of 25 spots.
function trip(over: Partial<KitTrip> = {}): KitTrip {
  return {
    uni: "Liverpool",
    creator: false,
    destination: "Indonesia",
    days: 12,
    route: ["Uluwatu", "Nusa Lembongan", "Gili Trawangan", "Kuta Lombok"],
    departs: "2027-06-12",
    price: "£395",
    weeklyLabel: "£13.80",
    weekly: "£13.80 a week",
    underTen: false,
    spotsLeft: 24,
    spotsTotal: 25,
    sold: 0,
    url: "https://x/trip/liverpool",
    first: "Eva",
    itinerary: itineraryFor({ destination: "Indonesia" }),
    avoidDrinks: false,
    ...over,
  };
}

/** Every word a story puts in front of a student: on the picture, in the steps and in the message. */
function words(s: KitStory) {
  return [
    s.title,
    s.why,
    s.dm,
    ...s.steps,
    s.sticker?.text ?? "",
    ...(s.sticker?.options ?? []),
    ...s.spec.tape,
    s.spec.burst,
    ...s.spec.head.map((h) => h.text),
    s.spec.pill ?? "",
    ...(s.spec.rows ?? []),
    s.spec.cta,
    s.spec.fine ?? "",
    ...(s.spec.snap?.stickers ?? []).flatMap((x) => [x.text, x.value ?? "", x.sub ?? ""]),
  ].join("\n");
}

const NOW = new Date("2026-11-20T12:00:00Z");

describe("the story kit", () => {
  it("has five stories that start chats, each with its sticker and a message carrying the link and the weekly price", () => {
    const chat = chatStories(trip());
    expect(chat.map((s) => s.id)).toEqual([
      "would-you-go",
      "price-quiz",
      "this-or-that",
      "ask-me",
      "how-ready",
    ]);
    for (const s of chat) {
      expect(s.sticker).toBeTruthy();
      expect(s.dm).toContain("https://x/trip/liverpool");
      expect(s.steps.join(" ")).toContain("link sticker");
    }
    expect(chat[0]!.dm).toContain("£13.80 a week");
    expect(chat[0]!.spec.pill).toBe("12 days in Indonesia with Liverpool");
    expect(chat[2]!.title).toBe("Boat party or surf camp?");
  });

  it("never uses an em dash, anywhere a student sees it", () => {
    const k = storyKit(trip({ sold: 4 }), null, NOW);
    for (const s of [...k.chat, ...k.reveal, ...k.live, ...k.selfie])
      expect(words(s)).not.toMatch(/—/);
    for (const r of k.reels)
      expect(
        [r.title, r.why, r.sound, r.caption, ...r.shots, ...r.onScreen].join("\n"),
      ).not.toMatch(/—/);
  });

  it("asks the price quiz with the real weekly amount and two bigger guesses", () => {
    const q = priceOptions({ weeklyLabel: "£13.80", underTen: false });
    expect(q.answer).toBe("£13.80 a week");
    expect(q.options).toEqual(["£60 a week", "£13.80 a week", "£35 a week"]);
    expect(priceOptions({ weeklyLabel: "£9.40", underTen: true }).options).toContain(
      "Under £10 a week",
    );
    // Later in the year the weekly amount climbs, and the guesses climb with it.
    const late = priceOptions({ weeklyLabel: "£41.20", underTen: false });
    expect(late.options).toEqual(["£165 a week", "£41.20 a week", "£105 a week"]);
  });

  it("reveals a day a week from the plan, and keeps the Killing Fields off it", () => {
    const cambodia = revealStories(
      trip({ destination: "Cambodia", itinerary: itineraryFor({ destination: "Cambodia" }) }),
    );
    const all = cambodia.map(words).join("\n");
    expect(all).not.toMatch(/S21|Killing Fields/i);
    const day2 = cambodia.find((s) => s.id === "reveal-2")!;
    expect(day2.title).toBe("Day 2: Sunset boat cruise");
    // Travel days with nothing on aren't reveals.
    expect(cambodia.find((s) => s.id === "reveal-1")).toBeUndefined();
    const indo = revealStories(trip());
    expect(indo.find((s) => s.id === "reveal-8")!.spec.head.map((h) => h.text)).toEqual([
      "Mad Monkey",
      "boat party",
    ]);
    expect(indo.at(-1)!.spec.cta).toBe("Every day's in my link ↓");
  });

  it("only says who's going once three or more have booked, and counts down only before the trip", () => {
    expect(liveStories(trip(), NOW).map((s) => s.id)).toEqual(["countdown", "weekly", "spots"]);
    expect(
      liveStories(trip({ sold: 3, spotsLeft: 21 }), NOW).find((s) => s.id === "whos-in")!.title,
    ).toBe("3 going already");
    expect(
      liveStories(trip({ departs: "2026-11-01" }), NOW).find((s) => s.id === "countdown"),
    ).toBeUndefined();
    const countdown = liveStories(trip(), NOW)[0]!;
    expect(countdown.title).toBe("204 days to go");
    expect(liveStories(trip(), NOW).find((s) => s.id === "spots")!.title).toBe("Only 25 spots");
    expect(
      liveStories(trip({ sold: 2, spotsLeft: 22 }), NOW).find((s) => s.id === "spots")!.title,
    ).toBe("22 spots left");
  });

  it("puts their own photo and name in the selfie stories, and only previews until they add one", () => {
    const stand = selfieStories(trip(), null);
    expect(stand[0]!.spec.pill).toBe("Eva's going. Are you?");
    expect(stand[0]!.spec.photo).not.toMatch(/^blob:/);
    expect(selfieStories(trip(), "blob:me")[0]!.spec.photo).toBe("blob:me");
    expect(selfieStories(trip({ first: "" }), null)[0]!.spec.pill).toBe("I'm going. Are you?");
  });

  it("speaks as a creator on a creator's own trip: my trip, with me, never a uni", () => {
    const amber = trip({
      uni: "Amber",
      creator: true,
      destination: "Cambodia",
      itinerary: itineraryFor({ destination: "Cambodia" }),
    });
    const k = storyKit(amber, null, NOW);
    expect(k.chat[0]!.spec.pill).toBe("12 days in Cambodia with me");
    expect(k.chat.find((s) => s.id === "ask-me")!.spec.pill).toBe("About my Cambodia trip");
    for (const s of [...k.chat, ...k.live, ...k.selfie]) expect(words(s)).not.toMatch(/\buni\b/i);
    expect(k.reels.map((r) => r.caption).join("\n")).not.toMatch(/\buni\b/i);
  });

  it("picks today's story by the day of the week, the same all day", () => {
    const k = storyKit(trip(), null, NOW);
    expect(storyOfTheDay(k, new Date("2026-11-23T09:00:00Z")).id).toBe("would-you-go"); // Monday
    expect(storyOfTheDay(k, new Date("2026-11-24T09:00:00Z")).id).toMatch(/^reveal-/); // Tuesday
    expect(storyOfTheDay(k, new Date("2026-11-25T21:00:00Z")).id).toBe("price-quiz"); // Wednesday evening
    expect(storyOfTheDay(k, new Date("2026-11-27T09:00:00Z")).id).toBe("this-or-that"); // Friday
    expect(storyOfTheDay(k, new Date("2026-11-23T08:00:00Z")).id).toBe(
      storyOfTheDay(k, new Date("2026-11-23T22:00:00Z")).id,
    );
  });

  it("writes three reels with the trip's own moments and the #ad label", () => {
    const reels = reelRecipes(trip());
    expect(reels.map((r) => r.id)).toEqual(["pov", "what-it-gets-you", "packing"]);
    expect(reels[1]!.title).toBe("What £13.80 a week gets you");
    expect(reels[1]!.onScreen).toContain("Day 8: Mad Monkey boat party");
    for (const r of reels) expect(r.caption).toContain("#ad @madmonkeyhostels ambassador");
  });

  it("never repeats a photo inside a set, and matches the photo to the moment", () => {
    for (const destination of ["Indonesia", "Cambodia", "Vietnam"]) {
      const k = storyKit(
        trip({ destination, itinerary: itineraryFor({ destination }), sold: 4 }),
        null,
        NOW,
      );
      for (const set of [k.chat, k.reveal, k.live]) {
        const photos = set.map((s) => s.spec.photo);
        expect(new Set(photos).size, `${destination}: ${photos.join(", ")}`).toBe(photos.length);
      }
    }
    const cambodia = storyKit(
      trip({ destination: "Cambodia", itinerary: itineraryFor({ destination: "Cambodia" }) }),
      null,
      NOW,
    );
    const shot = (id: string) =>
      [...cambodia.chat, ...cambodia.reveal].find((s) => s.id === id)!.spec.photo;
    expect(shot("this-or-that")).toContain("boat-party");
    expect(shot("reveal-4")).toContain("burger"); // Pizza night
    expect(shot("reveal-5")).toContain("cambodia-2"); // Pub crawl: Pub Street
    expect(shot("reveal-9")).toContain("volleyball"); // Volleyball tournament
  });

  it("leads each reveal with something new, and skips a day with nothing new or nothing worth leading with", () => {
    const leads = (destination: string, avoidDrinks = false) =>
      revealStories(
        trip({ destination, itinerary: itineraryFor({ destination }), avoidDrinks }),
      ).map((s) => s.title);
    const cambodia = leads("Cambodia");
    // Day 14 repeats day 13's sunset cruise and day 4's pizza night, so it leads with its beach fishing.
    expect(cambodia).toContain("Day 13: Sunset cruise");
    expect(cambodia).toContain("Day 14: Beach fishing");
    // Surf camp is three days running: one reveal, not three.
    expect(leads("Indonesia").filter((x) => /surf camp/i.test(x))).toEqual([
      "Day 10: Surf camp day 1",
    ]);
    const vietnam = leads("Vietnam");
    expect(vietnam[0]).toBe("Day 1: Street food & bia hoi night");
    expect(vietnam.filter((x) => /ha giang loop/i.test(x))).toEqual(["Day 6: Ha Giang Loop"]);
    // No drinking leads for US ambassadors.
    expect(leads("Cambodia", true).join("\n")).not.toMatch(/pub crawl/i);
    expect(leads("Vietnam", true).join("\n")).not.toMatch(/bia hoi|drinks/i);
  });

  it("keeps drinks out of shot for US ambassadors, and only leads with them on a party day otherwise", () => {
    const drinks = new Set(PHOTOS.filter((p) => p.drinks).map((p) => p.src));
    for (const destination of ["Indonesia", "Cambodia", "Vietnam"]) {
      const us = storyKit(
        trip({ destination, itinerary: itineraryFor({ destination }), sold: 4, avoidDrinks: true }),
        null,
        NOW,
      );
      for (const s of [...us.chat, ...us.reveal, ...us.live, ...us.selfie])
        expect(drinks.has(s.spec.photo), `${destination} ${s.id}`).toBe(false);
      const uk = storyKit(
        trip({ destination, itinerary: itineraryFor({ destination }) }),
        null,
        NOW,
      );
      for (const s of [...uk.chat, ...uk.live])
        expect(drinks.has(s.spec.photo), `${destination} ${s.id}`).toBe(false);
    }
  });

  it("splits a headline into two even lines", () => {
    expect(twoLines("Mad Monkey boat party")).toEqual(["Mad Monkey", "boat party"]);
    expect(twoLines("Surf camp day 1")).toEqual(["Surf camp", "day 1"]);
    expect(twoLines("Tubing")).toEqual(["Tubing", ""]);
  });
  it("runs Christmas from 1 December to 6 January, UK time", () => {
    expect(christmasSeason(new Date("2026-11-30T23:30:00Z"))).toBe(false);
    expect(christmasSeason(new Date("2026-12-01T00:30:00Z"))).toBe(true);
    expect(christmasSeason(new Date("2027-01-06T12:00:00Z"))).toBe(true);
    expect(christmasSeason(new Date("2027-01-07T00:30:00Z"))).toBe(false);
  });

  it("gives twelve days of Christmas from the trip's own days, with nothing sombre and no repeats", () => {
    const cambodia = twelveDays(
      trip({ destination: "Cambodia", itinerary: itineraryFor({ destination: "Cambodia" }) }),
    );
    expect(cambodia).toHaveLength(12);
    expect(cambodia[0]!.spec.pill).toMatch(/^On the first day of Christmas · /);
    expect(cambodia[11]!.spec.cta).toBe("All of it's in my link ↓");
    expect(cambodia.map(words).join("\n")).not.toMatch(/S21|Killing Fields/i);
    const leads = cambodia.map((s) => s.title.replace(/^Day \d+ of Christmas: /, ""));
    expect(new Set(leads).size).toBe(12);
    // A US ambassador's twelve days lead with no drinks.
    const us = twelveDays(
      trip({
        destination: "Cambodia",
        itinerary: itineraryFor({ destination: "Cambodia" }),
        avoidDrinks: true,
      }),
    );
    expect(us.map((s) => s.title).join("\n")).not.toMatch(/pub crawl|drinks/i);
    expect(twelveDays(trip({ itinerary: null }))).toEqual([]);
  });

  it("writes the Christmas stories with the trip's real details, no em dashes, and never 'uni' for a creator", () => {
    const xmas = christmasStories(trip());
    expect(xmas.map((s) => s.id)).toEqual([
      "xmas-list",
      "xmas-jumper",
      "xmas-home",
      "xmas-new-year",
    ]);
    for (const s of xmas) {
      expect(s.dm).toContain("https://x/trip/liverpool");
      expect(words(s)).not.toMatch(/—/);
    }
    expect(xmas[0]!.spec.rows).toContain("With the Liverpool crew");
    expect(xmas[2]!.title).toBe("Home for Christmas. Gone by June.");
    expect(xmas[3]!.title).toBe("2027: say yes more");
    const amber = christmasStories(trip({ uni: "Amber", creator: true }));
    for (const s of amber) expect(words(s)).not.toMatch(/\buni\b|Amber crew/i);
  });

  it("puts Christmas in Post today on the right days", () => {
    const k = storyKit(trip(), null, NOW);
    const on = (iso: string) => christmasPick(k, new Date(iso))?.id ?? null;
    expect(on("2026-12-07T12:00:00Z")).toBe("xmas-list"); // Monday
    expect(on("2026-12-11T12:00:00Z")).toBe("xmas-jumper"); // Friday
    expect(on("2026-12-09T12:00:00Z")).toBeNull(); // Wednesday: the usual pick
    expect(on("2026-12-13T12:00:00Z")).toBe("xmas-day-1");
    expect(on("2026-12-24T12:00:00Z")).toBe("xmas-day-12");
    expect(on("2026-12-25T12:00:00Z")).toBe("xmas-home");
    expect(on("2026-12-31T12:00:00Z")).toBe("xmas-new-year");
    expect(on("2027-01-01T12:00:00Z")).toBe("xmas-new-year");
    expect(on("2027-01-04T12:00:00Z")).toBeNull();
    expect(storyOfTheDay(k, new Date("2026-12-18T12:00:00Z")).id).toBe("xmas-day-6");
  });
  it("adds the Christmas Trip Giveaway story from Drop Day, with their giveaway link, and never says booking adds entries", () => {
    const withLink = trip({ giveawayUrl: "https://x/win/liverpool" });
    expect(
      christmasStories(withLink, new Date("2026-12-02T12:00:00Z")).map((s) => s.id),
    ).not.toContain("xmas-giveaway");
    const on = christmasStories(withLink, new Date("2026-12-03T00:30:00Z"));
    const g = on.find((s) => s.id === "xmas-giveaway")!;
    expect(g.title).toBe("Win a whole holiday for Christmas");
    expect(g.link).toBe("https://x/win/liverpool");
    expect(g.dm).toContain("drawn Christmas Day");
    expect(g.spec.rows).toContain("Already booked? If you win, we refund you.");
    expect(words(g)).not.toMatch(/—|\buni\b|\bterm\b|more entries if you book/i);
    // No giveaway page, no giveaway story.
    expect(
      christmasStories(trip(), new Date("2026-12-03T00:30:00Z")).map((s) => s.id),
    ).not.toContain("xmas-giveaway");
    const k = storyKit(withLink, null, new Date("2026-12-03T09:00:00Z"));
    expect(christmasPick(k, new Date("2026-12-03T09:00:00Z"))?.id).toBe("xmas-giveaway"); // Thursday
    expect(christmasPick(k, new Date("2026-12-10T09:00:00Z"))?.id).toBe("xmas-giveaway");
  });
  it("pushes the Christmas Trip Giveaway with real people having a good time, the link, the tag, and never a free mate", () => {
    const withLink = trip({ giveawayUrl: "https://x/win/liverpool" });
    const push = giveawayPush(withLink, new Date("2026-12-11T12:00:00Z"));
    expect(push.map((s) => s.id)).toEqual([
      "win-you",
      "win-dump",
      "win-count",
      "win-tag",
      "win-roll",
    ]);
    const ours = new Set(GOOD_TIMES.map((g) => g.src));
    for (const s of push) {
      expect(s.spec.look).toBe("snap");
      expect(s.link).toBe("https://x/win/liverpool");
      expect(s.steps).toContain(TAG_STEP);
      expect(s.dm).toContain("https://x/win/liverpool");
      for (const photo of s.spec.snap!.photos) expect(ours.has(photo)).toBe(true);
      // The free trip is the winner's alone, booking never adds entries, and no em dashes.
      expect(words(s)).not.toMatch(
        /—|you and a mate|for two|mates? (go|goes|come|comes) free|more entries if you book/i,
      );
    }
    expect(push.find((s) => s.id === "win-you")!.dm).toContain("You're already in");
    // The countdown: 14 sleeps on the 11th, one on Christmas Eve, when the last call leads.
    const count = push.find((s) => s.id === "win-count")!;
    expect(count.title).toBe("14 sleeps to go");
    expect(count.spec.snap!.stickers.find((x) => x.style === "count")?.value).toBe("14");
    const eve = giveawayPush(withLink, new Date("2026-12-24T12:00:00Z"));
    expect(eve[0]!.id).toBe("win-last");
    expect(eve.find((s) => s.id === "win-count")!.title).toBe("1 sleep to go");
    // Christmas Day: drawn today. Then it's over. And no giveaway page, no push.
    expect(giveawayPush(withLink, new Date("2026-12-25T12:00:00Z")).map((s) => s.id)).toEqual([
      "win-day",
    ]);
    expect(giveawayPush(withLink, new Date("2026-12-26T12:00:00Z"))).toEqual([]);
    expect(giveawayPush(trip(), new Date("2026-12-11T12:00:00Z"))).toEqual([]);
  });

  it("makes Post today the giveaway from 12 December to Christmas Day, when there's a giveaway page", () => {
    const withLink = trip({ giveawayUrl: "https://x/win/liverpool" });
    const on = (iso: string) =>
      christmasPick(storyKit(withLink, null, new Date(iso)), new Date(iso))?.id ?? null;
    expect(on("2026-12-11T12:00:00Z")).toBe("xmas-jumper"); // Friday, before the push
    expect(on("2026-12-12T12:00:00Z")).toBe("win-you");
    expect(on("2026-12-13T12:00:00Z")).toBe("win-dump");
    expect(on("2026-12-14T12:00:00Z")).toBe("win-count");
    expect(on("2026-12-23T12:00:00Z")).toBe("win-count");
    expect(on("2026-12-24T12:00:00Z")).toBe("win-last");
    expect(on("2026-12-25T12:00:00Z")).toBe("win-day");
    expect(on("2026-12-31T12:00:00Z")).toBe("xmas-new-year");
  });

  it("tags Mad Monkey on every story, once, so they see it", () => {
    const k = storyKit(
      trip({ giveawayUrl: "https://x/win/liverpool" }),
      null,
      new Date("2026-12-11T12:00:00Z"),
    );
    const all = [
      ...k.chat,
      ...k.reveal,
      ...k.live,
      ...k.selfie,
      ...k.twelve,
      ...k.christmas,
      ...k.push,
    ];
    expect(all.length).toBeGreaterThan(20);
    for (const s of all) expect(s.steps.filter((x) => x === TAG_STEP)).toHaveLength(1);
  });
});
