// deno test --no-lock supabase/functions/_shared/student/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { questionAlertEmail, sendQuestionAlert } from "./notify.ts";
import type { OutgoingEmail } from "./welcome-email.ts";

Deno.test("a question for Ewan carries who, what, the context, what they were told, and the chat", () => {
  const e = questionAlertEmail({
    ambassador: "Jack Smith",
    uni: "University of Exeter",
    question: "Can my Bristol flatmate come on the Exeter trip?",
    context: "Keen, asked about the weekly price",
    told: "Checking with Ewan",
    chat: "https://all-in-concierge.lovable.app/transcripts/abc",
    answer: "https://all-in-concierge.lovable.app/leads",
  });
  assertEquals(e.subject, "Question from Jack Smith (University of Exeter): Can my Bristol flatmate come on the Exeter trip?");
  for (const s of ["What they asked: Can my Bristol flatmate", "Context: Keen", "What they were told: Checking with Ewan", "The whole chat: https://all-in-concierge.lovable.app/transcripts/abc", "Leads page", "Answer it here: https://all-in-concierge.lovable.app/leads"]) {
    assert(e.text.includes(s), s);
  }
});

Deno.test("the question goes to Ewan through the same sender as the welcome email, and a failure never throws", async () => {
  const sent: OutgoingEmail[] = [];
  const q = { ambassador: "Emma", uni: "Queen's Belfast", question: "Is food <included>?", context: null, told: null, chat: null };
  assertEquals(await sendQuestionAlert(q, async (m) => (sent.push(m), { sent: true })), { sent: true });
  assertEquals(sent[0].to, "ewan@madmonkeyhostels.com");
  assert(sent[0].html.includes("Is food &lt;included&gt;?"));
  const failed = await sendQuestionAlert(q, () => Promise.reject(new Error("Gmail down")));
  assertEquals(failed.sent, false);
});
