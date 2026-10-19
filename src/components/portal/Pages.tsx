import { ConciergeChat } from "@/components/concierge/ConciergeChat";
import { LeadsView, type LeadRow } from "@/components/concierge/Leads";
import { LinkBuilder } from "@/components/concierge/LinkBuilder";
import { Headline, Tip } from "@/components/desk/kit";

// The three ambassador pages. /portal shows them for real; /demo shows the same pages as an example ambassador.

const STARTERS = [
  ["how much is the vietnam one?", "The Concierge checks the live price first."],
  ["how much is our uni trip a week?", "Reads your uni's trip live: price, weekly plan and spots left."],
  ["can 3 of us do bali in december?", "Checks real departures for December."],
] as const;

/** `testUniversity`: answer as an ambassador at this uni (the demo, where nobody signed in is one). */
export function ConciergeTab({ testUniversity }: { testUniversity?: string | undefined }) {
  return (
    <div className="space-y-5">
      <Headline title="Concierge" sub="Paste what a student asked you. You get a quick read, a reply to send as yourself, and anything Ewan needs goes straight to him." />
      <ConciergeChat mode="ambassador" starters={STARTERS} intro="Paste what a student asked you" testUniversity={testUniversity} />
      <Tip text="Chats are kept so Ewan can help, then deleted." align="left">
        <p className="text-[12px] text-muted cursor-help">Only paste a student's phone number or email if they've said they're happy to be contacted.</p>
      </Tip>
    </div>
  );
}

export function LinkTab() {
  return (
    <div className="space-y-5">
      <Headline title="Booking link" sub="Trip, date, how many people. You get a link that opens the checkout ready to go. Copy it or share it." />
      <LinkBuilder />
    </div>
  );
}

/** `example`: show these leads instead of the signed-in person's (the demo). */
export function LeadsTab({ example }: { example?: LeadRow[] | undefined }) {
  return (
    <div className="space-y-5">
      <Headline title="My leads" sub="Students you've handed to Ewan, and the questions he's picking up for you." />
      <LeadsView team={false} example={example} />
    </div>
  );
}
