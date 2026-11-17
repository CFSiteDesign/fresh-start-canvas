import { ConciergeChat } from "@/components/concierge/ConciergeChat";
import { LeadsView, type LeadRow, type View as LeadView } from "@/components/concierge/Leads";
import { LinkBuilder } from "@/components/concierge/LinkBuilder";
import { Tip } from "@/components/desk/kit";
import { PageHead } from "@/components/portal/amb";
import { LaunchCard } from "@/components/portal/LaunchWeek";
import { useMyUni } from "@/components/portal/useMyUni";
import { useAuth } from "@/lib/auth";

// The three ambassador pages. /portal shows them for real; /demo shows the same pages as an example ambassador.

const STARTERS = [
  ["what should I post this week?", "This week's plan from Content ideas, made for your uni."],
  [
    "write me a TikTok script for our uni trip",
    "Hooks, what to film and a caption, with your trip's real details.",
  ],
  ["how am I doing?", "Your League place, sign-ups, bookings and your free place."],
  [
    "a student says it's too expensive, what do I say?",
    "A reply to send, using the real payment plans.",
  ],
  [
    "how much is our uni trip a week?",
    "Reads your uni's trip live: price, weekly plan and spots left.",
  ],
] as const;

/** `testUniversity`: answer as an ambassador at this uni (the demo, where nobody signed in is one). */
export function ConciergeTab({ testUniversity, ask }: { testUniversity?: string | undefined; ask?: string | undefined }) {
  // The team viewing as an ambassador gets answers as an ambassador at that uni.
  const { uni } = useMyUni();
  const { role } = useAuth();
  const asUni = testUniversity ?? (role === "team" ? (uni?.name ?? undefined) : undefined);
  return (
    <div className="space-y-5">
      <PageHead
        eyebrow="The Concierge"
        title="Ask it anything."
        sub="A reply for a student, what to post, a caption or a TikTok script, how you're doing. Paste a message or add a screenshot. Prices and dates are checked live, and anything Ewan needs goes straight to him."
      />
      <LaunchCard />
      <ConciergeChat
        mode="ambassador"
        starters={STARTERS}
        intro="What can I help with?"
        testUniversity={asUni}
        prefill={ask}
      />
      <Tip text="Chats are kept so Ewan can help, then deleted." align="left">
        <p className="text-[12px] text-muted cursor-help">
          Only paste a student's phone number or email if they've said they're happy to be
          contacted.
        </p>
      </Tip>
    </div>
  );
}

export function LinkTab() {
  return (
    <div className="space-y-5">
      <PageHead
        eyebrow="Booking link"
        title="A link that books them."
        sub="Trip, date, how many people. You get a link that opens the checkout ready to go, with your code on it. Copy it or share it."
      />
      <LinkBuilder />
    </div>
  );
}

/** `example`: show these leads instead of the signed-in person's (the demo). */
export function LeadsTab({ example, view, lead }: { example?: LeadRow[] | undefined; view?: LeadView | undefined; lead?: string | undefined }) {
  // The team viewing as an ambassador (or a uni) sees only that person's (or uni's) leads.
  const { uni, advisorId, viewKind } = useMyUni();
  const { role } = useAuth();
  const filter =
    !example && role === "team"
      ? viewKind === "uni"
        ? { university: uni?.name ?? "" }
        : advisorId
          ? { advisorId }
          : undefined
      : undefined;
  return (
    <div className="space-y-5">
      <PageHead
        eyebrow="My leads"
        title="Handed to Ewan."
        sub="Students you've passed to Ewan, and the questions he's picking up for you. Check where each one's at, and nudge the quiet ones."
      />
      <LeadsView team={false} example={example} initialView={view} initialSelected={lead} {...(filter ? { filter } : {})} />
    </div>
  );
}
