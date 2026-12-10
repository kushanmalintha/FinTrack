import {
  accountTypeLabel,
  activeAccounts,
  balanceAfterOpeningChange,
  removalOptions,
  totalBalance,
} from '../accounts';
import { validateAccountForm, validateCategoryForm } from '../forms';
import { minorToInputText, parseSignedAmountToMinor } from '../money';

describe('minorToInputText', () => {
  it('writes minor units as editable text', () => {
    expect(minorToInputText(125050, 'LKR')).toBe('1250.50');
    expect(minorToInputText(5, 'USD')).toBe('0.05');
    expect(minorToInputText(0, 'USD')).toBe('0.00');
    expect(minorToInputText(-5, 'USD')).toBe('-0.05');
    expect(minorToInputText(500, 'JPY')).toBe('500');
    expect(minorToInputText(1234, 'KWD')).toBe('1.234');
    expect(minorToInputText(7, 'KWD')).toBe('0.007');
  });

  it('round-trips with parseSignedAmountToMinor', () => {
    for (const [minor, code] of [
      [0, 'USD'],
      [1, 'USD'],
      [99, 'USD'],
      [100, 'USD'],
      [-123456, 'USD'],
      [42, 'JPY'],
      [-9, 'KWD'],
    ] as const) {
      expect(parseSignedAmountToMinor(minorToInputText(minor, code), code)).toBe(minor);
    }
  });

  it('rejects a non-integer amount', () => {
    expect(() => minorToInputText(1.5, 'USD')).toThrow();
  });
});

describe('totalBalance and activeAccounts (FR-021, FR-022)', () => {
  const accounts = [
    { balanceMinor: 10000, archived: false },
    { balanceMinor: 2550, archived: false },
    { balanceMinor: 99999, archived: true },
    { balanceMinor: -3000, archived: false },
  ];

  it('sums only non-archived accounts, including negative balances', () => {
    expect(totalBalance(accounts)).toBe(9550);
  });

  it('is 0 with no accounts', () => {
    expect(totalBalance([])).toBe(0);
  });

  it('hides archived accounts', () => {
    expect(activeAccounts(accounts)).toHaveLength(3);
  });
});

describe('balanceAfterOpeningChange (I-1)', () => {
  it('shifts the balance by the change in the opening balance', () => {
    expect(balanceAfterOpeningChange(15000, 10000, 12000)).toBe(17000);
    expect(balanceAfterOpeningChange(15000, 10000, 8000)).toBe(13000);
  });

  it('keeps the balance when the opening balance is unchanged', () => {
    expect(balanceAfterOpeningChange(15000, 10000, 10000)).toBe(15000);
  });

  it('handles negative balances', () => {
    expect(balanceAfterOpeningChange(-500, 0, -2000)).toBe(-2500);
  });
});

describe('removalOptions (I-5)', () => {
  it('allows delete only when nothing refers to the item', () => {
    expect(removalOptions(false)).toEqual({ canDelete: true, canArchive: true });
    expect(removalOptions(true)).toEqual({ canDelete: false, canArchive: true });
  });
});

describe('accountTypeLabel', () => {
  it('labels each type', () => {
    expect(accountTypeLabel('ewallet')).toBe('E-wallet');
    expect(accountTypeLabel('cash')).toBe('Cash');
  });
});

describe('parseSignedAmountToMinor', () => {
  it('parses positive and negative amounts', () => {
    expect(parseSignedAmountToMinor('12.50', 'USD')).toBe(1250);
    expect(parseSignedAmountToMinor('-12.50', 'USD')).toBe(-1250);
    expect(parseSignedAmountToMinor(' -1,000 ', 'JPY')).toBe(-1000);
  });

  it('turns -0 into 0', () => {
    expect(Object.is(parseSignedAmountToMinor('-0', 'USD'), 0)).toBe(true);
  });

  it('rejects bad input', () => {
    for (const bad of ['', '-', '--5', '+5', '5-', '- 5x', '-1.234']) {
      expect(parseSignedAmountToMinor(bad, 'USD')).toBeNull();
    }
  });
});

describe('validateAccountForm', () => {
  it('accepts a valid account and converts the opening balance', () => {
    expect(
      validateAccountForm({ name: ' Wallet ', type: 'cash', openingBalance: '1,250.50' }, 'LKR'),
    ).toEqual({
      ok: true,
      data: { name: 'Wallet', type: 'cash', openingBalanceMinor: 125050 },
    });
  });

  it('treats a blank opening balance as 0', () => {
    const result = validateAccountForm({ name: 'A', type: 'bank', openingBalance: '  ' }, 'LKR');
    expect(result).toEqual({ ok: true, data: { name: 'A', type: 'bank', openingBalanceMinor: 0 } });
  });

  it('accepts a negative opening balance for a card', () => {
    const result = validateAccountForm(
      { name: 'Visa', type: 'card', openingBalance: '-500' },
      'USD',
    );
    expect(result.ok && result.data.openingBalanceMinor).toBe(-50000);
  });

  it('reports a blank name, bad type and bad amount', () => {
    const result = validateAccountForm(
      { name: ' ', type: 'crypto' as never, openingBalance: 'abc' },
      'USD',
    );
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.errors.name).toBeDefined();
    const amount = validateAccountForm({ name: 'A', type: 'cash', openingBalance: 'abc' }, 'USD');
    expect(amount.ok).toBe(false);
    if (!amount.ok) expect(amount.errors.openingBalance).toContain('valid amount');
  });

  it('rejects too many decimals for the currency', () => {
    const result = validateAccountForm({ name: 'A', type: 'cash', openingBalance: '1.5' }, 'JPY');
    expect(result.ok).toBe(false);
  });

  it('rejects a name over 60 characters', () => {
    const result = validateAccountForm(
      { name: 'x'.repeat(61), type: 'cash', openingBalance: '' },
      'USD',
    );
    expect(result.ok).toBe(false);
  });
});

describe('validateCategoryForm', () => {
  const valid = { name: ' Pets ', kind: 'expense' as const, icon: 'paw', color: 'amber' };

  it('accepts a valid category', () => {
    expect(validateCategoryForm(valid)).toEqual({
      ok: true,
      data: { name: 'Pets', kind: 'expense', icon: 'paw', color: 'amber' },
    });
  });

  it('requires an icon from the built-in set (FR-030)', () => {
    const none = validateCategoryForm({ ...valid, icon: '' });
    expect(none.ok).toBe(false);
    const unknown = validateCategoryForm({ ...valid, icon: 'not-an-icon' });
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.errors.icon).toBe('Choose an icon');
  });

  it('requires a valid colour, kind and name', () => {
    expect(validateCategoryForm({ ...valid, color: 'neon' }).ok).toBe(false);
    expect(validateCategoryForm({ ...valid, kind: 'transfer' as never }).ok).toBe(false);
    expect(validateCategoryForm({ ...valid, name: '' }).ok).toBe(false);
    expect(validateCategoryForm({ ...valid, name: 'x'.repeat(41) }).ok).toBe(false);
  });
});
