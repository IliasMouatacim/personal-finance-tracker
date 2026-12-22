/**
 * Money is always an integer number of cents. Floating-point dollars never
 * leave this module, so sums are exact.
 */

/** $100,000,000.00: far above real use, and far below the safe-integer limit once summed. */
export const MAX_AMOUNT_CENTS = 10_000_000_000;

/**
 * Parses what a person types ("1,234.5", "$12") into cents.
 * Returns null for anything that is not an unambiguous dollar amount.
 */
export function parseAmount(input: string): number | null {
  const cleaned = input.trim().replace(/^\$\s*/, "");
  const match = /^(\d+|\d{1,3}(?:,\d{3})+)?(?:\.(\d{1,2}))?$/.exec(cleaned);
  if (!match || (match[1] === undefined && match[2] === undefined)) return null;

  const dollars = Number((match[1] ?? "0").replace(/,/g, ""));
  const cents = Number((match[2] ?? "").padEnd(2, "0"));
  const total = dollars * 100 + cents;
  return Number.isSafeInteger(total) ? total : null;
}

/** Plain decimal string ("1234.50"), for form fields and CSV. */
export function centsToDecimal(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  return `${sign}${Math.floor(abs / 100)}.${String(abs % 100).padStart(2, "0")}`;
}

const exact = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
});
const whole = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  maximumFractionDigits: 0,
});

export function formatMoney(cents: number): string {
  return exact.format(cents / 100);
}

/** Axis labels and other places where cents are noise. */
export function formatMoneyWhole(cents: number): string {
  return whole.format(cents / 100);
}
