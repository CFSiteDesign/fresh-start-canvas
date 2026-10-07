import { Outlet, createFileRoute } from "@tanstack/react-router";

import { DemoBar } from "@/components/mm/Chrome";

// The student pages: the giveaway (/win) and, next, the uni trip (/trip).
// Mad Monkey's own look, on its own fonts, with no desk chrome and no login.
export const Route = createFileRoute("/_mm")({
  head: () => ({
    meta: [
      { title: "Mad Monkey · Win a trip" },
      { name: "description", content: "Enter the Mad Monkey giveaway at your uni. Bring your mates, get more entries." },
      { name: "theme-color", content: "#0a0a0a" },
      { property: "og:title", content: "Want to win a free trip to SE Asia?" },
      { property: "og:description", content: "Free to enter. 7 free nights every month, a free trip every term." },
      { property: "og:image", content: "https://design.madmonkeyhostels.com/img/sunset-volleyball-nacpan.jpg" },
    ],
    links: [{ rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Bungee&family=Montserrat:wght@400;500;600;700;800;900&display=swap" }],
  }),
  component: StudentLayout,
});

function StudentLayout() {
  return (
    <div className="mm">
      <DemoBar />
      <Outlet />
    </div>
  );
}
