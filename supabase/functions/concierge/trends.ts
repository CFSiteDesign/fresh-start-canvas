// Drafting this week's trends for the desk: the model searches the web for what's trending on TikTok and Instagram
// right now and turns each one into something a Mad Monkey ambassador can post. It's a draft: the team checks it,
// edits it and publishes it on the Facts page, and only then do ambassadors see it.

import type Anthropic from "npm:@anthropic-ai/sdk@0.71.0";

import { LIBRARY } from "../_shared/portal/library.ts";
import { MAX_TRENDS, TREND_FORMATS, cleanTrends, type Trend } from "../_shared/portal/trends.ts";
import { longDate } from "../_shared/student/dates.ts";

const SAVE = {
  name: "save_trends",
  description: "Hand back the trends you found, once you've searched. Call it once, at the end.",
  input_schema: {
    type: "object",
    properties: {
      trends: {
        type: "array",
        maxItems: MAX_TRENDS,
        items: {
          type: "object",
          properties: {
            title: { type: "string", description: "The trend's name, as creators call it" },
            format: { type: "string", enum: [...TREND_FORMATS] },
            what: { type: "string", description: "What the trend is, in one sentence" },
            how: { type: "string", description: "How a student ambassador does it for Mad Monkey, in one or two sentences" },
            sound: { type: "string", description: "The sound to search for in the app, if it's a sound trend" },
            hook: { type: "string", description: "Words for the screen or the first line of the caption" },
            clip: { type: "string", description: "The id of a library video that suits it, if one does" },
          },
          required: ["title", "format", "what", "how"],
        },
      },
    },
    required: ["trends"],
  },
} as const;

const brief = (now: Date) => `Today is ${longDate(now)}. Find 5 or 6 trends that are big on TikTok and Instagram Reels or Stories right now (this week or the last two), that a UK or US university student could jump on. Search first: trend round-ups from the last fortnight (Later, Buffer, Hootsuite, Sprout Social, Social Media Today, TikTok's own newsroom and Creative Center, Instagram's creators pages) and news about viral sounds and formats. Prefer formats and sounds over one-off memes, and nothing that will be stale in a week.

Then make each one work for a Mad Monkey student ambassador. Mad Monkey runs backpacker hostels and group trips in Southeast Asia (Vietnam, Indonesia, Cambodia, Laos, the Philippines). Ambassadors post about their uni's end-of-year trip (a crew of about 20, a £50 deposit holds a spot), the free giveaway (a free trip every term, 7 free nights every month) and ALL IN trips. Their videos come from Mad Monkey's own films, listed here as id: title (they add the sound in the app):
${LIBRARY.map((i) => `${i.id}: ${i.title}`).join("\n")}

Rules: nothing about drinking games or getting drunk, nothing unsafe, nothing that mocks a person or group, no made-up prices, dates or prizes. Keep "how" practical: what to film or which clip, the words on screen, what to put in the caption. Then call save_trends.`;

/** One draft list, or an error the desk can show. */
export async function draftTrends(anthropic: Anthropic, model: string, now = new Date()): Promise<{ trends: Trend[] } | { error: string }> {
  const convo: Anthropic.MessageParam[] = [{ role: "user", content: brief(now) }];
  for (let step = 0; step < 8; step++) {
    const resp = await anthropic.messages.create({
      model,
      max_tokens: 12000,
      tools: [{ type: "web_search_20260209", name: "web_search", max_uses: 6 }, SAVE],
      messages: convo,
      output_config: { effort: "low" },
    } as unknown as Anthropic.MessageCreateParamsNonStreaming);
    convo.push({ role: "assistant", content: resp.content });
    const save = resp.content.find((b) => b.type === "tool_use" && b.name === SAVE.name) as Anthropic.ToolUseBlock | undefined;
    if (save) {
      const trends = cleanTrends((save.input as { trends?: unknown }).trends);
      return trends.length ? { trends } : { error: "The draft came back empty. Try again." };
    }
    if ((resp.stop_reason as string) === "pause_turn") continue;
    if (resp.stop_reason === "end_turn") convo.push({ role: "user", content: "Now call save_trends with what you found." });
    else break;
  }
  return { error: "Couldn't put a draft together just now. Try again in a minute." };
}
