import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";

import { QrCode } from "@/components/mm/QrCode";
import { studentApi } from "@/lib/student/api";
import { cleanSource } from "@/lib/student/shared";

type Search = { src?: string | undefined };

const SPOT: Record<string, string> = { library: "the library", su: "the SU", halls: "halls", gym: "the gym" };

/** A poster for one spot on campus: A4 and light, so it prints well in black and white too.
 *  Its QR code tags every sign-up with the spot, so the Giveaway tab shows which posters work. */
export const Route = createFileRoute("/_mm/win/$uni/poster")({
  validateSearch: (s: Record<string, unknown>): Search => ({ src: typeof s["src"] === "string" ? s["src"] : undefined }),
  head: () => ({ meta: [{ title: "Mad Monkey · Giveaway poster" }, { name: "robots", content: "noindex" }] }),
  component: Poster,
});

function Poster() {
  const { uni: slug } = Route.useParams();
  const { src } = Route.useSearch();
  const spot = cleanSource(src);
  const q = useQuery({ queryKey: ["mm-uni", slug, null, null], queryFn: () => studentApi.uni(slug, null, null) });
  const name = q.data?.uni?.short;
  const origin = typeof window === "undefined" ? "" : window.location.origin;
  const link = `${origin}/win/${slug}${spot ? `?src=${spot}` : ""}`;
  // The first monthly winner brings a mate (Ewan, 22 Oct 2026). A poster printed after November leaves it off.
  const november = Date.now() < Date.UTC(2026, 11, 1);

  if (q.data && !q.data.uni) {
    return (
      <main className="mx-auto max-w-md px-4 py-16">
        <p className="mm-display text-3xl">This uni&apos;s giveaway isn&apos;t open yet.</p>
        <p className="mt-3 font-medium">Ask Ewan to switch it on, then print the poster.</p>
      </main>
    );
  }

  return (
    <main className="py-6 print:py-0">
      <style>{"@page { size: A4; margin: 0 } @media print { .mm { background: #fff !important; min-height: 0 !important } .no-print { display: none !important } }"}</style>
      <div className="no-print mx-auto mb-5 flex max-w-[210mm] flex-wrap items-center justify-between gap-3 px-4">
        <p className="text-sm font-semibold">
          {spot && SPOT[spot] ? `The poster for ${SPOT[spot]}. ` : ""}Print it on A4, or save it as a PDF and print it at the library.
        </p>
        <button type="button" className="mm-btn mm-btn-lime mm-btn-sm" onClick={() => window.print()}>
          Print
        </button>
      </div>
      <div className="overflow-x-auto print:overflow-visible">
        <article className="mm-on-bone mm-dots mx-auto flex h-[297mm] w-[210mm] flex-col overflow-hidden px-[16mm] pb-[12mm] pt-[13mm] text-mm-ink print:shadow-none shadow-2xl">
          <header className="flex items-center justify-between gap-4">
            <img src="https://design.madmonkeyhostels.com/logo/mad-monkey-black.png" alt="Mad Monkey" style={{ width: "42mm", height: "auto" }} />
            <span className="mm-eyebrow text-right text-[13px]">{name ? `${name} × Mad Monkey` : ""}</span>
          </header>

          <h1 className="mm-display mt-[12mm] text-[27mm] leading-[0.9]">
            Win a <span className="bg-mm-lime px-[2mm] [box-decoration-break:clone]">free trip</span> to SE Asia.
          </h1>
          <p className="mt-[7mm] text-[7mm] font-bold leading-tight">A free trip every term. 7 free nights every month. Free to enter.</p>
          {november && (
            <p className="mt-[6mm]">
              <span className="mm-bubble bg-mm-pink text-[5mm]">November&apos;s winner takes a mate</span>
            </p>
          )}

          <div className="mt-auto flex items-end justify-between gap-[8mm]">
            <div className="min-w-0 pb-[2mm]">
              <p className="mm-display text-[15mm] leading-[0.9]">Scan to enter.</p>
              <p className="mt-[4mm] text-[5.5mm] font-bold">Takes 10 seconds{name ? `. ${name} students only.` : "."}</p>
            </div>
            <div className="shrink-0 border-[3px] border-mm-ink bg-white p-[3mm] shadow-[8px_8px_0_0_var(--color-mm-ink)]">
              <QrCode value={link} size={264} label={`QR code for ${link}`} light="#ffffff" />
            </div>
          </div>

          <p className="mt-[9mm] text-[3mm] font-medium leading-snug text-mm-ink/75">
            18+ current students{name ? ` at ${name}` : ""}, international students welcome. Free to enter, no purchase necessary. Full terms at {origin.replace(/^https?:\/\//, "")}/terms. This promotion is not sponsored, endorsed or administered by, or associated with, Instagram.
          </p>
        </article>
      </div>
    </main>
  );
}
