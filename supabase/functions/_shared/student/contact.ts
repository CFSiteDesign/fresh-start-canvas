// How a student can be reached: a WhatsApp number (UK or from anywhere) or an email address.
// Shared by the giveaway sign-up, the trip booking and the desk. No imports, so it loads anywhere.

/** UK mobile in any common shape to +447xxxxxxxxx, or null if it isn't one. */
export function ukMobile(raw: string) {
  const digits = raw.replace(/[\s\-().]/g, "");
  const m = digits.match(/^(?:\+44|0044|44|0)(7\d{9})$/);
  return m ? `+44${m[1]}` : null;
}

/**
 * A WhatsApp number as +<country><number>: a UK mobile in any common shape (07700 900123), or a number from
 * anywhere written with its country code (+34 612 345 678, 0034...). Null if it can't be a phone number.
 * A number without a country code that isn't a UK mobile is refused: we can't tell which country it is.
 */
export function whatsappNumber(raw: string) {
  const uk = ukMobile(raw);
  if (uk) return uk;
  const digits = raw.trim().replace(/[\s\-().]/g, "");
  const m = digits.match(/^(?:\+|00)([1-9]\d{7,14})$/);
  return m ? `+${m[1]}` : null;
}

export function isEmail(raw: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(raw.trim());
}

/** Lowercase, and collapse Gmail dots and plus-tags so one inbox is one person. */
export function normaliseEmail(raw: string) {
  const email = raw.trim().toLowerCase();
  const [local, domain] = email.split("@");
  if (!local || !domain) return email;
  if (domain === "gmail.com" || domain === "googlemail.com") return `${(local.split("+")[0] ?? "").replace(/\./g, "")}@gmail.com`;
  return `${local.split("+")[0]}@${domain}`;
}

export const DISPOSABLE = new Set(["mailinator.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "10minutemail.com", "tempmail.com", "temp-mail.org", "yopmail.com", "trashmail.com", "getnada.com", "dispostable.com", "maildrop.cc", "throwawaymail.com", "fakeinbox.com", "mintemail.com", "emailondeck.com"]);

export type Contact = { kind: "whatsapp"; whatsapp: string } | { kind: "email"; email: string; emailNormalised: string };

/** The email box on its own. */
export function parseEmail(raw: string): { email: string; emailNormalised: string } | { error: string } {
  const v = (raw ?? "").trim();
  if (!v) return { error: "Add your email, so we can tell you if you win." };
  if (!isEmail(v)) return { error: "That email doesn't look right." };
  const emailNormalised = normaliseEmail(v);
  if (DISPOSABLE.has(emailNormalised.split("@")[1] ?? "")) return { error: "Use your real inbox, that's where we'd tell you if you won." };
  return { email: v.slice(0, 200), emailNormalised };
}

/** The WhatsApp box on its own. */
export function parseWhatsapp(raw: string): { whatsapp: string } | { error: string } {
  const v = (raw ?? "").trim();
  if (!v) return { error: "Add your WhatsApp number, so we can tell you if you win." };
  const whatsapp = whatsappNumber(v);
  if (!whatsapp) return { error: "That number doesn't look right. A UK mobile like 07700 900123, or your number with its country code, like +34 612 345 678." };
  return { whatsapp };
}

/** One box, either way: anything with an @ is an email, anything else a WhatsApp number. Pages cached from before 1 Nov 2026 still send this. */
export function parseContact(raw: string): Contact | { error: string } {
  const v = (raw ?? "").trim();
  if (!v) return { error: "Add your WhatsApp number or your email, so we can tell you if you win." };
  if (v.includes("@")) {
    const mail = parseEmail(v);
    return "error" in mail ? mail : { kind: "email", ...mail };
  }
  const number = parseWhatsapp(v);
  return "error" in number ? number : { kind: "whatsapp", ...number };
}
