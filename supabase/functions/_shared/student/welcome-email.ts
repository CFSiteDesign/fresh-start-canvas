// The welcome email: sent the moment someone signs up to the giveaway, to the email they gave. Their two links, their
// uni's trip with its day-by-day plan, and their uni's ambassador. The WhatsApp welcome Ewan sends by hand says the
// same; this one arrives straight away.
//
// Sent through Resend from a Mad Monkey address, once per person (entrants.welcome_emailed_at). It sends nothing until
// both secrets are set (Lovable -> Project Settings -> Secrets):
//   RESEND_API_KEY          the Resend API key (the one the booking alerts use)
//   STUDENT_EMAIL_FROM      the sender, on a domain verified in Resend, like `Ewan at Mad Monkey <ewan@madmonkeyhostels.com>`
//   STUDENT_EMAIL_REPLY_TO  where replies go (optional), like `ewan@madmonkeyhostels.com`
//   SITE_URL                the student site (optional; https://all-in-concierge.lovable.app by default)

import { drawMonth, inLaunchWeek } from "./dates.ts";
import { welcomeTripFor, type WelcomeTrip } from "./desk.ts";
import { monthlyPrize, referralValue, shortUniName } from "./giveaway.ts";
import { DEPOSIT_PENCE, gbp } from "./money.ts";
import type { TripStore } from "./trip.ts";

export const DEFAULT_SITE = "https://all-in-concierge.lovable.app";

/** A photo for each trip that has one, from the site's own photos. */
const TRIP_PHOTO: Record<string, string> = {
  Cambodia: "/stories/cambodia-kohrong.jpg",
  Indonesia: "/stories/indonesia-gili.jpg",
};
/** Three moments from each trip's own film, at the top of its ticket (public/email). */
const TRIP_STRIP: Record<string, string> = {
  Cambodia: "/email/cambodia.jpg",
  Indonesia: "/email/indonesia.jpg",
};
/** For anyone whose uni has no trip on sale yet. */
const DEFAULT_PHOTO = "/stories/volleyball.jpg";

export type WelcomeEmailInput = {
  firstName: string | null;
  uni: string;
  me: string;
  share: string;
  site: string;
  trip: WelcomeTrip | null;
  ambassador: { name: string; instagram: string | null } | null;
  now?: Date;
};

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

const FONT = "font-family:Montserrat,Arial,Helvetica,sans-serif;";
const button = (href: string, label: string, bg: string, fg = "#0a0a0a") =>
  `<a href="${esc(href)}" style="${FONT}display:inline-block;background:${bg};color:${fg};font-size:15px;font-weight:800;text-decoration:none;padding:13px 22px;border:2px solid #0a0a0a">${esc(label)}</a>`;

/** The email: a subject, the designed version and plain text. Pure, so it's tested. */
export function welcomeEmail(i: WelcomeEmailInput): { subject: string; html: string; text: string } {
  const now = i.now ?? new Date();
  const first = i.firstName?.trim() || "there";
  const nights = monthlyPrize(drawMonth(now)).includes("mate") ? "7 free nights for you and a mate" : "7 free nights";
  const draws = `You're in both draws: ${nights} this month, and a free trip this term.`;
  const mates = `Every mate who enters on your link is +${referralValue(now)} entries${inLaunchWeek(now) ? " this week (launch week: double)" : ""}, no limit.`;
  const t = i.trip;
  const tripLine = t ? `${t.short}'s uni trip is on sale too: ${t.days} days in ${t.destination}, and ${gbp(DEPOSIT_PENCE)} holds your spot.` : null;
  const ask = i.ambassador
    ? `Questions? ${i.ambassador.name} is your ${i.uni} ambassador${i.ambassador.instagram ? `: message them on Instagram, @${i.ambassador.instagram}` : ""}.`
    : null;
  const photo = `${i.site}${(t && TRIP_PHOTO[t.destination]) || DEFAULT_PHOTO}`;
  const subject = `You're in, ${first}! 🐒`;

  const text = [
    `Hi ${first}!`,
    draws,
    `See your entries: ${i.me}`,
    `${mates} Your link: ${i.share}`,
    ...(t ? [`${tripLine} ${t.url}`, ...(t.plan ? [`Everything you'll get up to, day by day: ${t.plan}`] : [])] : []),
    ...(ask ? [ask] : []),
    "Ewan, Mad Monkey",
    `You're getting this because you entered the Mad Monkey giveaway with ${i.uni}. Don't want emails from us? Just reply and say so. T&Cs: ${i.site}/terms`,
  ].join("\n\n");

  // Option 3's top (the photo, a note from Ewan, their entries) and option 2's bottom (the trip as a ticket, the
  // ambassador, the sign-off), as Ewan picked on 4 Nov 2026.
  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f5efe2">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(draws)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5efe2"><tr><td align="center" style="padding:20px 10px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
  <tr><td style="background:#ffffff;padding:0"><img src="${esc(photo)}" width="560" alt="" style="display:block;width:100%;height:auto;border:0"></td></tr>
  <tr><td style="${FONT}background:#ffffff;padding:26px 24px 28px;color:#0a0a0a">
    <div style="${FONT}font-size:12px;font-weight:800;letter-spacing:.08em;color:#ff01aa;text-transform:uppercase">Mad Monkey giveaway</div>
    <h1 style="${FONT}margin:6px 0 14px;font-size:28px;line-height:1.15;font-weight:900">${i.firstName?.trim() ? `${esc(first)}, you're in.` : "You're in."} 🐒</h1>
    <p style="${FONT}margin:0 0 12px;font-size:16px;line-height:1.55">Hi ${esc(first)}, it's Ewan from Mad Monkey. ${esc(draws)}</p>
    <p style="${FONT}margin:0 0 18px;font-size:16px;line-height:1.55">${esc(mates)}</p>
    ${button(i.me, "See my entries", "#0a0a0a", "#ffffff")}
    <p style="${FONT}margin:14px 0 0;font-size:14px;line-height:1.5">Your link for mates: <a href="${esc(i.share)}" style="color:#0a0a0a;font-weight:800;word-break:break-all">${esc(i.share)}</a></p>
  </td></tr>
  <tr><td style="${FONT}background:#0a0a0a;padding:26px 20px 22px;color:#f5efe2">
    ${
      t
        ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5efe2;border:2px dashed #ccff01">${
            TRIP_STRIP[t.destination]
              ? `<tr><td style="padding:0"><img src="${esc(`${i.site}${TRIP_STRIP[t.destination]}`)}" width="516" alt="${esc(`${t.destination}: three moments from the trip`)}" style="display:block;width:100%;height:auto;border:0"></td></tr>`
              : ""
          }<tr><td style="${FONT}padding:18px;color:#0a0a0a">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
        <td style="${FONT}vertical-align:top"><div style="font-size:11px;font-weight:800;letter-spacing:.08em;color:#6b6555">FROM</div><div style="font-size:22px;font-weight:900;text-transform:uppercase">${esc(t.short)}</div></td>
        <td style="${FONT}vertical-align:top;text-align:right"><div style="font-size:11px;font-weight:800;letter-spacing:.08em;color:#6b6555">TO</div><div style="font-size:22px;font-weight:900;text-transform:uppercase">${esc(t.destination)}</div></td>
      </tr></table>
      <div style="border-top:2px dashed #0a0a0a;margin:14px 0"></div>
      <div style="${FONT}font-size:13px;font-weight:800;text-transform:uppercase">${t.days} days · ${t.route.length} stops</div>
      <div style="${FONT}font-size:14px;font-weight:600;line-height:1.5;margin-top:4px">${t.route.map(esc).join(" → ")}</div>
      <div style="${FONT}font-size:14px;font-weight:600;line-height:1.5;margin-top:8px">${esc(gbp(DEPOSIT_PENCE))} holds your spot, then pay the rest weekly or monthly. Flights aren't included.</div>
      <div style="margin-top:16px">${button(t.url, "SEE THE TRIP", "#0a0a0a", "#f5efe2")}</div>
      ${t.plan ? `<p style="${FONT}margin:12px 0 0;font-size:14px"><a href="${esc(t.plan)}" style="color:#0a0a0a;font-weight:800">Everything you'll get up to, day by day (PDF)</a></p>` : ""}
    </td></tr></table>`
        : ""
    }
    ${
      ask
        ? `<p style="${FONT}margin:${t ? "24px" : "0"} 0 0;font-size:15px;line-height:1.5;color:#f5efe2">Questions? <b>${esc(i.ambassador!.name)}</b> is your ${esc(i.uni)} ambassador${
            i.ambassador!.instagram
              ? `: message them on Instagram, <a href="https://instagram.com/${esc(i.ambassador!.instagram)}" style="color:#ccff01;font-weight:800">@${esc(i.ambassador!.instagram)}</a>`
              : ""
          }.</p>`
        : ""
    }
    <p style="${FONT}margin:22px 0 0;font-size:15px;color:#f5efe2">Ewan, Mad Monkey 🐒</p>
    <p style="${FONT}margin:22px 0 0;font-size:12px;line-height:1.5;color:#9a947f">You're getting this because you entered the Mad Monkey giveaway with ${esc(i.uni)}. Don't want emails from us? Just reply and say so. <a href="${esc(i.site)}/terms" style="color:#9a947f">T&amp;Cs</a></p>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
  return { subject, html, text };
}

export type OutgoingEmail = { to: string; subject: string; html: string; text: string };
export type Send = (m: OutgoingEmail) => Promise<{ sent: boolean; reason?: string }>;

/** Through Resend, from STUDENT_EMAIL_FROM. Without it (or the key) nothing is sent. */
export const sendWithResend: Send = async (m) => {
  const key = Deno.env.get("RESEND_API_KEY")?.trim();
  const from = Deno.env.get("STUDENT_EMAIL_FROM")?.trim();
  if (!key || !from) return { sent: false, reason: "RESEND_API_KEY or STUDENT_EMAIL_FROM isn't set" };
  const replyTo = Deno.env.get("STUDENT_EMAIL_REPLY_TO")?.trim();
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      from,
      to: [m.to],
      subject: m.subject,
      html: m.html,
      text: m.text,
      ...(replyTo ? { reply_to: replyTo, headers: { "List-Unsubscribe": `<mailto:${replyTo}?subject=Unsubscribe>` } } : {}),
    }),
  });
  if (!res.ok) return { sent: false, reason: `Resend said ${res.status}: ${(await res.text()).slice(0, 200)}` };
  return { sent: true };
};

/** Sends the welcome to someone who just signed up, once. Never throws: a failed email must not fail a sign-up. */
export async function sendWelcomeEmail(store: TripStore, token: string, site = DEFAULT_SITE, send: Send = sendWithResend, now = new Date()) {
  try {
    const me = await store.entrantBy("token", token);
    if (!me?.entered_at) return { sent: false, reason: "not entered" };
    if (!me.email) return { sent: false, reason: "no email" };
    if (me.welcome_emailed_at) return { sent: false, reason: "already sent" };
    const u = await store.tripUniById(me.university_id);
    if (!u?.slug) return { sent: false, reason: "no uni" };
    const advisors = await store.advisors();
    const a =
      advisors.find((x) => x.id === u.trip_ambassador_id) ??
      advisors.find((x) => x.university_id === u.id && x.status === "active");
    const mail = welcomeEmail({
      firstName: me.first_name,
      uni: shortUniName(u),
      me: `${site}/win/${u.slug}/me?t=${me.token}`,
      share: `${site}/win/${u.slug}?r=${me.referral_code ?? ""}`,
      site,
      trip: welcomeTripFor(u, site),
      ambassador: a ? { name: a.name.split(" ")[0] ?? a.name, instagram: a.ig_username ?? null } : null,
      now,
    });
    const r = await send({ to: me.email, ...mail });
    if (r.sent) await store.updateEntrant(me.id, { welcome_emailed_at: now.toISOString() });
    return r;
  } catch (e) {
    return { sent: false, reason: String(e) };
  }
}
