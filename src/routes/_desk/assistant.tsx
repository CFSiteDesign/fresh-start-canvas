import { createFileRoute } from "@tanstack/react-router";

import { ASSISTANT, AssistantChat } from "@/components/assistant/AssistantChat";
import { Headline, Panel } from "@/components/desk/kit";

export const Route = createFileRoute("/_desk/assistant")({
  component: AssistantPage,
});

function AssistantPage() {
  const name = ASSISTANT;
  return (
    <div className="space-y-6">
      <Headline title={name} sub="Ask anything about the students, the queue, the replies or the engine. Tell it what to do and it proposes a plan you confirm." />
      <Panel className="overflow-hidden">
        <AssistantChat />
      </Panel>
    </div>
  );
}
