// deno test --no-lock supabase/functions/_shared/student/contact_test.ts
import { assertEquals } from "jsr:@std/assert@1";

import { emailSlip, parseEmail } from "./contact.ts";

Deno.test("an email slip no real address has gets caught, with what they meant", () => {
  assertEquals(emailSlip("hsjrob31@liverpool.ac.ul"), "hsjrob31@liverpool.ac.uk");
  assertEquals(emailSlip("Amy@Exeter.ac.ik"), "Amy@exeter.ac.uk");
  assertEquals(emailSlip("amy@gmial.com"), "amy@gmail.com");
  assertEquals(emailSlip("amy@gmail.con"), "amy@gmail.com");
  assertEquals(emailSlip("amy@hotmail.co.ul"), "amy@hotmail.co.uk");
  assertEquals(emailSlip("amy@icloud.co"), "amy@icloud.com");
  assertEquals(emailSlip("hsslste1@ljmu.ac"), "hsslste1@ljmu.ac.uk");
  // Real addresses stay as they are.
  for (const ok of ["amy@liverpool.ac.uk", "amy@gmail.com", "amy@hotmail.co.uk", "amy@outlook.com", "amy@company.co", "amy@uni.edu"]) assertEquals(emailSlip(ok), null, ok);
});

Deno.test("the sign-up refuses a slip and says what they meant", () => {
  assertEquals(parseEmail("hsjrob31@liverpool.ac.ul"), { error: "Check your email: did you mean hsjrob31@liverpool.ac.uk?" });
  assertEquals(parseEmail("hsjrob31@liverpool.ac.uk"), { email: "hsjrob31@liverpool.ac.uk", emailNormalised: "hsjrob31@liverpool.ac.uk" });
});
