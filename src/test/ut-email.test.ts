import { describe, expect, it } from "vitest";
import { isUtEmail } from "@/lib/ut-email";

describe("UT email rule", () => {
  it("accepts @ut.edu and @spartans.ut.edu", () => {
    expect(isUtEmail("camille@ut.edu")).toBe(true);
    expect(isUtEmail("Ana.P@Spartans.UT.edu")).toBe(true);
  });
  it("rejects other domains and look-alikes", () => {
    expect(isUtEmail("camille@gmail.com")).toBe(false);
    expect(isUtEmail("camille@notut.edu")).toBe(false);
    expect(isUtEmail("camille@ut.edu.com")).toBe(false);
  });
});
