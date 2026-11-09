import { CopyBtn } from "@/components/concierge/Reply";
import { Empty, Icon, Panel, PanelHeader } from "@/components/desk/kit";
import { tripPosterFor } from "@/lib/trip-videos";

type Trip = {
  slug: string;
  short: string;
  destination: string;
  days: number;
  price_pence: number;
  route: string[];
  flights_included: boolean;
  departs: string;
  url: string;
};

/** The campus poster: their trip on one A4 page, with a QR code to the trip page, to print and put up around uni. */
export function CampusPoster({ trip, uni }: { trip: Trip | null; uni: string }) {
  const poster = trip ? tripPosterFor(trip) : null;

  if (!trip || !poster)
    return (
      <Panel tour="campus-poster">
        <PanelHeader title="Campus poster" />
        <Empty
          text="Your poster isn't ready yet"
          hint={
            trip
              ? `A poster of ${uni}'s trip to print goes here. Ask Ewan to get yours made. Your giveaway poster is on the Giveaway tab.`
              : `A poster of ${uni}'s trip appears here once it's on sale. Your giveaway poster is on the Giveaway tab.`
          }
        />
      </Panel>
    );

  return (
    <Panel tour="campus-poster">
      <PanelHeader
        title="Campus poster"
        tip="It says the month, not the dates, so it won't go out of date."
      />
      <div className="p-4 grid grid-cols-1 min-[560px]:grid-cols-[140px_1fr] gap-4 items-start">
        <a href={poster.pdf} target="_blank" rel="noreferrer" className="block w-[140px]">
          <img
            src={poster.preview}
            alt={`${trip.short} trip poster`}
            width={744}
            height={1052}
            loading="lazy"
            className="w-full h-auto rounded-lg border border-line"
          />
        </a>
        <div className="space-y-3 min-w-0">
          <p className="text-[13.5px] leading-[1.55] text-secondary">
            {trip.short}&apos;s {trip.destination} trip on one page: the route, the price,
            what&apos;s in and £15 off every mate. The QR code opens your trip page. Print it on A4,
            or A3 for noticeboards, and put it up in halls, the library and the SU. Check your
            SU&apos;s poster rules first.
          </p>
          <a
            href={poster.pdf}
            target="_blank"
            rel="noreferrer"
            className="btn-base h-9 px-4 rounded-full bg-ink text-white text-[13px] hover:opacity-90"
          >
            Open the PDF to print <Icon name="external" className="w-3.5 h-3.5" />
          </a>
          <CopyBtn text={trip.url} label="Copy my trip link" />
        </div>
      </div>
    </Panel>
  );
}
