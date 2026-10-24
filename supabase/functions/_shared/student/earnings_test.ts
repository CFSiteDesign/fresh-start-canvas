// deno test supabase/functions/_shared/student/
import { assertEquals } from "jsr:@std/assert@1";

import { allinCommissionUsd, ambassadorAmount, commissionState, payableFrom, usd } from "./earnings.ts";

Deno.test("commission becomes payable once the trip can't be refunded: 30 days out", () => {
  assertEquals(payableFrom("2027-06-20").toISOString().slice(0, 10), "2027-05-21");
  const earned = { status: "earned" };
  assertEquals(commissionState(earned, "2027-06-20", new Date("2027-05-20T12:00:00Z")), "pending");
  assertEquals(commissionState(earned, "2027-06-20", new Date("2027-05-21T12:00:00Z")), "ready");
  assertEquals(commissionState({ status: "paid", paid_at: "2027-05-25T10:00:00Z" }, "2027-06-20"), "paid");
  assertEquals(commissionState({ status: "voided" }, "2027-06-20"), "refunded");
});

Deno.test("the ambassador's own amount only shows once their share is set", () => {
  assertEquals(ambassadorAmount(50, null), null);
  assertEquals(ambassadorAmount(50, 0.5), 25);
  assertEquals(ambassadorAmount(50, 0.333), 16.65);
  assertEquals(ambassadorAmount(50, 2), null);
  assertEquals([usd(25), usd(16.65)], ["$25", "$16.65"]);
});

Deno.test("ALL IN commission is per traveller: a booking for 3 is $150", () => {
  assertEquals([allinCommissionUsd(1), allinCommissionUsd(3), allinCommissionUsd(0)], [50, 150, 50]);
});
