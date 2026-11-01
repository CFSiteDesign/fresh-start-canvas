import { useState } from "react";

import { Btn, Headline, Icon, Panel, Pending, Segmented, SkeletonStats, Stat } from "@/components/desk/kit";
import { startTour } from "@/lib/tours";
import { useGiveawayUnis } from "./common";
import { Draws } from "./Draws";
import { Everyone } from "./Everyone";
import { Posters } from "./Posters";
import { ToMessage } from "./ToMessage";
import { Unis } from "./Unis";

type Tab = "message" | "everyone" | "draws" | "posters" | "unis";

const TABS: [Tab, string, string][] = [
  ["message", "To message", "New entrants who haven't had the welcome WhatsApp."],
  ["everyone", "Everyone", "The whole list, their entries and their mates."],
  ["draws", "Draws", "Run the monthly and termly draws, check winners."],
  ["posters", "Posters", "QR codes per campus spot, and which spots work."],
  ["unis", "Unis", "Each uni's link name and whether it's open."],
];

/** The desk's Giveaway page: entrants to WhatsApp, everyone, the draws, poster codes, each uni's link. */
export function GiveawayPage() {
  const [tab, setTab] = useState<Tab>("message");
  const unisQ = useGiveawayUnis();
  const unis = unisQ.data;
  const sum = (k: "entrants" | "thisWeek" | "toMessage") => unis?.reduce((s, u) => s + u[k], 0) ?? 0;

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4 flex-wrap">
        <Headline title="Giveaway" sub="Students enter at /win/<uni> with a first name, a WhatsApp number and an email, plus their Instagram if they want. Message them, run the draws, print poster codes." />
        <div className="flex items-center gap-2 flex-wrap">
          <Segmented id="giveaway" tour="gw-tabs" value={tab} onChange={setTab} options={TABS.map(([value, label, tip]) => ({ value, label, tip, ...(value === "message" ? { count: sum("toMessage") } : {}) }))} />
          <Btn size="sm" variant="ghost" data-tour="students-replay" onClick={() => startTour("students")} tip="A walk through the giveaway and the uni trip pages."><Icon name="help" className="w-3.5 h-3.5" />Tour</Btn>
        </div>
      </div>
      <Panel>
        {!unis ? (
          <Pending query={unisQ}><SkeletonStats n={4} /></Pending>
        ) : (
          <div className="grid grid-cols-2 lg:grid-cols-4 divide-x divide-line">
            <Stat label="Entered" value={sum("entrants")} tip="Everyone on the list, every uni." />
            <Stat label="This week" value={sum("thisWeek")} tone="violet" tip="Entered in the last 7 days." />
            <Stat label="To message" value={sum("toMessage")} tone={sum("toMessage") ? "gold" : "ink"} tip="Haven't had the welcome WhatsApp yet." />
            <Stat label="Unis open" value={unis.filter((u) => u.live).length} suffix={`of ${unis.length}`} tip="Giveaways taking entries." />
          </div>
        )}
      </Panel>
      {tab === "message" && <ToMessage />}
      {tab === "everyone" && <Everyone />}
      {tab === "draws" && <Draws />}
      {tab === "posters" && <Posters />}
      {tab === "unis" && <Unis />}
    </div>
  );
}
