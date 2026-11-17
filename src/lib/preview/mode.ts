// Design preview (dev only): the portal with made-up data and no sign-in, so its pages can be looked at and
// screenshotted on this Mac without a login or the live database. Turn it on with ?mm-preview=ambassador (or
// =team for /demo) on localhost; ?mm-preview=off turns it off. A production build never includes it:
// every use is behind import.meta.env.DEV.

export type PreviewMode = false | "team" | "ambassador";

function read(): PreviewMode {
  if (!import.meta.env.DEV || typeof window === "undefined") return false;
  // Only on a local dev server: never on a hosted preview, even one running in dev mode.
  if (!["localhost", "127.0.0.1", "[::1]"].includes(window.location.hostname)) return false;
  // Never in a browser where someone's really signed in: the parts of the app that talk to Supabase directly
  // (realtime, signing out, some desk pages) would act with that real login. Use a fresh profile or a private window.
  try {
    if (Object.keys(window.localStorage).some((k) => /^sb-.*-auth-token$/.test(k))) {
      console.warn(
        "Design preview is off: this browser is signed in for real. Use a private window.",
      );
      return false;
    }
  } catch {
    return false;
  }
  try {
    const asked = new URLSearchParams(window.location.search).get("mm-preview");
    if (asked === "off") window.localStorage.removeItem("mm-preview");
    else if (asked === "team" || asked === "ambassador")
      window.localStorage.setItem("mm-preview", asked);
    const v = window.localStorage.getItem("mm-preview");
    return v === "team" || v === "ambassador" ? v : false;
  } catch {
    return false;
  }
}

export const PREVIEW: PreviewMode = read();
