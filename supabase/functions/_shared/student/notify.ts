// Tells Ewan when someone books, and when the Concierge sends him a question it couldn't answer. Leads go to the Leads page.
// Bookings email through Resend (https://resend.com); without RESEND_API_KEY it does nothing, so a booking is never held up.
// Questions go the way the welcome email does: from Ewan's own Gmail to himself when that's set up, otherwise Resend.
//
// Secrets (Lovable -> Project Settings -> Secrets):
//   RESEND_API_KEY     the Resend API key
//   BOOKING_ALERT_TO   who gets it. Default: ewan@madmonkeyhostels.com
//   BOOKING_ALERT_FROM the sender, on a domain verified in Resend. Default: Resend's test sender, which only
//                      delivers to the Resend account's own address.
//   SITE_URL           the site's address, for the link back to the desk (optional)

import { gbp } from "./money.ts";
import { longDate } from "./dates.ts";
import { shortUniName } from "./giveaway.ts";
import type { TripStore } from "./trip.ts";
import { type Send, sendWelcomeMail } from "./welcome-email.ts";

export type BookingAlert = {
  who: string;
  uni: string;
  destination: string;
  departs: string | null;
  plan: string;
  totalPence: number;
  depositPence: number;
  spot: number;
  of: number;
  ambassador: string | null;
  commissionUsd: number | null;
  desk: string | null;
};

/** The email: a subject and plain text. Pure, so it's tested. */
export function bookingAlertEmail(b: BookingAlert): { subject: string; text: string } {
  const left = Math.max(0, b.of - b.spot);
  // Two deposits can race for the last spot. Stripe has already taken the money, so it stands; Ewan decides.
  const over = b.spot > b.of;
  return {
    subject: `${over ? "Over the cap! " : ""}New booking: ${b.who}, ${b.uni} ${b.destination} (spot ${b.spot} of ${b.of})`,
    text: [
      `${b.who} has booked the ${b.uni} trip to ${b.destination}.`,
      ...(over ? ["", `This booking takes the trip past its ${b.of} spots. Release the extra spots on the desk, or refund it there.`] : []),
      "",
      `Trip: ${b.uni}, ${b.destination}${b.departs ? `, departs ${b.departs}` : ""}`,
      `Plan: ${b.plan}, ${gbp(b.totalPence)} in total`,
      `Deposit paid: ${gbp(b.depositPence)}`,
      `Spot ${b.spot} of ${b.of}, ${left} left`,
      b.ambassador ? `Ambassador: ${b.ambassador}${b.commissionUsd != null ? ` ($${b.commissionUsd} commission on this booking, shared with them)` : ""}` : "No trip ambassador set",
      ...(b.desk ? ["", `Open the desk: ${b.desk}`] : []),
    ].join("\n"),
  };
}

/** Works out the booking's details from the store and emails Ewan. Never throws: a failed email must not fail the payment. */
export async function sendBookingAlert(store: TripStore, bookingId: string): Promise<{ sent: boolean; reason?: string }> {
  try {
    const key = Deno.env.get("RESEND_API_KEY")?.trim();
    if (!key) return { sent: false, reason: "RESEND_API_KEY isn't set" };
    const b = await store.bookingById(bookingId);
    if (!b || !b.deposit_paid_at) return { sent: false, reason: "no paid booking" };
    const u = await store.tripUniById(b.university_id);
    if (!u) return { sent: false, reason: "no uni" };
    const [me] = await store.entrantsById([b.entrant_id]);
    const paid = (await store.bookingsFor({ universityId: u.id, paidOnly: true })).filter((x) => x.status !== "refunded" && x.deposit_paid_at! <= b.deposit_paid_at!);
    const advisor = u.trip_ambassador_id ? (await store.advisors()).find((a) => a.id === u.trip_ambassador_id) : null;
    const site = Deno.env.get("SITE_URL")?.trim().replace(/\/$/, "");
    const { subject, text } = bookingAlertEmail({
      who: [me?.first_name, me?.last_name].filter(Boolean).join(" ") || "Someone",
      uni: shortUniName(u),
      destination: u.destination ?? "the trip",
      departs: u.departure_date ? longDate(new Date(`${u.departure_date}T00:00:00Z`)) : null,
      plan: b.plan,
      totalPence: b.total_pence,
      depositPence: 5000,
      spot: paid.length + (u.reserved_spots ?? 0),
      of: u.hard_cap_released ? u.hard_cap : u.soft_cap,
      ambassador: advisor?.name ?? null,
      commissionUsd: advisor ? 50 : null,
      desk: site ? `${site}/trips` : null,
    });
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        from: Deno.env.get("BOOKING_ALERT_FROM")?.trim() || "Mad Monkey bookings <onboarding@resend.dev>",
        to: [Deno.env.get("BOOKING_ALERT_TO")?.trim() || "ewan@madmonkeyhostels.com"],
        subject,
        text,
      }),
    });
    if (!res.ok) return { sent: false, reason: `Resend said ${res.status}: ${(await res.text()).slice(0, 200)}` };
    return { sent: true };
  } catch (e) {
    return { sent: false, reason: String(e) };
  }
}

/** A question the Concierge couldn't answer, sent to Ewan with everything he needs to reply. */
export type QuestionAlert = {
  ambassador: string;
  uni: string | null;
  question: string;
  context: string | null;
  told: string | null;
  chat: string | null;
  /** The desk's Leads page, where the answer goes. */
  answer?: string | null;
};

export function questionAlertEmail(q: QuestionAlert): { subject: string; text: string } {
  return {
    subject: `Question from ${q.ambassador}${q.uni ? ` (${q.uni})` : ""}: ${q.question.slice(0, 70)}`,
    text: [
      `${q.ambassador}${q.uni ? ` at ${q.uni}` : ""} asked the Concierge something it couldn't answer.`,
      "",
      `What they asked: ${q.question}`,
      ...(q.context ? [`Context: ${q.context}`] : []),
      ...(q.told ? [`What they were told: ${q.told}`] : []),
      "",
      "Answer it on the desk's Leads page and the ambassador sees your answer in My leads. The Concierge learns it too.",
      ...(q.answer ? [`Answer it here: ${q.answer}`] : []),
      ...(q.chat ? [`The whole chat: ${q.chat}`] : []),
    ].join("\n"),
  };
}

const escapeHtml = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Emails Ewan the question. Never throws: a failed email must not fail the Concierge's reply. */
export async function sendQuestionAlert(q: QuestionAlert, send: Send = sendWelcomeMail): Promise<{ sent: boolean; reason?: string }> {
  try {
    const { subject, text } = questionAlertEmail(q);
    const html = `<div style="font-family:sans-serif;font-size:15px;line-height:1.5">${escapeHtml(text).replace(/\n/g, "<br>")}</div>`;
    return await send({ to: Deno.env.get("BOOKING_ALERT_TO")?.trim() || "ewan@madmonkeyhostels.com", subject, text, html });
  } catch (e) {
    return { sent: false, reason: String(e) };
  }
}
