import { describe, expect, it } from "vitest";

import { conciergeSearch, leadsSearch, sectionFor } from "@/components/portal/nav";
import type { MyUni } from "@/components/portal/useMyUni";
import {
  checkInDue,
  hiMessages,
  isPrivateSale,
  parentPitch,
  quickTripPage,
  signUpKey,
  tripPitch,
  type TripPage,
} from "@/components/portal/words";
import { includedLine } from "@/lib/parents";

// A live trip as the trip function returns it: Exeter's Cambodia trip, £50 to hold a spot, 27 left.
function page(over: Partial<NonNullable<TripPage["trip"]>> = {}): TripPage {
  return {
    trip: {
      name: "University of Exeter",
      short: "Exeter",
      slug: "exeter",
      creator: null,
      destination: "Cambodia",
      itinerary_key: null,
      route: ["Phnom Penh", "Siem Reap", "Koh Rong", "Koh Sdach"],
      days: 14,
      departs: "2027-06-17",
      finalDate: "2027-05-18",
      price_pence: 36500,
      flights_included: false,
      hard_cap: 40,
      soft_cap: 30,
      ...over,
    },
    booked: null,
    spots: {
      remaining: 27,
      capacity: 30,
      tiles: 30,
      booked: 3,
      sold: 3,
      fraction: 0.9,
      released: false,
      tone: "green",
    },
    weekly: { pence: 1212, label: "£12.12", hook: "£12.12 a week", weeks: 26 },
  } as unknown as TripPage;
}

describe("the portal's map", () => {
  it("puts every page in its section, and the old addresses still land somewhere", () => {
    expect(sectionFor("/portal", "/portal").key).toBe("today");
    expect(sectionFor("/portal", "/portal/").key).toBe("today");
    expect(sectionFor("/portal", "/portal/marketing").key).toBe("post");
    expect(sectionFor("/portal", "/portal/ideas").key).toBe("post");
    expect(sectionFor("/portal", "/portal/giveaway").key).toBe("post");
    expect(sectionFor("/portal", "/portal/crew").key).toBe("crew");
    expect(sectionFor("/portal", "/portal/leads").key).toBe("crew");
    expect(sectionFor("/portal", "/portal/link").key).toBe("crew");
    expect(sectionFor("/portal", "/portal/trip").key).toBe("trip");
    expect(sectionFor("/portal", "/portal/sell").key).toBe("trip");
    expect(sectionFor("/portal", "/portal/earnings").key).toBe("me");
    expect(sectionFor("/portal", "/portal/league").key).toBe("me");
    expect(sectionFor("/portal", "/portal/concierge").key).toBe("ask");
    expect(sectionFor("/demo", "/demo/crew").key).toBe("crew");
    // Something unknown falls back to Today rather than breaking the frame.
    expect(sectionFor("/portal", "/portal/questions").key).toBe("today");
  });

  it("only takes known values from the address", () => {
    expect(conciergeSearch({ ask: "how am I doing?", chat: "abc" })).toEqual({
      ask: "how am I doing?",
      chat: "abc",
    });
    expect(conciergeSearch({ ask: 42, chat: "" })).toEqual({});
    expect(conciergeSearch({ ask: "x".repeat(900) }).ask).toHaveLength(500);
    expect(leadsSearch({ view: "all", lead: "id-1" })).toEqual({ view: "all", lead: "id-1" });
    expect(leadsSearch({ view: "everything", lead: 7 })).toEqual({});
  });
});

describe("what the portal says about a trip", () => {
  it("shares a uni trip with its real dates, price and spots", () => {
    const p = tripPitch(page(), "https://x");
    expect(p?.url).toBe("https://x/trip/exeter");
    expect(p?.text).toContain("Exeter's end-of-year trip is on sale");
    expect(p?.text).toContain("£50 holds your spot and the rest is £12.12 a week");
    expect(p?.text).toContain("Only 27 spots left");
    expect(p?.text).toContain("17 June 2027");
  });

  it("speaks as a creator on their trip, and never calls it a uni trip", () => {
    const p = tripPitch(
      page({ creator: "Amber", short: "Amber", slug: "ambers-crew" }),
      "https://x",
    );
    expect(p?.text).toMatch(/^I'm taking a crew to Cambodia/);
    expect(p?.text).not.toMatch(/uni|end-of-year/);
    const parents = parentPitch(
      page({ creator: "Amber", short: "Amber", slug: "ambers-crew" }),
      "https://x",
    );
    expect(parents?.text).toContain("a Mad Monkey trip with Amber");
    expect(parents?.text).not.toMatch(/\buni\b|end-of-year/);
  });

  it("tells parents only what the trip includes, with place names left as they are", () => {
    const p = parentPitch(page(), "https://x");
    expect(p?.text).toContain(
      "It's all organised: every night's bed, the transport between stops and the activities are included, and there's a 24/7 local crew with us.",
    );
    expect(p?.text).toContain("£50 holds my place and the rest is £12.12 a week");
    expect(p?.text).not.toMatch(/siem reap|mad monkey,/);
  });

  it("never shares, posts or pitches a private-sale trip (Thailand)", () => {
    const thai = page({ destination: "Thailand", slug: "queens", short: "Queen's" });
    expect(isPrivateSale(thai)).toBe(true);
    expect(tripPitch(thai, "https://x")).toBeNull();
    expect(parentPitch(thai, "https://x")).toBeNull();
    const hi = hiMessages({
      name: "Olivia",
      uniShort: "Queen's",
      creator: null,
      page: thai,
      origin: "https://x",
    });
    expect(hi.map((m) => m.key)).toEqual(["hi"]);
    expect(hi[0]!.text).not.toMatch(/Thailand|£|trip\b/);
  });
});

describe("spots", () => {
  it("never says 0 spots, and says 1 spot", () => {
    const full = { ...page(), spots: { ...page().spots!, remaining: 0 } } as TripPage;
    expect(tripPitch(full, "https://x")?.text).not.toMatch(/spots? left/);
    expect(
      hiMessages({
        name: "Jo",
        uniShort: "Exeter",
        creator: null,
        page: full,
        origin: "https://x",
      }).map((m) => m.key),
    ).toEqual(["hi", "pitch"]);
    const one = { ...page(), spots: { ...page().spots!, remaining: 1 } } as TripPage;
    expect(tripPitch(one, "https://x")?.text).toContain("Only 1 spot left.");
    const nudge = hiMessages({
      name: "Jo",
      uniShort: "Exeter",
      creator: null,
      page: one,
      origin: "https://x",
    }).find((m) => m.key === "nudge");
    expect(nudge?.text).toContain("only 1 spot left on the Cambodia trip now 👀 Want it?");
  });
});

describe("saying hi to a sign-up", () => {
  it("offers a hello, the trip with its price, and spots going, by their first name", () => {
    const m = hiMessages({
      name: "Olivia Smith",
      uniShort: "Exeter",
      creator: null,
      page: page(),
      origin: "https://x",
    });
    expect(m.map((x) => x.key)).toEqual(["hi", "pitch", "nudge"]);
    expect(m[0]!.text).toMatch(/^Hey Olivia! Thanks for entering the giveaway/);
    expect(m[0]!.text).toContain(
      "Exeter's trip to Cambodia in June? 14 days, and £50 holds a spot.",
    );
    expect(m[1]!.text).toContain(
      "£50 holds your spot, then it's £12.12 a week. Fancy it? https://x/trip/exeter",
    );
    expect(m[2]!.text).toContain("only 27 spots left on the Cambodia trip");
    for (const x of m) expect(x.text).not.toContain("Smith");
  });

  it("still says hello when the trip isn't on sale yet", () => {
    const m = hiMessages({
      name: "",
      uniShort: "NTU",
      creator: null,
      page: undefined,
      origin: "https://x",
    });
    expect(m).toHaveLength(1);
    expect(m[0]!.text).toMatch(/^Hey there! Thanks for entering the giveaway/);
  });

  it("knows a person by name and sign-up time", () => {
    expect(
      signUpKey({ name: "Olivia", at: "2026-11-18T09:00:00Z", source: null, booked: false }),
    ).toBe("olivia|2026-11-18T09:00:00Z");
  });
});

describe("the trip, straight away", () => {
  // The uni's row as the portal loads it (every column), Liverpool-style: Indonesia, £395, 25 spots.
  const row = (over: Record<string, unknown> = {}) =>
    ({
      id: "u1",
      name: "University of Liverpool",
      short_name: "Liverpool",
      slug: "liverpool",
      giveaway_live: true,
      trip_ambassador_id: "adv-1",
      destination: "Indonesia",
      itinerary_key: null,
      route: "Uluwatu, Nusa Lembongan, Gili Trawangan, Kuta Lombok",
      trip_days: 12,
      departure_date: "2027-06-12",
      return_date: null,
      price_pence: 39500,
      soft_cap: 25,
      hard_cap: 30,
      hard_cap_released: false,
      reserved_spots: 0,
      flights_included: false,
      trip_live: true,
      ...over,
    }) as unknown as MyUni;
  const now = new Date("2026-11-18T12:00:00Z");

  it("works out the trip, its spots and its weekly price from the uni's row", () => {
    const p = quickTripPage(row(), 3, now);
    expect(p?.trip?.destination).toBe("Indonesia");
    expect(p?.trip?.route).toEqual(["Uluwatu", "Nusa Lembongan", "Gili Trawangan", "Kuta Lombok"]);
    expect(p?.trip?.departs).toBe("2027-06-12");
    expect(p?.spots?.sold).toBe(3);
    expect(p?.spots?.remaining).toBe(22);
    expect(p?.weekly?.hook).toMatch(/^£\d+\.\d{2} a week$/);
    // So the pitch is ready the moment the page is.
    expect(tripPitch(p, "https://x")?.text).toContain("Only 22 spots left");
  });

  it("is a creator's trip when the slug is a creator's", () => {
    expect(quickTripPage(row({ slug: "ambers-crew" }), 0, now)?.trip?.creator).toBe("Amber");
  });

  it("has no trip when it's switched off or not set up, as the trip function says", () => {
    expect(quickTripPage(row({ trip_live: false }), 0, now)).toEqual({ trip: null });
    expect(quickTripPage(row({ price_pence: null }), 0, now)).toEqual({ trip: null });
  });

  it("waits rather than guesses: no bookings count yet, or a row without the trip's columns", () => {
    expect(quickTripPage(row(), undefined, now)).toBeUndefined();
    expect(quickTripPage(undefined, 3, now)).toBeUndefined();
    expect(
      quickTripPage(
        { id: "u1", name: "University of Liverpool", short_name: null, slug: "liverpool" },
        3,
        now,
      ),
    ).toBeUndefined();
  });
});

describe("the parents line", () => {
  it("says only what's on the list", () => {
    expect(includedLine(["24/7 local crew"])).toBe("There's a 24/7 local crew with us.");
    expect(includedLine(["Every activity on the plan"])).toBe(
      "It's all organised: the activities are included.",
    );
    expect(includedLine(["Dorm beds at Mad Monkey, every night"])).toBe(
      "It's all organised: every night's bed is included.",
    );
    expect(includedLine([])).toBe("");
    expect(
      includedLine(["9 nights at Mad Monkey in Bangkok", "All transport: the overnight bus north"]),
    ).toBe("It's all organised: every night's bed and the transport between stops are included.");
  });
});

describe("checking in", () => {
  const day = 86_400_000;
  const now = Date.parse("2026-11-30T12:00:00Z");
  const jo = {
    name: "Jo",
    instagram: "jo.x",
    at: "2026-11-01T10:00:00Z",
    source: null,
    booked: false,
  };
  const k = signUpKey(jo);
  it("is due once, 3 to 30 days after the hello", () => {
    expect(checkInDue(jo, {}, {}, now)).toBe(false);
    expect(checkInDue(jo, { [k]: now - 2 * day }, {}, now)).toBe(false);
    expect(checkInDue(jo, { [k]: now - 3 * day }, {}, now)).toBe(true);
    expect(checkInDue(jo, { [k]: now - 31 * day }, {}, now)).toBe(false);
    // After the check-in, never again
    expect(checkInDue(jo, { [k]: now - 10 * day }, { [k]: now - 6 * day }, now)).toBe(false);
  });
  it("never for someone who's booked or has no Instagram", () => {
    expect(checkInDue({ ...jo, booked: true }, { [k]: now - 4 * day }, {}, now)).toBe(false);
    expect(checkInDue({ ...jo, instagram: null }, { [k]: now - 4 * day }, {}, now)).toBe(false);
  });
});
