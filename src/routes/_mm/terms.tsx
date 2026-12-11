import { createFileRoute } from "@tanstack/react-router";

import { Footer, Header } from "@/components/mm/Chrome";
import { FRIEND_DISCOUNT_PENCE, LADDER, OWN_DRAW_AT, TERMS, afterTripLine, gbp, longDate } from "@/lib/student/shared";
// Drafted from Ewan's demo and updated for how the giveaway works. The reply window, the prize rules and the
// promoter line are drafts for Ewan to confirm. A lawyer should read this before the first draw.
const TERM_DATES = TERMS.map(
  (t) => `${longDate(new Date(`${t.end}T12:00:00Z`))} (${t.label.toLowerCase()})`,
).join(", ");

const DRAW_TERMS = [
  "Two prize draws: monthly (7 free nights at Mad Monkey) and termly (one free Mad Monkey trip of the winner's choice).",
  "Who can enter: 18 and over and a current student at a participating university, including international students. On a Mad Monkey creator's own giveaway page (one that names the creator, not a uni), anyone 18 and over can enter. By entering, you confirm you're 18 or over and accept these terms.",
  "Entry is free and no purchase is necessary. The free route is the same route everyone uses.",
  "To enter, give your first name, your WhatsApp number and your email address. Your Instagram handle is optional, but you need it for the follow and story entries. Your uni's Mad Monkey ambassador (or the creator whose page you entered on) can see your first name and Instagram handle. You're in both draws straight away. One entry per person, per Instagram account, per WhatsApp number and per email.",
  "How entries are earned: 1 for entering, 5 for each friend who enters on your link, 1 for following @madmonkeyhostels (tick the box when you enter, or later), and 3 for sharing the weekly post to your story with @madmonkeyhostels tagged (once a week). Bonus entries may be checked and voided if they cannot be confirmed.",
  "Standing entries (entering and following) count in every draw. Other entries count in the month and term they were earned.",
  "The giveaway opens on 1 November 2026. The first monthly draw is on 30 November 2026, and entries made before 1 November count towards it.",
  "Launch week, 1 to 7 November 2026: every entry is doubled, so 2 for entering, 10 for each friend who enters on your link, 2 for following and 6 for sharing the weekly post. Entries earned in launch week keep their doubled value.",
  "Double week: every giveaway page that opens after launch week has its own, from the moment it opens until 23:59 UK time seven days later. Entries made on that page then are doubled in the same way, and keep their doubled value. The page shows when its double week ends.",
  "The November 2026 monthly prize is 7 free nights for the winner and a friend of their choice (a dorm bed each), both taken within the same 12 months, on the same terms as the 7 free nights below. Only the November monthly winner brings a friend: later monthly prizes and the termly free trip are for the winner only.",
  `The monthly draw closes at 23:59 UK time on the last day of each month. The termly draw closes at 23:59 UK time on the last day of term: ${TERM_DATES}.`,
  "The Christmas Trip Giveaway: from 3 December 2026, the autumn term free-trip draw is called the Christmas Trip Giveaway. It's the same draw and the same prize, with the same entries. It closes at 23:59 UK time on Thursday 24 December 2026 (Christmas Eve) and is drawn on Friday 25 December 2026 (Christmas Day). On 11 December 2026 we moved the close from 17 December to Christmas Eve: every entry made before then still counts, and everyone who has entered the giveaway is in it without entering again.",
  "Already booked? If the winner of a free trip has already booked a Mad Monkey trip, the prize covers that trip: we refund what they've paid towards it, and the rest of it is free. Booking a trip never adds entries or changes anyone's chance of winning.",
  // Built from the bar itself (giveaway.ts OWN_DRAW_AT), so the terms and the meter on the pages can't disagree.
  `Own monthly winner: from November 2026, a giveaway page (a uni's or a creator's) that gets ${OWN_DRAW_AT} or more new entrants in a month also has its own monthly draw that month, open only to people who entered on that page. Everyone stays in the shared monthly draw. Someone who wins one draw can't win another in the same month.`,
  "Winners are picked at random, weighted by entries, and contacted on WhatsApp or by email, whichever they gave. Each draw's list of entries and its random seed are kept, so the result can be checked. Winners have 48 hours to reply, and their bonus entries are checked before they're announced. If a winner doesn't reply in 48 hours, or their entries can't be confirmed, another winner is drawn.",
  "7 free nights: seven nights in a dorm bed at any Mad Monkey hostel, taken within 12 months of the draw and subject to availability. Instead of the nights, the winner can swap them for $75 off an ALL IN trip. Free trip: any scheduled Mad Monkey trip, booked within 12 months of the draw and subject to availability. Flights and travel insurance are not included.",
  "By entering, you agree that Mad Monkey can message you on WhatsApp or by email about this giveaway and about Mad Monkey trips and events. Reply STOP, or ask us to stop, at any time.",
  "No cash alternative. The promoter may substitute a prize of equal or greater value.",
  "Promoter: Mad Monkey Hostels, 10 Anson Road, #28-01 International Plaza, Singapore 079903.",
  "This promotion is not sponsored, endorsed or administered by, or associated with, Instagram. Entrants release Instagram from any liability.",
];

const BOOKING_TERMS = [
  "You must be 18 or over on the day the trip departs. You can book at 17 as long as you'll be 18 by then.",
  "A £50 deposit secures a place. The balance is due 30 days before departure, whichever payment plan you choose.",
  "Referral discounts come off the balance, never the deposit. They are provisional until the final balance date and are recalculated against bookings that are confirmed and not refunded.",
  "Referral discounts do not stack with any other offer. There is a maximum total discount per booking.",
  // Built from the ladder itself, so the terms can't fall out of step with the trip page.
  `The mates ladder: every mate who books on your link gets ${gbp(FRIEND_DISCOUNT_PENCE)} off. As they book, you get: ${LADDER.filter((r) => !r.free)
    .map((r) => `${r.mates} ${r.mates === 1 ? "mate" : "mates"}, ${r.you.charAt(0).toLowerCase()}${r.you.slice(1)}`)
    .join("; ")}. Money off isn't added up: you get the highest you reach. At ${LADDER.find((r) => r.free)?.mates ?? 10} mates your balance is waived, and your £50 deposit is refunded after the final balance date, as long as those bookings still stand. Whoever brings the most mates at each uni also travels free.`,
  `Keep going: everyone on a uni trip gets ${afterTripLine()}, subject to availability, with a code we send before departure. It can't be exchanged for cash.`,
  "Cancellations and refunds: the £50 deposit is non-refundable. Payments towards the balance are fully refundable until you have paid 35% of your trip price (your deposit counts towards the 35%), and never within 30 days of departure. Once you have paid 35% of your trip price, nothing you have paid is refundable. If Mad Monkey cancels the trip, you get a full refund. Instead of cancelling, you can transfer your spot to someone else for free up to the day before departure. To cancel or transfer, contact Mad Monkey.",
];

export const Route = createFileRoute("/_mm/terms")({
  head: () => ({ meta: [{ title: "Mad Monkey · Terms" }] }),
  component: TermsPage,
});

function TermsPage() {
  return (
    <main className="mx-auto max-w-md px-4">
      <Header />
      <p className="mt-4 border-3 border-dashed border-mm-bone p-3 text-sm font-semibold">
        Draft. Mad Monkey writes and signs off the real terms.
      </p>
      <h1 className="mm-display mt-8 text-5xl">The terms.</h1>
      <h2 className="mm-display mt-10 text-2xl text-mm-lime">Prize draw</h2>
      <ol className="mt-4 list-decimal space-y-3 pl-5 font-medium">
        {DRAW_TERMS.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
      <h2 className="mm-display mt-10 text-2xl text-mm-lime">Trip booking</h2>
      <ol className="mt-4 list-decimal space-y-3 pl-5 font-medium">
        {BOOKING_TERMS.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ol>
      <h2 className="mm-display mt-10 text-2xl text-mm-lime">Your data</h2>
      <p className="mt-4 font-medium">
        For the giveaway we only ask for your first name, your WhatsApp number and your email address,
        plus your Instagram handle if you choose to add it. Your uni&apos;s Mad Monkey ambassador (or the creator whose page you
        entered on) can see your first name and Instagram handle, but not your number or email. Entering includes messages from Mad Monkey about the giveaway, trips
        and events, on WhatsApp or by email; reply STOP or ask us to stop any time. To ask about or delete your data, email
        ewan@madmonkeyhostels.com. Full privacy policy:{" "}
        <a
          className="underline"
          href="https://madmonkeyhostels.com/privacy-policy"
          target="_blank"
          rel="noreferrer"
        >
          madmonkeyhostels.com/privacy-policy
        </a>
        .
      </p>
      <Footer />
    </main>
  );
}
