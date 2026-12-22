/**
 * Generic XML-navigation helpers for reading a fast-xml-parser document.
 * Nothing here is specific to Invoice or Credit Note — extracted from
 * `localChecks.ts` so both document types' Local Checks can share one
 * implementation (prefactor note on #7).
 */

/** fast-xml-parser returns a single object (not an array) when an element occurs once. */
export function asArray<T>(value: T | T[] | undefined): T[] {
  if (value === undefined) return [];
  return Array.isArray(value) ? value : [value];
}

export function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null ? (value as Record<string, unknown>) : undefined;
}

/**
 * Read an element's text content. fast-xml-parser represents a leaf with no
 * attributes as a plain string, but a leaf WITH attributes (every UBL amount,
 * which always carries `currencyID`) as `{ "@_attr": ..., "#text": "..." }`
 * — so both shapes must be handled, or every amount silently reads as missing.
 */
export function textOf(value: unknown): string | undefined {
  if (typeof value === "string") return value;
  if (value !== null && typeof value === "object" && "#text" in value) {
    const text = (value as Record<string, unknown>)["#text"];
    return typeof text === "string" ? text : undefined;
  }
  return undefined;
}
