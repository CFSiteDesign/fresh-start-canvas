import { createFileRoute } from "@tanstack/react-router";
import { useState } from "react";

import { ConciergeChat } from "@/components/concierge/ConciergeChat";
import { LinkBuilder } from "@/components/concierge/LinkBuilder";
import { Headline, Segmented } from "@/components/desk/kit";

export const Route = createFileRoute("/_desk/concierge")({
  component: ConciergePage,
});

const DIRECT_STARTERS = [
  ["hey! saw your bali trip on tiktok, im travelling solo and kinda nervous lol. how much and when?", "A first-timer from TikTok."],
  ["how much is the vietnam one? only got about a week off and money's tight", "Tight budget, one week."],
  ["what's the next cambodia departure in november and is there space for 3 of us?", "Checks live departures."],
] as const;

const AMBASSADOR_STARTERS = [
  ["yo is the exeter trip actually happening?? how much is it", "A student's question, answered from the live uni trip."],
  ["me and 8 from rugby wanna do vietnam this summer, what's the move", "Group of 9, Squad Leader chance."],
  ["what should I post this week?", "This week's plan from Content ideas, made for the uni."],
  ["write me a TikTok script for our uni trip", "Content with the trip's real details, in Copy blocks."],
  ["how am I doing?", "The ambassador's numbers. Testing as Exeter shows Exeter's."],
] as const;

type View = "direct" | "ambassador" | "link";

function ConciergePage() {
  const [view, setView] = useState<View>("direct");
  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline
          title="Concierge"
          sub="Paste a traveller's message and get a read plus a draft reply. Prices and departures come live from the Mad Monkey site; it never states anything it can't point to."
        />
        <Segmented
          id="concierge-mode"
          value={view}
          onChange={setView}
          options={[
            { value: "direct", label: "Direct", tip: "You replying to a traveller: MATCH plus DRAFT REPLY." },
            { value: "ambassador", label: "Test as ambassador", tip: "See exactly what an ambassador gets." },
            { value: "link", label: "Booking link", tip: "Trip, date, people: a checked checkout link." },
          ]}
        />
      </div>
      {view === "direct" && <ConciergeChat key="direct" mode="direct" starters={DIRECT_STARTERS} intro="Paste a traveller's DM or email" />}
      {view === "ambassador" && <ConciergeChat key="ambassador" mode="ambassador" starters={AMBASSADOR_STARTERS} intro="Paste what a student asked, as an ambassador would" testUniversity="University of Exeter" />}
      {view === "link" && <LinkBuilder />}
    </div>
  );
}
