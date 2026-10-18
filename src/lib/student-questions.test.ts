import { describe, it, expect } from "vitest";
import { ownsQuestionThread, messageText } from "./student-questions";
describe("ambassador question access", () => {
  it("allows an ambassador's own university conversation", () => {
    expect(ownsQuestionThread("ambassador-a", "ambassador-a", "uni-a")).toBe(true);
  });
  it("denies another ambassador's conversation", () => {
    expect(ownsQuestionThread("ambassador-a", "ambassador-b", "uni-a")).toBe(false);
  });
  it("requires a university assignment", () => {
    expect(ownsQuestionThread("ambassador-a", "ambassador-a", null)).toBe(false);
  });
  it("keeps all text parts for follow-up context", () => {
    expect(
      messageText({
        id: "1",
        role: "user",
        parts: [
          { type: "text", text: "trip question" },
          { type: "text", text: "giveaway follow-up" },
        ],
      }),
    ).toBe("trip question\ngiveaway follow-up");
  });
});
