// Local demo mode: the giveaway's real rules against made-up data kept in this
// browser, so the pages and the desk can be clicked through before anything
// is deployed. Only loaded in dev with VITE_STUDENT_DEMO=1.

import { BadRequest, deskAction, publicAction, tripDeskAction, tripPublicAction } from "../../../supabase/functions/_shared/student/actions.ts";
import { applyExtra, confirmDeposit, extraProblem, markPaid } from "../../../supabase/functions/_shared/student/trip.ts";
import { MemoryStore, type MemoryData } from "../../../supabase/functions/_shared/student/memory.ts";
import { seedDemo } from "../../../supabase/functions/_shared/student/seed.ts";

const KEY = "mm_student_demo";
let loading: Promise<MemoryStore> | null = null;

function save(data: MemoryData) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(data));
  } catch {
    // Storage blocked: the demo still works until the page reloads.
  }
}

function load() {
  loading ??= (async () => {
    let data: MemoryData | null = null;
    try {
      data = JSON.parse(window.localStorage.getItem(KEY) ?? "null") as MemoryData | null;
    } catch {
      data = null;
    }
    data ??= await seedDemo();
    save(data);
    const store: MemoryStore = new MemoryStore(data, () => save(store.data));
    return store;
  })();
  return loading;
}

/** Answers like the network would: a short wait, and plain JSON. */
async function answer(run: () => Promise<unknown>) {
  await new Promise((r) => setTimeout(r, 250));
  try {
    return JSON.parse(JSON.stringify(await run())) as unknown;
  } catch (e) {
    if (e instanceof BadRequest) return { error: e.message };
    throw e;
  }
}

/** Stands in for Stripe: paying confirms straight away, as the payment relay would. */
async function demoPay(store: MemoryStore, action: string, body: Record<string, unknown>) {
  const b = await store.bookingById(String(body["booking_id"] ?? ""));
  if (!b) return { error: "That booking isn't on record." };
  const u = await store.tripUniById(b.university_id);
  const url = `/trip/${u?.slug}/booked?b=${b.id}&paid=1`;
  if (action === "pay") {
    const r = await confirmDeposit(store, b.id, { customerId: "cus_demo", paymentMethodId: "pm_demo", paymentIntentId: "pi_demo" }, { enforceSpots: true });
    return r.ok ? { url } : { error: r.error };
  }
  if (action === "pay_extra") {
    const owed = (await store.paymentsFor(b.id)).filter((p) => p.kind === "instalment" && !p.paid_at && p.status !== "cancelled").reduce((s, p) => s + p.amount_pence, 0);
    const problem = extraProblem(owed, Number(body["amount_pence"]));
    if (problem) return { error: problem };
    const r = await applyExtra(store, b.id, Number(body["amount_pence"]), body["mode"] === "lower" ? "lower" : "ahead", `pi_demo_extra_${Date.now()}`);
    return r.ok ? { url } : { error: r.error };
  }
  const due = (await store.paymentsFor(b.id)).filter((p) => !p.paid_at && p.status !== "cancelled" && (p.status === "late" || new Date(p.due_date) <= new Date()));
  if (!due.length) return { nothing: true };
  await markPaid(store, due.map((p) => p.id), "pi_demo_due");
  return { url };
}

export async function demoCall(fn: "giveaway" | "giveaway-admin" | "trip" | "trip-admin", action: string, body: Record<string, unknown>) {
  const store = await load();
  if (fn === "giveaway") return answer(() => publicAction(store, action, body, { ip: "127.0.0.1", userAgent: navigator.userAgent }));
  if (fn === "giveaway-admin") return answer(() => deskAction(store, action, body));
  if (fn === "trip-admin") return answer(() => tripDeskAction(store, action, body));
  if (action === "pay" || action === "pay_due" || action === "pay_extra") return answer(() => demoPay(store, action, body));
  return answer(() => tripPublicAction(store, action, body));
}

export function resetDemo() {
  try {
    window.localStorage.removeItem(KEY);
    window.localStorage.removeItem("mm_me");
    window.localStorage.removeItem("mm_touch");
  } catch {
    // nothing stored
  }
  loading = null;
}
