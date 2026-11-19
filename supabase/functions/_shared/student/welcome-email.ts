// The welcome email: sent the moment someone signs up to the giveaway, to the email they gave. Their two links, their
// uni's trip with its day-by-day plan, and their uni's ambassador. The WhatsApp welcome Ewan sends by hand says the
// same; this one arrives straight away.
//
// Once per person (entrants.welcome_emailed_at). It goes out through Ewan's own Gmail when that's set up, so it comes
// from ewan@madmonkeyhostels.com, lands in his Sent folder and replies come straight back (madmonkeyhostels.com only
// accepts mail from services it trusts, and Google is one). Otherwise through Resend, once the domain is verified there.
// Nothing is sent until one of them is set up (Lovable -> Project Settings -> Secrets):
//   Gmail:   GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET, GMAIL_REFRESH_TOKEN (an OAuth client in Google Cloud with the
//            Gmail API on, and a refresh token for ewan@madmonkeyhostels.com with the gmail.send scope)
//   Resend:  RESEND_API_KEY and STUDENT_EMAIL_FROM (a sender on a domain verified in Resend)
//   Both:    STUDENT_EMAIL_FROM (optional for Gmail; `Ewan at Mad Monkey <ewan@madmonkeyhostels.com>` by default),
//            STUDENT_EMAIL_REPLY_TO (optional), SITE_URL (optional; https://all-in-concierge.lovable.app by default)

import { doubleWeek, drawMonth, inLaunchWeek } from "./dates.ts";
import { welcomeTripFor, type WelcomeTrip } from "./desk.ts";
import { creatorFor } from "./creators.ts";
import { monthlyPrize, referralValue, shortUniName } from "./giveaway.ts";
import { DEPOSIT_PENCE, gbp } from "./money.ts";
import type { Advisor, TripStore, UniTrip } from "./trip.ts";

import { DEFAULT_SITE } from "./site.ts";
export { DEFAULT_SITE };

/** A photo for each trip that has one, from the site's own photos. */
export const TRIP_PHOTO: Record<string, string> = {
  Cambodia: "/stories/cambodia-kohrong.jpg",
  Indonesia: "/stories/indonesia-gili.jpg",
  Vietnam: "/stories/vietnam-hero.jpg",
};
/** Three moments from each trip's own film, at the top of its ticket (public/email). Vietnam's: the river jump, the
 *  crew behind the Mad Monkey flag in Ha Giang and the cave backflip. */
export const TRIP_STRIP: Record<string, string> = {
  Cambodia: "/email/cambodia.jpg",
  Indonesia: "/email/indonesia.jpg",
  Vietnam: "/email/vietnam.jpg",
};
/** For anyone whose uni has no trip on sale yet. */
const DEFAULT_PHOTO = "/stories/volleyball.jpg";

export type WelcomeEmailInput = {
  firstName: string | null;
  /** The uni's short name, or the creator's first name on a creator's own giveaway (`creator`). */
  uni: string;
  creator?: boolean;
  /** When their giveaway opened: its first week, every entry counts double (dates.ts doubleWeek). */
  opened?: string | null;
  me: string;
  share: string;
  site: string;
  trip: WelcomeTrip | null;
  ambassador: { name: string; instagram: string | null } | null;
  now?: Date;
};

export const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

export const FONT = "font-family:Montserrat,Arial,Helvetica,sans-serif;";
export const button = (href: string, label: string, bg: string, fg = "#0a0a0a") =>
  `<a href="${esc(href)}" style="${FONT}display:inline-block;background:${bg};color:${fg};font-size:15px;font-weight:800;text-decoration:none;padding:13px 22px;border:2px solid #0a0a0a">${esc(label)}</a>`;

/** The email: a subject, the designed version and plain text. Pure, so it's tested. */
export function welcomeEmail(i: WelcomeEmailInput): { subject: string; html: string; text: string } {
  const now = i.now ?? new Date();
  const first = i.firstName?.trim() || "there";
  const nights = monthlyPrize(drawMonth(now)).includes("mate") ? "7 free nights for you and a mate" : "7 free nights";
  const draws = `You're in both draws: ${nights} this month, and a free trip this term.`;
  const week = inLaunchWeek(now) ? null : doubleWeek(i.opened, now);
  const mates = `Every mate who enters on your link is +${referralValue(now, i.opened)} entries${inLaunchWeek(now) ? " this week (launch week: double)" : week ? ` until ${week.label} (double week: every entry counts double)` : ""}, no limit.`;
  const t = i.trip;
  const tripLine = t
    ? t.creator
      ? `${t.short}'s ${t.destination} trip is on sale too: ${t.days} days, and ${gbp(DEPOSIT_PENCE)} holds your spot.`
      : `${t.short}'s uni trip is on sale too: ${t.days} days in ${t.destination}, and ${gbp(DEPOSIT_PENCE)} holds your spot.`
    : null;
  // A creator is their own ambassador: "message Amber", not "Amber is your Amber ambassador".
  const ask = i.ambassador
    ? i.creator
      ? `Questions? Just message ${i.ambassador.name}${i.ambassador.instagram ? ` on Instagram, @${i.ambassador.instagram}` : ""}.`
      : `Questions? ${i.ambassador.name} is your ${i.uni} ambassador${i.ambassador.instagram ? `: message them on Instagram, @${i.ambassador.instagram}` : ""}.`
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
        ? `<p style="${FONT}margin:${t ? "24px" : "0"} 0 0;font-size:15px;line-height:1.5;color:#f5efe2">Questions? ${i.creator ? "Just message " : ""}<b>${esc(i.ambassador!.name)}</b>${i.creator ? "" : ` is your ${esc(i.uni)} ambassador`}${
            i.ambassador!.instagram
              ? `${i.creator ? " on Instagram, " : ": message them on Instagram, "}<a href="https://instagram.com/${esc(i.ambassador!.instagram)}" style="color:#ccff01;font-weight:800">@${esc(i.ambassador!.instagram)}</a>`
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

const DEFAULT_FROM = "Ewan at Mad Monkey <ewan@madmonkeyhostels.com>";

/** Base64 of UTF-8 text, wrapped at 76 characters as email bodies need. */
function b64(text: string, wrap = false) {
  const bytes = new TextEncoder().encode(text);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  const out = btoa(bin);
  return wrap ? (out.match(/.{1,76}/g) ?? []).join("\r\n") : out;
}

/** The whole email as Gmail takes it: plain text and the designed version, with an emoji-safe subject. Pure, so it's tested. */
export function mimeMessage(m: OutgoingEmail & { from: string; replyTo?: string | null }, boundary = `mm-${crypto.randomUUID()}`) {
  return [
    `From: ${m.from}`,
    `To: ${m.to}`,
    ...(m.replyTo ? [`Reply-To: ${m.replyTo}`, `List-Unsubscribe: <mailto:${m.replyTo}?subject=Unsubscribe>`] : []),
    `Subject: =?UTF-8?B?${b64(m.subject)}?=`,
    "MIME-Version: 1.0",
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    "",
    `--${boundary}`,
    "Content-Type: text/plain; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64(m.text, true),
    `--${boundary}`,
    "Content-Type: text/html; charset=UTF-8",
    "Content-Transfer-Encoding: base64",
    "",
    b64(m.html, true),
    `--${boundary}--`,
    "",
  ].join("\r\n");
}

let gmailToken: { value: string; until: number } | null = null;

/** Through Ewan's own Gmail, as him. Without the three Gmail secrets nothing is sent. */
export const sendWithGmail: Send = async (m) => {
  const id = Deno.env.get("GMAIL_CLIENT_ID")?.trim();
  const secret = Deno.env.get("GMAIL_CLIENT_SECRET")?.trim();
  const refresh = Deno.env.get("GMAIL_REFRESH_TOKEN")?.trim();
  if (!id || !secret || !refresh) return { sent: false, reason: "GMAIL_CLIENT_ID, GMAIL_CLIENT_SECRET or GMAIL_REFRESH_TOKEN isn't set" };
  if (!gmailToken || gmailToken.until < Date.now()) {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ client_id: id, client_secret: secret, refresh_token: refresh, grant_type: "refresh_token" }),
    });
    if (!res.ok) return { sent: false, reason: `Google sign-in said ${res.status}: ${(await res.text()).slice(0, 200)}` };
    const t = (await res.json()) as { access_token: string; expires_in: number };
    gmailToken = { value: t.access_token, until: Date.now() + (t.expires_in - 60) * 1000 };
  }
  const raw = mimeMessage({
    ...m,
    from: Deno.env.get("STUDENT_EMAIL_FROM")?.trim() || DEFAULT_FROM,
    replyTo: Deno.env.get("STUDENT_EMAIL_REPLY_TO")?.trim() || null,
  });
  const res = await fetch("https://gmail.googleapis.com/gmail/v1/users/me/messages/send", {
    method: "POST",
    headers: { Authorization: `Bearer ${gmailToken.value}`, "Content-Type": "application/json" },
    body: JSON.stringify({ raw: b64(raw).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") }),
  });
  if (!res.ok) return { sent: false, reason: `Gmail said ${res.status}: ${(await res.text()).slice(0, 200)}` };
  return { sent: true };
};

/** Gmail when it's set up, otherwise Resend. */
export const sendWelcomeMail: Send = (m) => (Deno.env.get("GMAIL_REFRESH_TOKEN")?.trim() ? sendWithGmail(m) : sendWithResend(m));

/** A uni's ambassador for its emails: the trip's own ambassador, or whoever's active at the uni. First name only. */
export function uniAmbassador(advisors: Advisor[], u: UniTrip) {
  const a = advisors.find((x) => x.id === u.trip_ambassador_id) ?? advisors.find((x) => x.university_id === u.id && x.status === "active");
  return a ? { name: a.name.split(" ")[0] ?? a.name, instagram: a.ig_username ?? null } : null;
}

/** Sends the welcome to someone who just signed up, once. Never throws: a failed email must not fail a sign-up. */
export async function sendWelcomeEmail(store: TripStore, token: string, site = DEFAULT_SITE, send: Send = sendWelcomeMail, now = new Date()) {
  try {
    const me = await store.entrantBy("token", token);
    if (!me?.entered_at) return { sent: false, reason: "not entered" };
    if (!me.email) return { sent: false, reason: "no email" };
    if (me.welcome_emailed_at) return { sent: false, reason: "already sent" };
    const u = await store.tripUniById(me.university_id);
    if (!u?.slug) return { sent: false, reason: "no uni" };
    const creator = creatorFor(u.slug);
    const mail = welcomeEmail({
      firstName: me.first_name,
      uni: creator?.name ?? shortUniName(u),
      creator: !!creator,
      opened: u.giveaway_opened_at ?? null,
      me: `${site}/win/${u.slug}/me?t=${me.token}`,
      share: `${site}/win/${u.slug}?r=${me.referral_code ?? ""}`,
      site,
      trip: welcomeTripFor(u, site),
      ambassador: uniAmbassador(await store.advisors(), u),
      now,
    });
    const r = await send({ to: me.email, ...mail });
    if (r.sent) await store.updateEntrant(me.id, { welcome_emailed_at: now.toISOString() });
    return r;
  } catch (e) {
    return { sent: false, reason: String(e) };
  }
}
