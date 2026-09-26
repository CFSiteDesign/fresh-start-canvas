import { assertEquals } from "jsr:@std/assert@1";
import { candidates, cleanCode, uniPart } from "./codes.ts";

Deno.test("uni part", () => {
  assertEquals(uniPart("University of Exeter"), "EXETER");
  assertEquals(uniPart("King's College London"), "KINGS");
  assertEquals(uniPart("University College London", "UCL"), "UCL");
  assertEquals(uniPart(null), "MM");
});

Deno.test("codes from name and uni", () => {
  const c = candidates("Maya Patel", "University of Exeter");
  assertEquals(c[0], "MAYAEXETER");
  assertEquals(c[1], "MAYAEXETER2");
  assertEquals(candidates("Zoë O'Neil", "Durham University")[0], "ZOEDURHAM");
});

Deno.test("clean code", () => {
  assertEquals(cleanCode(" maya exe! "), "MAYAEXE");
});
