import { describe, expect, it } from "vitest";
import {
  cleanStatus,
  displayValue,
  formatCredits,
  formatDecimal,
  formatFixedHalfUp,
  formatOptionalDecimal,
  formatPhoneNumber,
  getShortDegreeClass,
  isMissing,
  truncateInt,
} from "@/lib/format";

describe("format helpers", () => {
  it("matches Python clean_status behavior and ordering", () => {
    expect(cleanStatus("NOT AWARDED")).toBe("Fail");
    expect(cleanStatus("AWARDED")).toBe("Pass");
    expect(cleanStatus("PASSED")).toBe("Pass");
    expect(cleanStatus("FAILED")).toBe("Fail");
    expect(cleanStatus("NA")).toBe("N/A");
    expect(cleanStatus("N/A")).toBe("N/A");
    expect(cleanStatus(null)).toBe("-");
    expect(cleanStatus("ACTIVE")).toBe("Active");
  });

  it("rounds decimals half up like the Python dashboard", () => {
    expect(formatDecimal(7.973098591549294)).toBe("7.97");
    expect(formatDecimal(9)).toBe("9.00");
    expect(formatDecimal(2.675)).toBe("2.68");
    expect(formatDecimal(-2.675)).toBe("-2.68");
    expect(formatDecimal(null)).toBe("0.00");
    expect(formatFixedHalfUp(1.005, 2)).toBe("1.01");
    expect(formatOptionalDecimal(0)).toBe("-");
    expect(formatOptionalDecimal(8.3)).toBe("8.30");
    expect(formatCredits(21.5)).toBe("21.5");
    expect(formatCredits(12)).toBe("12");
    expect(formatCredits(null)).toBe("-");
  });

  it("handles missing sentinels and display values", () => {
    expect(isMissing(null)).toBe(true);
    expect(isMissing("")).toBe(true);
    expect(isMissing("NA")).toBe(true);
    expect(isMissing("O+")).toBe(false);
    expect(displayValue(null)).toBe("-");
    expect(displayValue("O+")).toBe("O+");
    expect(truncateInt(8.9)).toBe(8);
  });

  it("formats phone numbers and degree classes", () => {
    expect(formatPhoneNumber("919346450937")).toBe("+919346450937");
    expect(formatPhoneNumber("9346450937")).toBe("9346450937");
    expect(formatPhoneNumber(null)).toBe("-");
    expect(getShortDegreeClass("FIRST CLASS WITH DISTINCTION")).toBe(
      "DISTINCTION",
    );
    expect(getShortDegreeClass("FIRST CLASS")).toBe("FIRST CLASS");
    expect(getShortDegreeClass("SECOND CLASS")).toBe("SECOND CLASS");
    expect(getShortDegreeClass(null)).toBe("NA");
  });
});
