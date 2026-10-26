// deno test --no-lock supabase/functions/_shared/student/
import { assert, assertEquals } from "jsr:@std/assert@1";

import { questionAlertEmail } from "./notify.ts";

Deno.test("a question for Ewan carries who, what, the context, what they were told, and the chat", () => {
  const e = questionAlertEmail({
    ambassador: "Jack Smith",
    uni: "University of Exeter",
    question: "Can my Bristol flatmate come on the Exeter trip?",
    context: "Keen, asked about the weekly price",
    told: "Checking with Ewan",
    chat: "https://all-in-concierge.lovable.app/transcripts/abc",
  });
  assertEquals(e.subject, "Question from Jack Smith (University of Exeter): Can my Bristol flatmate come on the Exeter trip?");
  for (const s of ["What they asked: Can my Bristol flatmate", "Context: Keen", "What they were told: Checking with Ewan", "The whole chat: https://all-in-concierge.lovable.app/transcripts/abc", "Leads page"]) {
    assert(e.text.includes(s), s);
  }
});
