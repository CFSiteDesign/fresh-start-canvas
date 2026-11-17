// The ambassador portal as an app on their phone: the manifest and the tags iPhones read when someone taps
// "Add to Home Screen". Only on the ambassador pages, so a student saving the giveaway page doesn't get the portal.

export const APP_HEAD = {
  meta: [
    { name: "theme-color", content: "#0E2B26" },
    { name: "mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-title", content: "Mad Monkey" },
    { name: "apple-mobile-web-app-status-bar-style", content: "black" },
  ],
  links: [
    { rel: "manifest", href: "/manifest.webmanifest" },
    { rel: "apple-touch-icon", href: "/brand/app-icon-180.png", sizes: "180x180" },
  ],
};

/** Archivo, the ALL IN site's typeface: wide and heavy for headings (styles.css, .amb). Only on the ambassador pages. */
export const PORTAL_FONTS = [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  { rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" as const },
  { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Archivo:wdth,wght@62..125,300..900&display=swap" },
];
