import { getExponent } from './currencies';

/**
 * Money helpers. Amounts are integers in minor units and never floats (D-010, NFR-003).
 * Floating-point numbers appear only inside formatMinor, for display.
 */

export function isMinor(value: unknown): value is number {
  return typeof value === 'number' && Number.isSafeInteger(value);
}

export function assertMinor(value: unknown): asserts value is number {
  if (!isMinor(value)) {
    throw new Error(`Amount must be a safe integer in minor units, got ${String(value)}`);
  }
}

export function addMinor(a: number, b: number): number {
  assertMinor(a);
  assertMinor(b);
  const result = a + b;
  assertMinor(result);
  return result;
}

export function subtractMinor(a: number, b: number): number {
  assertMinor(a);
  assertMinor(b);
  const result = a - b;
  assertMinor(result);
  return result;
}

export function sumMinor(values: readonly number[]): number {
  return values.reduce((total, value) => addMinor(total, value), 0);
}

/**
 * Parses text typed by the user into minor units, using integer arithmetic only.
 * Accepts digits with an optional "." decimal part and "," thousands separators.
 * Returns null for anything else: empty text, signs, letters, or more decimal
 * places than the currency allows. A result of 0 is returned as 0; callers that
 * need a positive amount must check it (amounts in documents are positive).
 */
export function parseAmountToMinor(input: string, currencyCode: string): number | null {
  const exponent = getExponent(currencyCode);
  const text = input.trim().replace(/\s/g, '');
  if (!/^(\d{1,3}(,\d{3})+|\d+)?(\.\d*)?$/.test(text) || text === '' || text === '.') {
    return null;
  }
  const [wholeRaw = '', fraction = ''] = text.replace(/,/g, '').split('.');
  if (fraction.length > exponent) {
    return null;
  }
  const whole = wholeRaw === '' ? '0' : wholeRaw;
  const digits = whole + fraction.padEnd(exponent, '0');
  const minor = Number(digits);
  return isMinor(minor) ? minor : null;
}

/** Formats minor units for display in the given currency and locale (device locale by default). */
export function formatMinor(minor: number, currencyCode: string, locale?: string): string {
  assertMinor(minor);
  const exponent = getExponent(currencyCode);
  const major = minor / 10 ** exponent;
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: currencyCode,
    minimumFractionDigits: exponent,
    maximumFractionDigits: exponent,
  }).format(major);
}
