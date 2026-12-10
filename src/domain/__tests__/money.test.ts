import { CURRENCIES, findCurrency, getExponent } from '../currencies';
import {
  addMinor,
  assertMinor,
  formatMinor,
  isMinor,
  parseAmountToMinor,
  subtractMinor,
  sumMinor,
} from '../money';

describe('currencies', () => {
  it('returns exponents for 0, 2 and 3 decimal currencies', () => {
    expect(getExponent('JPY')).toBe(0);
    expect(getExponent('LKR')).toBe(2);
    expect(getExponent('KWD')).toBe(3);
  });

  it('throws for an unsupported currency', () => {
    expect(() => getExponent('XXX')).toThrow('Unsupported currency');
    expect(findCurrency('XXX')).toBeUndefined();
  });

  it('has unique codes', () => {
    const codes = CURRENCIES.map((c) => c.code);
    expect(new Set(codes).size).toBe(codes.length);
  });
});

describe('isMinor / assertMinor', () => {
  it('accepts safe integers, including zero and negatives', () => {
    expect(isMinor(0)).toBe(true);
    expect(isMinor(12345)).toBe(true);
    expect(isMinor(-5)).toBe(true);
  });

  it('rejects floats, NaN, Infinity, unsafe integers and non-numbers', () => {
    expect(isMinor(1.5)).toBe(false);
    expect(isMinor(NaN)).toBe(false);
    expect(isMinor(Infinity)).toBe(false);
    expect(isMinor(Number.MAX_SAFE_INTEGER + 1)).toBe(false);
    expect(isMinor('10')).toBe(false);
    expect(isMinor(null)).toBe(false);
    expect(() => assertMinor(0.1 + 0.2)).toThrow('safe integer');
  });
});

describe('addMinor / subtractMinor / sumMinor', () => {
  it('adds and subtracts exactly', () => {
    expect(addMinor(10, 20)).toBe(30);
    expect(subtractMinor(30, 45)).toBe(-15);
  });

  it('sums a list and returns 0 for an empty list', () => {
    expect(sumMinor([10, 20, 30])).toBe(60);
    expect(sumMinor([])).toBe(0);
  });

  it('rejects a non-integer operand', () => {
    expect(() => addMinor(1.5, 2)).toThrow();
    expect(() => subtractMinor(2, 0.5)).toThrow();
  });

  it('rejects overflow past the safe integer range', () => {
    expect(() => addMinor(Number.MAX_SAFE_INTEGER, 1)).toThrow();
  });
});

describe('parseAmountToMinor', () => {
  it('parses 2-decimal currencies', () => {
    expect(parseAmountToMinor('12.34', 'LKR')).toBe(1234);
    expect(parseAmountToMinor('12', 'LKR')).toBe(1200);
    expect(parseAmountToMinor('12.5', 'LKR')).toBe(1250);
    expect(parseAmountToMinor('0.05', 'LKR')).toBe(5);
    expect(parseAmountToMinor('.5', 'LKR')).toBe(50);
    expect(parseAmountToMinor('12.', 'LKR')).toBe(1200);
  });

  it('parses 0-decimal and 3-decimal currencies', () => {
    expect(parseAmountToMinor('500', 'JPY')).toBe(500);
    expect(parseAmountToMinor('1.234', 'KWD')).toBe(1234);
    expect(parseAmountToMinor('1.2', 'KWD')).toBe(1200);
  });

  it('accepts thousands separators and surrounding spaces', () => {
    expect(parseAmountToMinor('1,234.50', 'USD')).toBe(123450);
    expect(parseAmountToMinor('1,234,567', 'USD')).toBe(123456700);
    expect(parseAmountToMinor('  25.00  ', 'USD')).toBe(2500);
  });

  it('is exact where floating point is not', () => {
    expect(parseAmountToMinor('0.1', 'USD')).toBe(10);
    expect(parseAmountToMinor('19.99', 'USD')).toBe(1999);
    expect(parseAmountToMinor('1.15', 'USD')).toBe(115);
  });

  it('returns 0 for zero amounts so callers can reject them', () => {
    expect(parseAmountToMinor('0', 'USD')).toBe(0);
    expect(parseAmountToMinor('0.00', 'USD')).toBe(0);
  });

  it('returns null for too many decimal places', () => {
    expect(parseAmountToMinor('1.234', 'USD')).toBeNull();
    expect(parseAmountToMinor('1.5', 'JPY')).toBeNull();
  });

  it('returns null for invalid text', () => {
    for (const bad of ['', '   ', '.', 'abc', '1a', '-5', '+5', '1.2.3', '1,23', ',100', '1e3']) {
      expect(parseAmountToMinor(bad, 'USD')).toBeNull();
    }
  });

  it('returns null when the amount exceeds the safe integer range', () => {
    expect(parseAmountToMinor('99999999999999999999', 'USD')).toBeNull();
  });

  it('throws for an unsupported currency', () => {
    expect(() => parseAmountToMinor('1', 'XXX')).toThrow('Unsupported currency');
  });
});

describe('formatMinor', () => {
  it('formats 2-decimal currencies', () => {
    expect(formatMinor(123450, 'USD', 'en-US')).toBe('$1,234.50');
    expect(formatMinor(5, 'USD', 'en-US')).toBe('$0.05');
    expect(formatMinor(0, 'USD', 'en-US')).toBe('$0.00');
  });

  it('formats 0-decimal and 3-decimal currencies', () => {
    expect(formatMinor(500, 'JPY', 'en-US')).toBe('¥500');
    expect(formatMinor(1234, 'KWD', 'en-US')).toContain('1.234');
  });

  it('formats negative amounts', () => {
    expect(formatMinor(-1999, 'USD', 'en-US')).toBe('-$19.99');
  });

  it('rejects a non-integer amount', () => {
    expect(() => formatMinor(1.5, 'USD', 'en-US')).toThrow();
  });
});
