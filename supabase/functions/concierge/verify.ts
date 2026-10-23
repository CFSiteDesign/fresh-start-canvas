// The cardinal rule from v4.2, in code: the Concierge may only state a price or
// a departure date that it can point to. Every dollar amount and every date in a
// reply must appear in the facts, in something a tool returned this conversation,
// or in what the person themselves wrote. Anything else is flagged and rewritten.

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH_RE = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)";

// Dollars (ALL IN trips, tours) and pounds (uni trips), written with a symbol ("$99", "£10.50"), a code before
// ("USD 99", "GBP 50") or a word after ("99 dollars", "50 quid", "1,200 baht"). All checked against the same evidence.
// Pence are kept: £10.50 and £10.99 are different figures.
const NUM = "(\\d{1,3}(?:,\\d{3})+|\\d+)(\\.\\d{1,2})?";
const MONEY_FORMS = [
  `(?:US|AU|A|NZ)?[$£€฿]\\s?${NUM}`,
  `\\b(?:USD|GBP|EUR|AUD|THB|VND|IDR|PHP)\\s?${NUM}`,
  `\\b${NUM}\\s?(?:USD|GBP|EUR|AUD|THB|dollars?|bucks|pounds?|quid|euros?|baht)\\b`,
];
const MONEY = new RegExp(MONEY_FORMS.map((f) => `(?:${f})`).join("|"), "gi");

function moneyValue(m: RegExpMatchArray): number | null {
  // Three alternatives, each with (whole, decimals): take whichever matched.
  for (let i = 1; i < m.length; i += 2) {
    if (m[i] !== undefined) return Number(m[i]!.replace(/,/g, "") + (m[i + 1] ?? ""));
  }
  return null;
}

export function amounts(text: string): number[] {
  const out: number[] = [];
  for (const m of text.matchAll(MONEY)) {
    const n = moneyValue(m);
    if (n !== null) out.push(n);
  }
  return out;
}

// Percentages: discounts, refund shares, ladder rewards. "100%" is how people talk ("100% happening"), so it's free.
const PERCENT = /\b(\d{1,3}(?:\.\d)?)\s?(?:%|per\s?cent\b)/gi;

export function percents(text: string): number[] {
  return [...text.matchAll(PERCENT)].map((m) => Number(m[1])).filter((n) => n !== 100);
}

function monthIndex(word: string): number {
  return MONTHS.indexOf(word.slice(0, 3).toLowerCase()) + 1;
}

const pad = (n: number) => String(n).padStart(2, "0");

/** Dates as "MM-DD" so "30 Dec", "December 30th" and "2026-12-30" all compare equal. */
export function dates(text: string): { raw: string; key: string }[] {
  const out: { raw: string; key: string }[] = [];
  for (const m of text.matchAll(/\b(20\d\d)-(\d\d)-(\d\d)\b/g)) out.push({ raw: m[0], key: `${m[2]}-${m[3]}` });
  for (const m of text.matchAll(new RegExp(`\\b(\\d{1,2})(?:st|nd|rd|th)?(?:\\s+of)?\\s+${MONTH_RE}\\b`, "gi"))) {
    const d = Number(m[1]);
    if (d >= 1 && d <= 31) out.push({ raw: m[0], key: `${pad(monthIndex(m[2]))}-${pad(d)}` });
  }
  for (const m of text.matchAll(new RegExp(`\\b${MONTH_RE}\\s+(\\d{1,2})(?:st|nd|rd|th)?\\b(?!\\s*(?:people|mates|days|nights|spots|of us))`, "gi"))) {
    const d = Number(m[2]);
    if (d >= 1 && d <= 31) out.push({ raw: m[0], key: `${pad(monthIndex(m[1]))}-${pad(d)}` });
  }
  for (const m of text.matchAll(/\b(\d{1,2})\/(\d{1,2})(?:\/(?:20)?\d\d)?\b/g)) {
    const d = Number(m[1]);
    const mo = Number(m[2]);
    if (d >= 1 && d <= 31 && mo >= 1 && mo <= 12) out.push({ raw: m[0], key: `${pad(mo)}-${pad(d)}` });
  }
  return out;
}

export type Evidence = { amounts: Set<number>; dates: Set<string>; percents?: Set<number> };

export function evidenceFrom(...sources: string[]): Evidence {
  const ev: Evidence = { amounts: new Set(), dates: new Set(), percents: new Set() };
  for (const s of sources) addEvidence(ev, s);
  return ev;
}

export function addEvidence(ev: Evidence, source: string) {
  for (const a of amounts(source)) ev.amounts.add(a);
  // Tool output is JSON: prices appear as bare numbers next to price keys.
  for (const m of source.matchAll(/"(?:price|from_price|strikethrough|from|deposit|[a-z_]*price[a-z_]*)"\s*:\s*(\d+(?:\.\d+)?)/g)) ev.amounts.add(Number(m[1]));
  for (const m of source.matchAll(/"\d{4}-\d{2}"\s*:\s*(\d+(?:\.\d+)?)/g)) ev.amounts.add(Number(m[1]));
  for (const d of dates(source)) ev.dates.add(d.key);
  for (const p of percents(source)) (ev.percents ??= new Set()).add(p);
}

export type Violation = { kind: "price" | "date" | "percent"; text: string };

export function check(reply: string, ev: Evidence): Violation[] {
  const out: Violation[] = [];
  for (const m of reply.matchAll(MONEY)) {
    const n = moneyValue(m);
    if (n !== null && !ev.amounts.has(n)) out.push({ kind: "price", text: m[0].trim() });
  }
  for (const m of reply.matchAll(PERCENT)) {
    const n = Number(m[1]);
    if (n !== 100 && !ev.percents?.has(n)) out.push({ kind: "percent", text: m[0].trim() });
  }
  for (const d of dates(reply)) {
    if (!ev.dates.has(d.key)) out.push({ kind: "date", text: d.raw });
  }
  return out;
}

/** Last resort after a failed rewrite: take the unverified figures out of the text. */
export function redact(reply: string, violations: Violation[]): string {
  let out = reply;
  for (const v of violations) {
    out = out.split(v.text).join(v.kind === "price" ? "[price to confirm with Ewan]" : v.kind === "percent" ? "[figure to confirm with Ewan]" : "[date to confirm with Ewan]");
  }
  return out;
}
