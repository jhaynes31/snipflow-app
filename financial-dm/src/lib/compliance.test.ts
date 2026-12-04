import { describe, expect, test } from "bun:test";
import { scanCompliance } from "./compliance";

describe("compliance scan", () => {
  test("finds the starting list, case-insensitively, as whole phrases", () => {
    expect(scanCompliance("This plan is GUARANTEED to work and risk free.")).toEqual(["guaranteed", "risk-free"]);
    expect(scanCompliance("You will qualify, no exam needed, best rate in town, free money!")).toEqual(["best rate", "free money", "you will qualify", "no exam needed"]);
  });
  test("flags anything that sounds like a stock tip", () => {
    expect(scanCompliance("You should invest in this one. Buy this stock today.")).toEqual(["buy this stock", "you should invest in"]);
  });
  test("ignores clean copy and partial words", () => {
    expect(scanCompliance("A guarantee is a promise. Rates vary. Talk to John.")).toEqual([]);
    expect(scanCompliance("")).toEqual([]);
  });
});
