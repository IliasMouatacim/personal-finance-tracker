import { describe, expect, it } from "vitest";
import { addMonths, monthRange, monthsEndingAt, todayLocal } from "./dates";
import { centsToDecimal, formatMoney, parseAmount } from "./money";

describe("parseAmount", () => {
  it.each([
    ["12", 1200],
    ["12.5", 1250],
    ["19.99", 1999],
    [".05", 5],
    ["$1,234.50", 123450],
    [" 1000000 ", 100000000],
    ["0", 0],
  ])("reads %j as %i cents", (input, cents) => {
    expect(parseAmount(input)).toBe(cents);
  });

  it.each([
    "",
    ".",
    "$",
    "abc",
    "-5",
    "1.999",
    "1,23",
    "12,34.5",
    "1e5",
    "9".repeat(20),
  ])("refuses %j", (input) => {
    expect(parseAmount(input)).toBeNull();
  });
});

describe("formatting", () => {
  it("is exact in both directions", () => {
    for (const cents of [0, 5, 10, 99, 100, 123456789]) {
      expect(parseAmount(centsToDecimal(cents))).toBe(cents);
    }
    expect(centsToDecimal(-1205)).toBe("-12.05");
    expect(formatMoney(-123450)).toBe("-$1,234.50");
  });
});

describe("months", () => {
  it("crosses years", () => {
    expect(addMonths("2026-01", -1)).toBe("2025-12");
    expect(addMonths("2025-12", 1)).toBe("2026-01");
    expect(addMonths("2026-03", -14)).toBe("2025-01");
    expect(monthsEndingAt("2026-02", 3)).toEqual([
      "2025-12",
      "2026-01",
      "2026-02",
    ]);
    expect(monthRange("2025-12").end.toISOString()).toBe(
      "2026-01-01T00:00:00.000Z",
    );
  });

  it("uses the local calendar day, not the UTC one", () => {
    expect(todayLocal(new Date(2026, 0, 31, 23, 59))).toBe("2026-01-31");
    expect(todayLocal(new Date(2026, 0, 1, 0, 1))).toBe("2026-01-01");
  });
});
