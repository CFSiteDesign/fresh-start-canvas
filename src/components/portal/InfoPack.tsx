import { CopyBtn } from "@/components/concierge/Reply";
import { Empty, Icon, Panel, PanelHeader } from "@/components/desk/kit";
import { tripPackFor } from "@/lib/trip-videos";

type Trip = {
  slug: string;
  short: string;
  destination: string;
  days: number;
  price_pence: number;
  route: string[];
  flights_included: boolean;
  url: string;
};

/** The trip info pack: the whole trip in one PDF, for students who want every detail (and for their parents). */
export function InfoPack({ trip, uni }: { trip: Trip | null; uni: string }) {
  const pack = trip ? tripPackFor(trip) : null;

  if (!trip || !pack)
    return (
      <Panel tour="info-pack">
        <PanelHeader title="Trip info pack" />
        <Empty
          text="Your info pack isn't ready yet"
          hint={
            trip
              ? `A PDF of ${uni}'s whole trip goes here. Ask Ewan to get yours made.`
              : `A PDF of ${uni}'s whole trip appears here once it's on sale.`
          }
        />
      </Panel>
    );

  const link = `${new URL(trip.url).origin}${pack}`;
  const message = `Everything on ${trip.short}'s ${trip.destination} trip, day by day, in one PDF 👇 Send it to your parents too 😅\n${link}\n\nBook your spot: ${trip.url}`;

  return (
    <Panel tour="info-pack">
      <PanelHeader
        title="Trip info pack"
        tip="No dates or weekly price in it, so it won't go out of date. Those are on your trip page."
      />
      <div className="p-4 space-y-4">
        <p className="text-[13.5px] leading-[1.55] text-secondary">
          The whole {trip.destination} trip in one PDF: every day, what&apos;s in, how booking and
          refunds work, a page for parents, and you on the back with a QR code to book. Send it to
          anyone who asks &quot;what&apos;s actually included?&quot;.
        </p>
        <a
          href={pack}
          target="_blank"
          rel="noreferrer"
          className="btn-base h-9 px-4 rounded-full bg-ink text-white text-[13px] hover:opacity-90"
        >
          Open the PDF <Icon name="external" className="w-3.5 h-3.5" />
        </a>
        <div className="rounded-xl sq bg-surface-2 p-3 space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[12px] font-medium text-secondary">A message with the link</span>
            <CopyBtn text={message} />
          </div>
          <p className="text-[13.5px] leading-[1.6] text-ink whitespace-pre-wrap break-all">
            {message}
          </p>
        </div>
      </div>
    </Panel>
  );
}
