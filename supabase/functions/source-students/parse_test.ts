// deno test --no-lock supabase/functions/source-students/
import { assertEquals } from "jsr:@std/assert@1";

import { saveEach } from "./parse.ts";

const clash = { code: "23505", message: 'duplicate key value violates unique constraint "prospects_tiktok_username_key"' };

Deno.test("a student another search has just saved is skipped, and the rest are still saved", async () => {
  const r = await saveEach(["amy", "ben", "cal"], (h) => Promise.resolve({ error: h === "ben" ? clash : null }));
  assertEquals(r, { saved: ["amy", "cal"], clashed: 1, errors: [] });
});

Deno.test("any other error is reported, not counted as already in the list", async () => {
  const r = await saveEach(["amy", "ben"], (h) => Promise.resolve({ error: h === "amy" ? { code: "42501", message: "permission denied" } : null }));
  assertEquals(r, { saved: ["ben"], clashed: 0, errors: ["permission denied"] });
});

Deno.test("nothing to save", async () => {
  assertEquals(await saveEach([], () => Promise.resolve({ error: null })), { saved: [], clashed: 0, errors: [] });
});
