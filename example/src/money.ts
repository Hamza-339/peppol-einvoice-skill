import { InvoiceInputError } from "./errors";

/**
 * Money is integer cents end to end (ADR-0002). These helpers are the only place
 * cents cross the boundary to the decimal strings UBL requires.
 */

/** Guard that a value is an integer number of cents, or throw with the field name. */
export function assertIntegerCents(value: number, field: string): void {
  if (typeof value !== "number" || !Number.isFinite(value)) {
    throw new InvoiceInputError(`${field} must be a number of cents, got ${String(value)}`);
  }
  if (!Number.isInteger(value)) {
    throw new InvoiceInputError(
      `${field} must be an integer number of cents (no fractional cents), got ${value}`,
    );
  }
}

/** Format integer cents as a UBL decimal amount string, e.g. 12500 -> "125.00". */
export function centsToAmount(cents: number): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const major = Math.floor(abs / 100);
  const minor = abs % 100;
  return `${sign}${major}.${minor.toString().padStart(2, "0")}`;
}

/**
 * Parse a UBL decimal amount string (e.g. "125.00", "-12.50") into integer
 * cents, using only string/integer operations — no `parseFloat`, so a string
 * like "0.1" can never introduce binary floating-point error. Returns `null`
 * (not a throw) when the string isn't a two-decimal-place amount, so callers
 * — the Local Checks — can turn that into a finding instead of crashing.
 */
export function amountToCents(value: string): number | null {
  const match = /^(-)?(\d+)\.(\d{2})$/.exec(value.trim());
  if (!match) {
    return null;
  }
  const [, negative, major, minor] = match;
  const cents = Number.parseInt(major!, 10) * 100 + Number.parseInt(minor!, 10);
  return negative !== undefined ? -cents : cents;
}
