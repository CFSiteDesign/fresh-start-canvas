// Share codes and private links. Web Crypto only, so the same code runs in the
// browser and in the edge functions.

// No O, 0, I or 1 in the random part: nobody should have to guess which one they are looking at.
// 32 characters, so a random byte maps onto it with no bias.
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function randomChars(n: number) {
  return Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => ALPHABET[b % 32]).join("");
}

/**
 * "JACK7F2": the share link is pegged to their name, so it reads as theirs
 * and every mate who enters on it is credited to them. Three random characters
 * keep two Jacks apart.
 */
export function shareCode(firstName: string) {
  const name = firstName
    .normalize("NFKD")
    .replace(/[^A-Za-z]/g, "")
    .toUpperCase()
    .slice(0, 10);
  return (name || "MATE") + randomChars(3);
}

export const SHARE_CODE_PATTERN = /^[A-Z]{1,10}[A-HJ-NP-Z2-9]{3}$/;

export function cleanShareCode(raw: string | null | undefined) {
  const code = (raw ?? "").trim().toUpperCase();
  return SHARE_CODE_PATTERN.test(code) ? code : null;
}

/** The private part of someone's "my entries" link. */
export function privateToken() {
  const bytes = crypto.getRandomValues(new Uint8Array(16));
  return btoa(String.fromCharCode(...bytes)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export const TOKEN_PATTERN = /^[\w-]{16,40}$/;
