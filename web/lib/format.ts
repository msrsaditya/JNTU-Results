const MISSING_STRINGS = new Set(["", "None", "nan", "NA", "?"]);

export function isMissing(value: unknown): boolean {
  if (value === null || value === undefined) return true;
  if (typeof value === "number") return Number.isNaN(value);
  if (typeof value === "string") return MISSING_STRINGS.has(value.trim());
  return false;
}

export function displayValue(value: unknown): string {
  return isMissing(value) ? "-" : String(value);
}

export function numericValue(value: unknown): number | null {
  if (isMissing(value)) return null;
  const num = typeof value === "number" ? value : Number(value);
  return Number.isFinite(num) ? num : null;
}

export function numericOrZero(value: unknown): number {
  return numericValue(value) ?? 0;
}

function expandExponential(input: string): string {
  if (!/[eE]/.test(input)) return input;
  const [mantissa, exponentText] = input.toLowerCase().split("e");
  const exponent = Number.parseInt(exponentText ?? "0", 10);
  const [intPart, fracPart = ""] = mantissa.split(".");
  const digits = intPart + fracPart;
  const decimalPosition = intPart.length + exponent;
  if (decimalPosition <= 0) {
    return "0." + "0".repeat(-decimalPosition) + digits;
  }
  if (decimalPosition >= digits.length) {
    return digits + "0".repeat(decimalPosition - digits.length);
  }
  return digits.slice(0, decimalPosition) + "." + digits.slice(decimalPosition);
}

function incrementDigits(digits: string): string {
  const chars = digits.split("");
  let carry = 1;
  for (let i = chars.length - 1; i >= 0 && carry; i -= 1) {
    const next = Number(chars[i]) + carry;
    chars[i] = String(next % 10);
    carry = Math.floor(next / 10);
  }
  if (carry) chars.unshift("1");
  return chars.join("");
}

function roundHalfUpAbsolute(absValue: number, digits: number): string {
  const raw = expandExponential(absValue.toString());
  const [intPart, fracPart = ""] = raw.split(".");
  if (digits === 0) {
    const nextDigit = Number(fracPart[0] ?? "0");
    const base = nextDigit >= 5 ? incrementDigits(intPart) : intPart;
    return base.replace(/^0+(?=\d)/, "") || "0";
  }
  if (fracPart.length <= digits) {
    return `${intPart}.${fracPart.padEnd(digits, "0")}`;
  }
  const kept = fracPart.slice(0, digits);
  const nextDigit = Number(fracPart[digits]);
  if (nextDigit >= 5) {
    const combined = incrementDigits(intPart + kept);
    const splitAt = combined.length - digits;
    return `${combined.slice(0, splitAt)}.${combined.slice(splitAt)}`;
  }
  return `${intPart}.${kept}`;
}

export function formatFixedHalfUp(value: number, digits = 2): string {
  if (!Number.isFinite(value)) return (0).toFixed(digits);
  const rounded = roundHalfUpAbsolute(Math.abs(value), digits);
  const isZero = /^0(?:\.0+)?$/.test(rounded);
  return value < 0 && !isZero ? `-${rounded}` : rounded;
}

export function formatDecimal(value: unknown, fallback = "0.00"): string {
  const num = numericValue(value);
  if (num === null) return fallback;
  return formatFixedHalfUp(num, 2);
}

export function formatOptionalDecimal(value: unknown): string {
  const num = numericValue(value);
  if (num === null || num === 0) return "-";
  return formatDecimal(num);
}

export function formatCredits(value: unknown): string {
  const num = numericValue(value);
  if (num === null) return "-";
  if (Number.isInteger(num)) return String(num);
  return formatFixedHalfUp(num, 2).replace(/0+$/, "").replace(/\.$/, "");
}

export function truncateInt(value: unknown): number {
  const num = numericValue(value);
  return num === null ? 0 : Math.trunc(num);
}

export function formatPlainNumber(value: number): string {
  return String(value);
}

function titleCase(value: string): string {
  return value
    .toLowerCase()
    .replace(
      /(^|[\s/()-])([a-z])/g,
      (_, prefix: string, char: string) => prefix + char.toUpperCase(),
    );
}

export function cleanStatus(status: unknown): string {
  if (status === null || status === undefined) return "-";
  if (typeof status === "number" && Number.isNaN(status)) return "-";
  const raw = String(status);
  if (raw.trim() === "") return "-";
  const normalized = raw.trim().toUpperCase();
  if (
    normalized === "NA" ||
    normalized === "N/A" ||
    normalized === "NOT APPLICABLE"
  ) {
    return "N/A";
  }
  if (
    normalized.includes("NOT AWARDED") ||
    normalized.includes("FAIL") ||
    normalized.startsWith("NOT ")
  ) {
    return "Fail";
  }
  if (
    normalized.includes("PASS") ||
    normalized.includes("COMPLETED") ||
    normalized.includes("PROMOTED") ||
    normalized.includes("AWARDED")
  ) {
    return "Pass";
  }
  return titleCase(raw);
}

export function getShortDegreeClass(longClass: unknown): string {
  if (isMissing(longClass)) return "NA";
  const upper = String(longClass).toUpperCase();
  if (upper.includes("DISTINCTION")) return "DISTINCTION";
  if (upper.includes("FIRST")) return "FIRST CLASS";
  if (upper.includes("SECOND")) return "SECOND CLASS";
  if (upper.includes("PASS")) return "PASS CLASS";
  return titleCase(upper);
}

export function formatPhoneNumber(value: unknown): string {
  if (isMissing(value)) return "-";
  let text = String(value).trim();
  if (text.replaceAll(".", "").match(/^\d+$/)) {
    if (text.includes(".")) text = text.split(".")[0];
    if (text.length === 12 && text.startsWith("91")) return `+${text}`;
  }
  return text;
}

export function roundTo2(value: number): number {
  return Number(formatFixedHalfUp(value, 2));
}
