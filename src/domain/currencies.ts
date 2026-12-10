/**
 * Supported currencies with their ISO 4217 minor-unit exponent (D-006, D-010).
 * exponent 2 means 100 minor units per major unit (for example cents).
 */
export type Currency = {
  code: string;
  name: string;
  exponent: 0 | 2 | 3;
};

export const CURRENCIES: readonly Currency[] = [
  { code: 'LKR', name: 'Sri Lankan Rupee', exponent: 2 },
  { code: 'USD', name: 'US Dollar', exponent: 2 },
  { code: 'EUR', name: 'Euro', exponent: 2 },
  { code: 'GBP', name: 'British Pound', exponent: 2 },
  { code: 'INR', name: 'Indian Rupee', exponent: 2 },
  { code: 'AUD', name: 'Australian Dollar', exponent: 2 },
  { code: 'CAD', name: 'Canadian Dollar', exponent: 2 },
  { code: 'SGD', name: 'Singapore Dollar', exponent: 2 },
  { code: 'AED', name: 'UAE Dirham', exponent: 2 },
  { code: 'JPY', name: 'Japanese Yen', exponent: 0 },
  { code: 'KRW', name: 'South Korean Won', exponent: 0 },
  { code: 'KWD', name: 'Kuwaiti Dinar', exponent: 3 },
  { code: 'BHD', name: 'Bahraini Dinar', exponent: 3 },
];

export function findCurrency(code: string): Currency | undefined {
  return CURRENCIES.find((c) => c.code === code);
}

export function getExponent(code: string): 0 | 2 | 3 {
  const currency = findCurrency(code);
  if (!currency) {
    throw new Error(`Unsupported currency: ${code}`);
  }
  return currency.exponent;
}
