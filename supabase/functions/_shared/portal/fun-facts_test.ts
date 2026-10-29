// deno test --no-lock supabase/functions/_shared/portal/
import { assert, assertEquals, assertNotEquals } from "jsr:@std/assert@1";

import { factOfTheWeek, funFactsFor, routeFacts } from "./fun-facts.ts";

const CAMBODIA = ["Phnom Penh", "Siem Reap", "Sleeper bus", "Koh Rong", "Koh Sdach"];

Deno.test("a fact for every stop on the route, in order, and a new fact of the week each week", () => {
  assertEquals(routeFacts(CAMBODIA).map((f) => f.place), CAMBODIA);
  assertEquals(routeFacts(["Uluwatu", "Nusa Lembongan", "Gili Trawangan", "Kuta Lombok"]).length, 4);
  const a = factOfTheWeek("Cambodia", CAMBODIA, 40);
  const b = factOfTheWeek("Cambodia", CAMBODIA, 41);
  assert(a && b);
  assertNotEquals(a.fact, b.fact);
  assertEquals(factOfTheWeek("Atlantis", []), null);
  assert(funFactsFor("Indonesia").country.length >= 5);
});
