// The Sell tab's quick replies: the questions students always ask, with an answer to copy, filled in from the
// uni's live trip (price, weekly plan, spots, route, what's included) and its giveaway. Every fact here is the
// terms' or the trip's own; nothing is typed in by hand.

export type QuickData = {
  uni: string;
  trip: null | {
    destination: string;
    days: number;
    route: string[];
    price: string;
    deposit: string;
    weeklyHook: string;
    /** Long dates: when it leaves, and when the balance is due. */
    departs: string;
    finalDate: string;
    flights: boolean;
    left: number;
    of: number;
    sold: number;
    pitch: string | null;
    included: string[];
    notIncluded: string[];
    url: string;
  };
  giveaway: null | { url: string };
};

export type QuickReply = { id: string; q: string; a: string };

export function quickReplies(d: QuickData): QuickReply[] {
  const t = d.trip;
  const out: QuickReply[] = [];
  if (t) {
    out.push(
      {
        id: "price",
        q: "How much is it?",
        a: `It's ${t.price} for ${t.days} days in ${t.destination}, and you can spread it: ${t.weeklyHook}. ${t.deposit} holds your spot, and the rest is paid off by ${t.finalDate}.${t.flights ? "" : " Flights aren't included."} Everything's here: ${t.url}`,
      },
      {
        id: "route",
        q: "Where do we go?",
        a: `${t.days} days: ${t.route.join(" → ")}.${t.pitch ? ` ${t.pitch}` : ""} ${t.url}`,
      },
      ...(t.included.length
        ? [
            {
              id: "included",
              q: "What's included?",
              a: `Pretty much everything once you land: ${t.included.slice(0, 6).join("; ")}.${t.notIncluded.length ? ` Not included: ${t.notIncluded.slice(0, 4).join(", ")}.` : ""}`,
            },
          ]
        : []),
      {
        id: "instalments",
        q: "Can I pay in instalments?",
        a: `Yes: ${t.deposit} now holds your spot, then weekly or monthly, all paid off by ${t.finalDate}. Weekly works out at ${t.weeklyHook}.`,
      },
      {
        id: "solo",
        q: "I don't know anyone going",
        a: `Most people don't at the start! It's a group from ${d.uni}, and by day two everyone's mates.${t.sold > 0 ? ` ${t.sold} ${t.sold === 1 ? "person has" : "people have"} booked already.` : ""} Bring a mate too: they get £15 off if they book on your link.`,
      },
      {
        id: "spots",
        q: "Are there spots left?",
        a: `${t.left} of ${t.of} left right now. A spot's only yours once the ${t.deposit} deposit goes through, so don't leave it too long: ${t.url}`,
      },
      {
        id: "safe",
        q: "Is it safe?",
        a: `Yes. You're with the group from ${d.uni} and Mad Monkey's 24/7 local crew the whole way, sleeping in Mad Monkey hostels. Travel insurance is required, so you're covered.`,
      },
      {
        id: "flights",
        q: "Do I need to book flights?",
        a: t.flights
          ? "No, flights are included on our trip."
          : `Yes, flights aren't included. You fly into ${t.route[0] ?? t.destination} for the start, so book once your spot's held.`,
      },
      {
        id: "refund",
        q: "What if I can't go in the end?",
        a: `The ${t.deposit} deposit isn't refundable. After that, what you've paid can be refunded until you've paid 35% of the trip (and not in the last 30 days). Or you can give your spot to someone else for free, right up to the day before we leave.`,
      },
      {
        id: "age",
        q: "I'm 17, can I come?",
        a: `Yes, as long as you'll be 18 by the day we leave, ${t.departs}.`,
      },
    );
  }
  if (d.giveaway)
    out.push({
      id: "giveaway",
      q: "Is the giveaway real?",
      a: `100% real and free. Mad Monkey give away 7 free nights every month and a free trip every term. It takes 10 seconds: ${d.giveaway.url}`,
    });
  return out;
}
