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
const button = (href: string, label: string, bg = "#ccff01") =>
  `<a href="${esc(href)}" style="${FONT}display:inline-block;background:${bg};color:#0a0a0a;font-size:15px;font-weight:800;text-decoration:none;padding:13px 22px;border:2px solid #0a0a0a">${esc(label)}</a>`;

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
  const photo = t && TRIP_PHOTO[t.destination] ? `${i.site}${TRIP_PHOTO[t.destination]}` : null;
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

  const html = `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f5efe2">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">${esc(draws)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5efe2"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:2px solid #0a0a0a">
  <tr><td style="background:#0a0a0a;padding:18px 24px"><img src="${esc(i.site)}/stories/logo-white.png" width="120" height="36" alt="Mad Monkey" style="display:block;border:0"></td></tr>
  <tr><td style="${FONT}padding:28px 24px 6px;color:#0a0a0a">
    <h1 style="${FONT}margin:0 0 12px;font-size:30px;line-height:1.05;font-weight:900;text-transform:uppercase">You're in, ${esc(first)}!</h1>
    <p style="${FONT}margin:0 0 20px;font-size:16px;line-height:1.5">${esc(draws)}</p>
    ${button(i.me, "See my entries")}
  </td></tr>
  <tr><td style="padding:22px 24px 0">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#ccff01;border:2px solid #0a0a0a"><tr><td style="${FONT}padding:16px 18px;color:#0a0a0a">
      <div style="${FONT}font-size:13px;font-weight:900;text-transform:uppercase;letter-spacing:.04em">Get more entries</div>
      <p style="${FONT}margin:6px 0 8px;font-size:15px;line-height:1.45">${esc(mates)} Send this to your mates:</p>
      <a href="${esc(i.share)}" style="${FONT}font-size:14px;font-weight:800;color:#0a0a0a;word-break:break-all">${esc(i.share)}</a>
    </td></tr></table>
  </td></tr>
  ${
    t
      ? `<tr><td style="padding:26px 24px 0">
    ${photo ? `<img src="${esc(photo)}" width="508" alt="" style="display:block;width:100%;height:auto;border:2px solid #0a0a0a">` : ""}
    <div style="${FONT}margin-top:16px;font-size:12px;font-weight:900;text-transform:uppercase;letter-spacing:.05em;color:#0a0a0a">${esc(t.short)} uni trip</div>
    <div style="${FONT}margin-top:2px;font-size:26px;line-height:1.1;font-weight:900;text-transform:uppercase;color:#0a0a0a">${esc(t.destination)}</div>
    <p style="${FONT}margin:6px 0 4px;font-size:14px;font-weight:700;color:#0a0a0a">${t.days} days · ${t.route.map(esc).join(" → ")}</p>
    <p style="${FONT}margin:0 0 16px;font-size:15px;line-height:1.5;color:#0a0a0a">${esc(gbp(DEPOSIT_PENCE))} holds your spot, then pay the rest weekly or monthly. Flights aren't included.</p>
    ${button(t.url, "See the trip", "#ff01aa")}
    ${t.plan ? `<p style="${FONT}margin:14px 0 0;font-size:14px"><a href="${esc(t.plan)}" style="color:#0a0a0a;font-weight:800">Everything you'll get up to, day by day (PDF)</a></p>` : ""}
  </td></tr>`
      : ""
  }
  ${
    ask
      ? `<tr><td style="padding:24px 24px 0"><p style="${FONT}margin:0;font-size:15px;line-height:1.5;color:#0a0a0a">Questions? <b>${esc(i.ambassador!.name)}</b> is your ${esc(i.uni)} ambassador${
          i.ambassador!.instagram
            ? `: message them on Instagram, <a href="https://instagram.com/${esc(i.ambassador!.instagram)}" style="color:#0a0a0a;font-weight:800">@${esc(i.ambassador!.instagram)}</a>`
            : ""
        }.</p></td></tr>`
      : ""
  }
  <tr><td style="${FONT}padding:24px 24px 26px;font-size:15px;color:#0a0a0a">Ewan, Mad Monkey 🐒</td></tr>
</table>
<p style="${FONT}max-width:560px;margin:14px auto 0;font-size:12px;line-height:1.5;color:#6b6555">You're getting this because you entered the Mad Monkey giveaway with ${esc(i.uni)}. Don't want emails from us? Just reply and say so. <a href="${esc(i.site)}/terms" style="color:#6b6555">T&amp;Cs</a></p>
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
