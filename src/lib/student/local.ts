// What the student's own browser remembers: who they are on this device, and
// which mate's link or poster brought them here. Storage can be blocked
// (private windows, strict settings), so every read and write is guarded and
// the pages work without it.

const ME = "mm_me";
const TOUCH = "mm_touch";
const THIRTY_DAYS = 30 * 86_400_000;

function read(key: string) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Storage blocked: they'll just need their link again next time.
  }
}

/** Their private "my entries" token, once they've entered on this device. */
export function myToken() {
  return typeof window === "undefined" ? null : read(ME);
}

export function rememberMe(token: string) {
  write(ME, token);
}

type Touch = { ref: string | null; src: string | null; at: number };

/** The mate's link (?r=) and poster (?src=) they first arrived on, kept 30 days. First touch wins. */
export function firstTouch(): { ref: string | null; src: string | null } {
  if (typeof window === "undefined") return { ref: null, src: null };
  try {
    const t = JSON.parse(read(TOUCH) ?? "null") as Touch | null;
    if (!t || Date.now() - t.at > THIRTY_DAYS) return { ref: null, src: null };
    return { ref: t.ref, src: t.src };
  } catch {
    return { ref: null, src: null };
  }
}

export function rememberTouch(ref: string | undefined, src: string | undefined) {
  if (typeof window === "undefined" || (!ref && !src)) return;
  const now = firstTouch();
  const next: Touch = { ref: now.ref ?? ref ?? null, src: now.src ?? src ?? null, at: Date.now() };
  if (next.ref !== now.ref || next.src !== now.src) write(TOUCH, JSON.stringify(next));
}
