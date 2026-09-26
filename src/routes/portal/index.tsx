import { createFileRoute } from "@tanstack/react-router";

import { ConciergeChat } from "@/components/concierge/ConciergeChat";
import { Headline, Tip } from "@/components/desk/kit";

export const Route = createFileRoute("/portal/")({
  component: PortalConcierge,
});

const STARTERS = [
  ["how much is the vietnam one?", "The Concierge checks the live price first."],
  ["is our uni trip actually happening?", "Uni trips are TBC, so it hands to Ewan."],
  ["can 3 of us do bali in december?", "Checks real departures for December."],
] as const;

function PortalConcierge() {
  return (
    <div className="space-y-5">
      <Headline title="Concierge" sub="Paste what a student asked you. You get a quick read, a reply to send as yourself, and anything Ewan needs goes straight to him." />
      <ConciergeChat mode="ambassador" starters={STARTERS} intro="Paste what a student asked you" />
      <Tip text="Chats are kept so Ewan can help and improve the Concierge, then deleted after the retention period set by Mad Monkey." align="left">
        <p className="text-[12px] text-muted cursor-help">Only paste a student's phone number or email if they've said they're happy to be contacted.</p>
      </Tip>
    </div>
  );
}
