// deno test --no-lock --allow-read supabase/functions/_shared/student/winners_test.ts
import { assert, assertEquals } from "jsr:@std/assert@1";

import { MemoryStore, emptyData } from "./memory.ts";
import {
  winnerAnnouncement,
  winnerDm,
  winnersBrief,
  winnersFor,
  type UniWinner,
} from "./winners.ts";

const PRIZE = "7 free nights at Mad Monkey, for you and a mate";

function setup() {
  const data = emptyData();
  const person = (id: string, first: string, uni: string, ig: string | null) =>
    ({
      id,
      first_name: first,
      instagram_handle: ig,
      university_id: uni,
      whatsapp: "07700900000",
      email: `${id}@x.com`,
    }) as never;
  data.entrants.push(
    person("maisie", "Maisie Bonner", "liv", "maisie.b"),
    person("zhi", "Zhi Lin", "liv", null),
    person("leila", "Leila", "notts", "leila.d"),
    person("old", "Olly", "liv", "o"),
  );
  const draw = (
    id: string,
    uni: string | null,
    winner: string,
    status: "drawn" | "confirmed" | "voided",
    period = "2026-11",
  ) =>
    ({
      id,
      kind: "monthly",
      period,
      university_id: uni,
      prize: PRIZE,
      seed: "s",
      snapshot: [],
      total_entries: 1,
      winner_id: winner,
      status,
      confirmed_at: null,
      note: null,
      created_at: "2026-12-02T15:12:00Z",
    }) as never;
  data.draws.push(
    draw("d0", "liv", "old", "voided"),
    draw("d1", "liv", "maisie", "drawn"),
    draw("d2", "notts", "leila", "confirmed"),
    draw("d3", null, "zhi", "drawn"),
    draw("d4", "liv", "old", "drawn", "2026-10"),
  );
  return new MemoryStore(data);
}

const NOW = new Date("2026-12-05T12:00:00Z");

Deno.test(
  "an ambassador sees last month's winners from their own page: their own draw, then the shared draw's if it was theirs; never a voided one",
  async () => {
    const s = setup();
    const liv = await winnersFor(s, "liv", NOW);
    assertEquals(
      liv.map((w) => [w.first, w.shared, w.status]),
      [
        ["Maisie", false, "drawn"],
        ["Zhi", true, "drawn"],
      ],
    );
    assertEquals(liv[0]!.instagram, "maisie.b");
    assertEquals(liv[0]!.takeBy, "2 December 2027");
    assertEquals(
      (await winnersFor(s, "notts", NOW)).map((w) => [w.first, w.status]),
      [["Leila", "confirmed"]],
    );
    assertEquals(await winnersFor(s, "exeter", NOW), []);
    // In January it's December's winners: none yet.
    assertEquals(await winnersFor(s, "liv", new Date("2027-01-03T12:00:00Z")), []);
  },
);

const W: UniWinner = {
  drawId: "d1",
  kind: "monthly",
  period: "2026-11",
  month: "November",
  shared: false,
  first: "Maisie",
  instagram: "maisie.b",
  prize: PRIZE,
  status: "drawn",
  drawnAt: "2026-12-02T15:12:00Z",
  takeBy: "2 December 2027",
};

Deno.test(
  "the DM: you've won, Kyle's claim line, 48 hours, and may I share your first name",
  () => {
    const dm = winnerDm(W, { ambassador: "Eva Smith", uni: "Liverpool", uniSlug: "liverpool" });
    assert(
      dm.startsWith(
        "Hey Maisie! It's Eva, Mad Monkey's ambassador at Liverpool 🐒 You've won our November giveaway 🎉 7 free nights at Mad Monkey, for you and a mate (a dorm bed each, at any Mad Monkey hostel).",
      ),
      dm,
    );
    assert(
      dm.includes(
        "To claim it and book your stay, email CS@madmonkeyhostels.com and mention STUDENT AMBASSADOR WIN. Take the nights any time before 2 December 2027.",
      ),
    );
    assert(dm.includes("within 48 hours") && dm.includes("share your first name"));
    assert(!/Smith|—/.test(dm));
    const amber = winnerDm(
      { ...W, first: "Remy" },
      { ambassador: "Amber", uni: "Amber's Crew", uniSlug: "ambers-crew" },
    );
    assert(
      amber.startsWith("Hey Remy! It's Amber 🐒 You've won my Mad Monkey November giveaway"),
      amber,
    );
    assert(!/\buni\b|ambassador at/.test(amber));
  },
);

Deno.test("the announcement: first name and Instagram, what they won, and what's open now", () => {
  const a = winnerAnnouncement(
    W,
    { ambassador: "Eva", uni: "Liverpool", uniSlug: "liverpool" },
    "https://x/win/liverpool",
    NOW,
  );
  assertEquals(a.tape, ["Liverpool's November winner"]);
  assertEquals(a.head, ["Congrats", "Maisie."]);
  assertEquals(a.rows, ["7 free nights at Mad Monkey", "For them and a mate"]);
  assertEquals(a.pill, "The Christmas Trip Giveaway is open now, drawn Christmas Day.");
  assert(
    a.caption.startsWith(
      "November's winner is @maisie.b 🎉 7 free nights at Mad Monkey, for them and a mate. The Christmas Trip Giveaway is open now, drawn Christmas Day.",
    ),
    a.caption,
  );
  assert(
    a.caption.endsWith("https://x/win/liverpool\n#ad @madmonkeyhostels ambassador"),
    "tags Mad Monkey and says it's an ad",
  );
  const jan = winnerAnnouncement(
    { ...W, instagram: null },
    { ambassador: "Amber", uni: "Amber's Crew", uniSlug: "ambers-crew" },
    null,
    new Date("2027-01-03T12:00:00Z"),
  );
  assertEquals(jan.tape, ["My November winner"]);
  assert(
    jan.caption.includes("winner is Maisie 🎉") &&
      jan.caption.includes("January's draw is open now.") &&
      jan.caption.endsWith("link in my bio\n#ad @madmonkeyhostels ambassador"),
    jan.caption,
  );
});

Deno.test(
  "the Concierge's brief says who, how to claim, and never more than a first name and Instagram",
  () => {
    const b = winnersBrief([W, { ...W, first: "Zhi", instagram: null, shared: true }], {
      ambassador: "Eva",
      uni: "Liverpool",
      uniSlug: "liverpool",
    });
    assert(b.startsWith("Liverpool's November giveaway winners:"));
    assert(
      b.includes("- Maisie (@maisie.b): this page's own draw") &&
        b.includes("- Zhi: the shared draw across every uni"),
    );
    assert(b.includes("CS@madmonkeyhostels.com") && b.includes("STUDENT AMBASSADOR WIN"));
    assertEquals(
      winnersBrief([], { ambassador: "Eva", uni: "Liverpool", uniSlug: "liverpool" }),
      "",
    );
  },
);
