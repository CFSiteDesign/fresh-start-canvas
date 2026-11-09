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

// Slips that can't be anyone's real address, and what they meant. Two Liverpool students typed liverpool.ac.ul in the
// first week, so their welcome emails bounced (Ewan, 7 Nov 2026).
const DOMAIN_SLIPS: Record<string, string> = {
  "gmial.com": "gmail.com", "gmai.com": "gmail.com", "gamil.com": "gmail.com", "gnail.com": "gmail.com", "gmal.com": "gmail.com",
  "gmaill.com": "gmail.com", "gmail.co": "gmail.com", "gmail.cm": "gmail.com", "gmail.om": "gmail.com", "googlemail.co": "googlemail.com",
  "hotmial.com": "hotmail.com", "hotmai.com": "hotmail.com", "hotmal.com": "hotmail.com", "hotmail.co.ul": "hotmail.co.uk",
  "outlok.com": "outlook.com", "outllook.com": "outlook.com", "outloo.com": "outlook.com",
  "icoud.com": "icloud.com", "iclould.com": "icloud.com", "icluod.com": "icloud.com", "icloud.co": "icloud.com",
  "yaho.com": "yahoo.com", "yahooo.com": "yahoo.com", "yahoo.co.ul": "yahoo.co.uk",
};

/** The address they meant, when the one they typed has a slip no real address has (liverpool.ac.ul, gmail.con); otherwise null. */
export function emailSlip(raw: string) {
  const v = raw.trim();
  const at = v.lastIndexOf("@");
  if (at < 1) return null;
  const domain = v.slice(at + 1).toLowerCase();
  const fixed =
    DOMAIN_SLIPS[domain] ??
    (/\.(ac|co)\.(ul|uj|ui|ik|jk|yk|ukk|u|k)$/.test(domain) ? domain.replace(/\.(ul|uj|ui|ik|jk|yk|ukk|u|k)$/, ".uk") : null) ??
    (/\.(con|cmo|vom|xom|comm)$/.test(domain) ? domain.replace(/\.[a-z]+$/, ".com") : null) ??
    // A uni address missing its .uk: ljmu.ac.
    (/^[a-z0-9-]+\.ac$/.test(domain) ? `${domain}.uk` : null);
  return fixed && fixed !== domain ? `${v.slice(0, at)}@${fixed}` : null;
}

export const DISPOSABLE = new Set(["mailinator.com", "guerrillamail.com", "guerrillamail.net", "sharklasers.com", "10minutemail.com", "tempmail.com", "temp-mail.org", "yopmail.com", "trashmail.com", "getnada.com", "dispostable.com", "maildrop.cc", "throwawaymail.com", "fakeinbox.com", "mintemail.com", "emailondeck.com"]);

export type Contact = { kind: "whatsapp"; whatsapp: string } | { kind: "email"; email: string; emailNormalised: string };

/** The email box on its own. */
export function parseEmail(raw: string): { email: string; emailNormalised: string } | { error: string } {
  const v = (raw ?? "").trim();
  if (!v) return { error: "Add your email, so we can tell you if you win." };
  if (!isEmail(v)) return { error: "That email doesn't look right." };
  const slip = emailSlip(v);
  if (slip) return { error: `Check your email: did you mean ${slip}?` };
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
