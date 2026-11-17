import { useQuery } from "@tanstack/react-query";

import { PageHead } from "@/components/portal/amb";
import { Empty, Panel, PanelHeader, Pending, SkeletonRows, SkeletonStats, Stat, Tag } from "@/components/desk/kit";
import { BonusLadder } from "@/components/portal/Bonuses";
import { DEMO_AMBASSADOR } from "@/components/portal/demo";
import { uniShort, useMyUni } from "@/components/portal/useMyUni";
import { db } from "@/lib/db";
import { shortDate } from "@/lib/desk";
import { tripApi } from "@/lib/student/api";
import {
  ambassadorAmount,
  commissionState,
  gbp,
  longDate,
  noRefundFrom,
  payableFrom,
  usd,
  type CommissionState,
} from "@/lib/student/shared";

/** paid_pence and price_pence: what the student's paid and the price their 35% is worked out on. */
type CommissionRow = {
  id: string;
  amount_usd: number;
  status: "earned" | "voided" | "paid";
  earned_at: string;
  paid_at: string | null;
  paid_pence?: number | null;
  price_pence?: number | null;
};
type Me = { commission_share: number | null; creator_code: string | null; code_status: string | null };

const STATE: Record<CommissionState, { label: string; tone: "gold" | "success" | "violet" | "muted"; tip: string }> = {
  pending: { label: "On its way", tone: "gold", tip: "The student can still get a refund. It's paid once they've paid 35% of their trip, or 30 days before it leaves." },
  ready: { label: "Being paid", tone: "success", tip: "The student's paid 35% of their trip, so it can't be refunded. Mad Monkey pays it by bank transfer." },
  paid: { label: "Paid", tone: "violet", tip: "Sent to you by bank transfer." },
  refunded: { label: "Refunded", tone: "muted", tip: "The student was refunded, so this one doesn't earn commission." },
};

const ago = (days: number) => new Date(Date.now() - days * 86_400_000).toISOString();
/** The demo's example bookings. Made up, and shown without amounts so they don't suggest anyone's share. */
const DEMO_ROWS: CommissionRow[] = [
  { id: "demo-c1", amount_usd: 50, status: "earned", earned_at: ago(2), paid_at: null },
  { id: "demo-c2", amount_usd: 50, status: "earned", earned_at: ago(9), paid_at: null },
  { id: "demo-c3", amount_usd: 50, status: "voided", earned_at: ago(20), paid_at: null },
];

/** What the ambassador's bookings earn them, what's on its way, and when it's paid. */
export function EarningsTab({ demo }: { demo?: boolean | undefined }) {
  const { q: uniQ, uni, advisorId, signedIn } = useMyUni(demo);
  const departure = (uni as { departure_date?: string | null } | null | undefined)?.departure_date ?? null;

  const meQ = useQuery({
    queryKey: ["earnings-me", advisorId],
    enabled: !demo && !!advisorId,
    queryFn: async () => {
      const { data } = await db.from("advisors").select("commission_share, creator_code, code_status").eq("id", advisorId!).maybeSingle();
      return (data ?? { commission_share: null, creator_code: null, code_status: null }) as Me;
    },
  });
  const rowsQ = useQuery({
    queryKey: ["earnings-rows", advisorId],
    enabled: !demo && !!advisorId,
    queryFn: async () => {
      // With how much each student has paid, for the 35% rule. Until that function is on the database, the plain rows.
      const withPaid = await db.rpc("ambassador_commissions", { advisor: advisorId });
      if (!withPaid.error) return (withPaid.data ?? []) as CommissionRow[];
      const { data, error } = await db
        .from("trip_commissions")
        .select("id, amount_usd, status, earned_at, paid_at")
        .eq("advisor_id", advisorId!)
        .order("earned_at", { ascending: false });
      if (error) throw error;
      return (data ?? []) as CommissionRow[];
    },
  });
  // The same trip page the My trip tab reads, for the free place.
  const pageQ = useQuery({
    queryKey: ["my-trip-page", uni?.slug],
    enabled: !!uni?.slug,
    queryFn: () => tripApi.page(uni!.slug!, null, null),
  });

  const header = (
    <PageHead eyebrow="Earnings" title="What you've earned." sub="What your bookings earn you, what's on its way, and when it's paid. Plus the bonuses you're climbing towards." />
  );

  if (!signedIn) {
    return (
      <div className="space-y-5">
        {header}
        <Panel>
          <Empty text="No ambassador signed in" hint="Sign in as an ambassador to see their earnings, or open the demo." />
        </Panel>
      </div>
    );
  }

  const me: Me | undefined = demo ? { commission_share: null, creator_code: DEMO_AMBASSADOR.code, code_status: "live" } : meQ.data;
  const rows = demo ? DEMO_ROWS : rowsQ.data;
  if (uni === undefined || !me || !rows) {
    return (
      <div className="space-y-5">
        {header}
        <Pending query={[uniQ, meQ, rowsQ]}>
          <Panel>
            <SkeletonStats n={4} />
          </Panel>
          <Panel>
            <SkeletonRows rows={3} />
          </Panel>
        </Pending>
      </div>
    );
  }

  const share = me.commission_share;
  const shown = rows.map((r) => {
    const paid = r.paid_pence != null && r.price_pence ? { paid_pence: r.paid_pence, price_pence: r.price_pence } : null;
    return { ...r, paid, state: commissionState(r, departure, new Date(), paid), amount: ambassadorAmount(r.amount_usd, share) };
  });
  const counting = shown.filter((r) => r.state !== "refunded");
  const sum = (st: CommissionState) => shown.filter((r) => r.state === st).reduce((s, r) => s + (r.amount ?? 0), 0);
  const count = (st: CommissionState) => shown.filter((r) => r.state === st).length;
  const money = share != null;
  const payFrom = departure ? payableFrom(departure) : null;
  const short = uni ? uniShort(uni) : "your uni";
  const sold = pageQ.data?.spots?.sold ?? null;
  const code = me.code_status === "live" ? me.creator_code : null;

  return (
    <div className="space-y-5">
      {header}

      <Panel>
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-line">
          <Stat label="Bookings earning" value={counting.length} tone="violet" tip="Bookings at your uni where the deposit has cleared and they haven't been refunded." />
          <Stat
            label="On its way"
            value={money ? usd(sum("pending")) : count("pending")}
            suffix={money ? undefined : count("pending") === 1 ? "booking" : "bookings"}
            tone="gold"
            hint="Paid once they've paid 35%"
            tip="Earned. Paid as soon as the student has paid 35% of their trip, or 30 days before it leaves."
          />
          <Stat
            label="Being paid"
            value={money ? usd(sum("ready")) : count("ready")}
            suffix={money ? undefined : count("ready") === 1 ? "booking" : "bookings"}
            tone="success"
            tip="The student's past 35%, so it can't be refunded. Mad Monkey sends it by bank transfer."
          />
          <Stat
            label="Paid to you"
            value={money ? usd(sum("paid")) : count("paid")}
            suffix={money ? undefined : count("paid") === 1 ? "booking" : "bookings"}
            tip="Already sent to your bank account."
          />
        </div>
      </Panel>

      <div className="grid grid-cols-1 min-[900px]:grid-cols-2 gap-5 items-start">
        <div className="space-y-5">
          <Panel>
            <PanelHeader title={`${short}'s trip`} tip="Every student who pays their £50 deposit on your uni's trip earns you a share of the commission." />
            {!shown.length ? (
              <Empty text="No bookings yet" hint={`Every student who pays their £50 deposit on ${short}'s trip shows up here.`} />
            ) : (
              <div className="divide-y divide-line">
                {shown.map((r) => {
                  const s = STATE[r.state];
                  return (
                    <div key={r.id} className="row flex-wrap py-2.5">
                      <div className="min-w-0 flex-1">
                        <div className="text-[13.5px] text-ink">Booking, deposit paid {shortDate(r.earned_at)}</div>
                        <div className="text-[12px] text-muted">
                          {r.state === "paid" && r.paid_at
                            ? `Paid ${shortDate(r.paid_at)}`
                            : r.state === "pending" && r.paid
                              ? `Paid once they've paid ${gbp(noRefundFrom(r.paid.price_pence), { exact: true })}, 35% of their trip`
                              : r.state === "pending" && payFrom
                                ? `Paid once they've paid 35%, or from ${longDate(payFrom)}`
                              : r.state === "ready"
                                ? "Mad Monkey is sending it"
                                : r.state === "refunded"
                                  ? "No commission"
                                  : ""}
                        </div>
                      </div>
                      <Tag tone={s.tone} tip={s.tip}>
                        {s.label}
                      </Tag>
                      {money && <span className="w-16 text-right text-[13.5px] font-semibold tabular-nums text-ink">{r.state === "refunded" ? "–" : usd(r.amount ?? 0)}</span>}
                    </div>
                  );
                })}
              </div>
            )}
          </Panel>

          {sold != null && <BonusLadder sold={sold} short={short} />}
        </div>

        <div className="space-y-5">
          <Panel>
            <PanelHeader title="Other ALL IN trips with your code" right={<Tag tone="gold">Coming soon</Tag>} />
            <div className="p-4 space-y-2 text-[13.5px] leading-[1.55] text-ink">
              <p>
                Anyone who books an ALL IN trip (any trip that isn&apos;t {short}&apos;s uni trip) with your code
                {code ? <> (<span className="mono">{code}</span>)</> : ""} or your booking links earns you commission too.
                Those bookings will show here as soon as the booking site starts sharing them.
              </p>
              <p>
                Your uni trip bookings are separate: they&apos;re on the left, and they count towards your commission and your bonuses.
              </p>
              <p className="text-[12.5px] text-muted">Until then they&apos;re still counted: Mad Monkey sees every booking made with your code.</p>
            </div>
          </Panel>

          <Panel>
            <PanelHeader title="How you get paid" />
            <ul className="p-4 list-disc pl-8 space-y-1.5 text-[13.5px] leading-[1.55] text-ink">
              <li>By bank transfer, from Mad Monkey.</li>
              <li>
                As soon as the student has paid 35% of their trip (their deposit counts), because after that it
                can&apos;t be refunded. At the latest, 30 days before the trip leaves
                {payFrom ? `: ${longDate(payFrom)} for ${short}'s trip` : ""}.
              </li>
              <li>A booking that gets refunded doesn&apos;t earn commission.</li>
              <li>Make sure Ewan has your bank details: send them to Ewan: tap your initial, top right, then WhatsApp Ewan.</li>
            </ul>
          </Panel>

          {!money && (
            <p className="text-[12.5px] text-muted">
              Your share of each booking&apos;s commission is set out in your ambassador agreement. Amounts will show here once Ewan has added it.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
