import { createFileRoute } from "@tanstack/react-router";

import { LinkBuilder } from "@/components/concierge/LinkBuilder";
import { Headline } from "@/components/desk/kit";

export const Route = createFileRoute("/portal/link")({
  component: PortalLink,
});

function PortalLink() {
  return (
    <div className="space-y-5">
      <Headline title="Booking link" sub="Trip, date, how many people. You get a link that opens the checkout ready to go, with your code on it. Copy it or AirDrop it." />
      <LinkBuilder />
    </div>
  );
}
