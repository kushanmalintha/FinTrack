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

/**
 * Like parseAmountToMinor but accepts one leading minus, for balances that can be negative
 * (for example a card in debt). "-0" is returned as 0.
 */
export function parseSignedAmountToMinor(input: string, currencyCode: string): number | null {
  const text = input.trim();
  if (!text.startsWith('-')) {
    return parseAmountToMinor(text, currencyCode);
  }
  const magnitude = parseAmountToMinor(text.slice(1), currencyCode);
  if (magnitude === null) return null;
  return magnitude === 0 ? 0 : -magnitude;
}

/**
 * Minor units as plain editable text, for example 125050 becomes "1250.50" (LKR). Integer
 * arithmetic only, so it round-trips exactly with parseSignedAmountToMinor.
 */
export function minorToInputText(minor: number, currencyCode: string): string {
  assertMinor(minor);
  const exponent = getExponent(currencyCode);
  const sign = minor < 0 ? '-' : '';
  const digits = String(Math.abs(minor));
  if (exponent === 0) return sign + digits;
  const padded = digits.padStart(exponent + 1, '0');
  return `${sign}${padded.slice(0, -exponent)}.${padded.slice(-exponent)}`;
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
