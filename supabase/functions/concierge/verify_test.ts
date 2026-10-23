import { assertEquals } from "jsr:@std/assert@1";
import { amounts, check, dates, evidenceFrom, addEvidence, redact } from "./verify.ts";
import { bookingLink } from "./links.ts";

Deno.test("amounts reads dollar figures", () => {
  assertEquals(amounts("from $310, deposit $99, US$1,200 total"), [310, 99, 1200]);
});

Deno.test("dates normalise every common form", () => {
  const keys = dates("30 Dec, December 30th, Dec 30, 2026-12-30, 30/12").map((d) => d.key);
  assertEquals(keys.every((k) => k === "12-30"), true);
  assertEquals(keys.length, 5);
});

Deno.test("counts are not dates", () => {
  assertEquals(dates("me and 8 mates, may 3 of us come?").length, 0);
});

Deno.test("prices from tool JSON count as evidence", () => {
  const ev = evidenceFrom("Deposit is $99.");
  addEvidence(ev, JSON.stringify({ from_price: 310, price_by_month: { "2026-11": 650 }, next: [{ date: "2026-10-28", price: 850 }] }));
  assertEquals(check("From $310, or $650 in Nov, $99 deposit, next one 28 Oct at $850.", ev), []);
});

Deno.test("an invented price and date are caught", () => {
  const ev = evidenceFrom("Deposit is $99.");
  addEvidence(ev, JSON.stringify({ from_price: 650 }));
  const v = check("Indonesia is from $700 and leaves 14 Nov!", ev);
  assertEquals(v.map((x) => x.kind).sort(), ["date", "price"]);
  assertEquals(redact("from $700", v), "from [price to confirm with Ewan]");
});

Deno.test("the person's own dates may be echoed", () => {
  const ev = evidenceFrom("Vietnam, 30 Dec, 2 of us");
  assertEquals(check("Looking at around 30 December for you both.", ev), []);
});

Deno.test("booking link carries the ambassador", () => {
  const url = bookingLink({ base: "https://madmonkeyhostels.com/all-in-trips/checkout", slug: "vietnam", date: "2026-12-30", spots: 2, advisorName: "Maya", creatorCode: "maya10", university: "University of Exeter", medium: "ambassador" });
  assertEquals(url, "https://madmonkeyhostels.com/all-in-trips/checkout?trip=vietnam&date=2026-12-30&spots=2&advisor=Maya&code=MAYA10&utm_source=uni-advisors&utm_medium=ambassador&utm_campaign=university-of-exeter");
});

Deno.test("pounds are checked like dollars", () => {
  const ev = evidenceFrom('{"price":"£365","plans":{"weekly":"£10.50 a week"}}');
  assertEquals(check("It's £365, or £10.50 a week.", ev).length, 0);
  assertEquals(check("It's £299.", ev).length, 1);
});

Deno.test("pence are kept, so a made-up weekly amount is caught", () => {
  const ev = evidenceFrom('{"weekly":"£10.50 a week"}');
  assertEquals(check("It's £10.50 a week.", ev).length, 0);
  assertEquals(check("It's £10.99 a week.", ev).length, 1);
});

Deno.test("money written with a code or a word is checked too", () => {
  const ev = evidenceFrom("Deposit is $99.");
  assertEquals(amounts("USD 450, 300 dollars, 50 quid, GBP 365"), [450, 300, 50, 365]);
  assertEquals(check("It's 99 USD to hold it.", ev).length, 0);
  assertEquals(check("It's only 300 dollars.", ev).map((v) => v.kind), ["price"]);
});

Deno.test("an invented discount is caught, a real one and 100% are fine", () => {
  const ev = evidenceFrom("Rally 3 mates: Squad Leader gets 50% off. Payments are 50% refundable between 60 and 30 days.");
  assertEquals(check("Bring 3 mates and you get 50% off. It's 100% happening.", ev), []);
  const v = check("I can do 20% off for students.", ev);
  assertEquals(v.map((x) => x.kind), ["percent"]);
  assertEquals(redact("I can do 20% off for students.", v), "I can do [figure to confirm with Ewan] off for students.");
});
