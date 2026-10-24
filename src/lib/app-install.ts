// The ambassador portal as an app on their phone: the manifest and the tags iPhones read when someone taps
// "Add to Home Screen". Only on the ambassador pages, so a student saving the giveaway page doesn't get the portal.

export const APP_HEAD = {
  meta: [
    { name: "theme-color", content: "#f7f6f9" },
    { name: "mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-capable", content: "yes" },
    { name: "apple-mobile-web-app-title", content: "Mad Monkey" },
    { name: "apple-mobile-web-app-status-bar-style", content: "default" },
  ],
  links: [
    { rel: "manifest", href: "/manifest.webmanifest" },
    { rel: "apple-touch-icon", href: "/brand/app-icon-180.png", sizes: "180x180" },
  ],
};
