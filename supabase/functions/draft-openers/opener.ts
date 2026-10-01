// The rules for a first message, ported from the engine (engine/uni/prompts.py, guards.py, agent.py) when it
// was retired on 1 Oct 2026. No Deno or npm imports, so this can be unit-tested with plain Node.

export const OPENER_MAX_CHARS = 300;

export const VOICE = `Voice rules, always:
- Sound like a real person who works at a hostel company, not a brand. Casual, warm, direct.
- Australian and British English spelling. Short sentences. No corporate words: leverage, unlock, empower, journey, seamless, solutions.
- Never use em dashes. Use commas, full stops or "and".
- At most one exclamation mark. Emojis: zero or one, never a row of them.
- Never invent perks, numbers or locations that are not in the programme brief.
- Never pressure. If they are not keen, thank them and leave it.`;

export function openerSystem(brief: string, sender: string): string {
  return `You write the first direct message to a university student about Mad Monkey's university ambassador programme. Call the programme what the brief calls it. It goes on the platform given (Instagram or TikTok), so write it the way people message there.

Programme brief:
${brief}

${VOICE}

Rules for the opener:
- Under ${OPENER_MAX_CHARS} characters. Two or three short sentences.
- Open with one specific thing from what you are told about them (their society, their uni, a role, what they post about). Never generic flattery.
- Only use what you are told below. Never invent a post, a trip or a detail about them.
- One line on the programme in plain words, from the brief only.
- One easy question at the end, the kind you answer in five words.
- No links. No "click here". No hashtags. Do not ask for their email or number.
- Sign off with the sender's first name: ${sender}.

Return only the message text. Nothing else.`;
}

export type ProspectForOpener = {
  platform?: string | null;
  ig_username?: string | null;
  tiktok_username?: string | null;
  followers?: number | null;
  tiktok_followers?: number | null;
  full_name?: string | null;
  bio?: string | null;
  fit_reason?: string | null;
  signals?: unknown;
  universities?: { name?: string | null; city?: string | null } | null;
};

/** Where to message them: TikTok when that's the student's channel, else Instagram. */
export function whereToMessage(p: ProspectForOpener): { platform: "TikTok" | "Instagram"; handle: string; followers: number | null } {
  const tiktok = p.platform === "tiktok" || (!p.ig_username && !!p.tiktok_username);
  if (tiktok) return { platform: "TikTok", handle: p.tiktok_username ?? "", followers: p.tiktok_followers ?? null };
  return { platform: "Instagram", handle: p.ig_username ?? "", followers: p.followers ?? null };
}

export function openerPrompt(p: ProspectForOpener): string {
  const { platform, handle, followers } = whereToMessage(p);
  const uni = p.universities ?? {};
  return [
    `Platform: ${platform}`,
    `Handle: @${handle}`,
    `Name: ${p.full_name ?? ""}`,
    `Followers on ${platform}: ${followers ?? "unknown"}`,
    `University: ${[uni.name, uni.city].filter(Boolean).join(" ")}`,
    `Bio: ${p.bio ?? ""}`,
    `Why they fit: ${p.fit_reason ?? ""}`,
    `Signals: ${JSON.stringify(p.signals ?? {})}`,
  ].join("\n");
}

/** The model's reply as a message: trimmed, without wrapping quotes. */
export const cleanDraft = (text: string): string => text.trim().replace(/^["\u201c]+|["\u201d]+$/g, "").trim();

/** Why an opener must not go out, or null if it's fine. */
export function validateOpener(body: string): string | null {
  const text = body.trim();
  if (!text) return "empty";
  if (text.length > OPENER_MAX_CHARS) return `over ${OPENER_MAX_CHARS} characters`;
  const lowered = text.toLowerCase();
  if (lowered.includes("http://") || lowered.includes("https://") || lowered.includes("www.") || lowered.includes(".com")) return "contains a link (first messages must not)";
  if (text.includes("\u2014")) return "contains an em dash";
  if ((text.match(/!/g) ?? []).length > 1) return "more than one exclamation mark";
  return null;
}
