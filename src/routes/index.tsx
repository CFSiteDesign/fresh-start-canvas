import { createFileRoute } from "@tanstack/react-router";

// No head() here: the home route inherits title/description/og/twitter from
// __root.tsx, and ships no og:image so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  component: Index,
});

const areas = [
  { name: "Prospects", blurb: "Students the engine found, with a fit call and the reason." },
  { name: "Queue", blurb: "First messages waiting for a tap. Approve, edit or drop." },
  { name: "Inbox", blurb: "Every reply, triaged, with a drafted answer ready." },
  { name: "Universities", blurb: "Which unis are covered and which still need advisors." },
];

function Index() {
  return (
    <main className="min-h-screen bg-background px-4 py-16 text-foreground">
      <div className="mx-auto max-w-3xl">
        <p className="text-sm font-medium text-muted-foreground">Mad Monkey Hostels</p>
        <h1 className="mt-2 text-4xl font-semibold tracking-tight">UNI Advisors</h1>
        <p className="mt-3 max-w-xl text-base text-muted-foreground">
          The outreach desk for the university advisor programme. Finds the right students, writes
          the first message, holds the conversation and hands warm ones into onboarding.
        </p>
        <ul className="mt-10 grid gap-4 sm:grid-cols-2">
          {areas.map((a) => (
            <li key={a.name} className="rounded-xl border border-border bg-card p-5">
              <h2 className="font-medium">{a.name}</h2>
              <p className="mt-1 text-sm text-muted-foreground">{a.blurb}</p>
            </li>
          ))}
        </ul>
        <p className="mt-10 text-xs text-muted-foreground">Desk pages arrive once the database is connected. See PLAN.md.</p>
      </div>
    </main>
  );
}
