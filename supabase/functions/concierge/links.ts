// Booking deep links into the ALL IN checkout. The checkout reads:
//   trip, date (YYYY-MM-DD), spots, advisor (display name), aa (advisor ref),
//   code (discount or creator code), squad, first, last, email, phone, utm_*
// See mm-squad-trips/src/pages/AllInCheckout.tsx readLink().

export type LinkInput = {
  base: string;
  slug: string;
  date: string;
  spots: number;
  advisorName?: string | null;
  creatorCode?: string | null;
  aaRef?: string | null;
  university?: string | null;
  medium: "ambassador" | "direct";
  firstName?: string | null;
};

const REF_OK = /^[A-Za-z0-9_-]{1,32}$/;

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 60);
}

export function bookingLink(i: LinkInput): string {
  const p = new URLSearchParams();
  p.set("trip", i.slug);
  p.set("date", i.date);
  p.set("spots", String(Math.max(1, Math.min(9, Math.round(i.spots || 1)))));
  if (i.advisorName) p.set("advisor", i.advisorName.slice(0, 40));
  if (i.creatorCode) p.set("code", i.creatorCode.toUpperCase().replace(/[^A-Z0-9-]/g, "").slice(0, 40));
  if (i.aaRef && REF_OK.test(i.aaRef)) p.set("aa", i.aaRef);
  if (i.firstName) p.set("first", i.firstName.slice(0, 80));
  p.set("utm_source", "uni-advisors");
  p.set("utm_medium", i.medium);
  if (i.university) p.set("utm_campaign", slugify(i.university));
  return `${i.base.replace(/\/$/, "")}?${p.toString()}`;
}
