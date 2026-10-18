import type { UIMessage } from "ai";
import { z } from "zod";

export const questionInput = z.object({
  threadId: z.string().uuid(),
  text: z.string().trim().min(1).max(12000),
});
export function ownsQuestionThread(owner: string, caller: string, university: string | null) {
  return owner === caller && university !== null;
}
export function messageText(message: UIMessage): string {
  return message.parts.flatMap((part) => (part.type === "text" ? [part.text] : [])).join("\n");
}
export const storedMessage = z.object({
  id: z.string(),
  role: z.enum(["user", "assistant"]),
  parts: z.array(z.object({ type: z.literal("text"), text: z.string() })),
});
export function questionHead(title: string) {
  const description =
    "Draft helpful student trip and giveaway replies with Mad Monkey university details and saved ambassador conversations.";
  return {
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  };
}
