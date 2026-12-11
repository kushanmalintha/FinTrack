import { validateRecurringForm, type RecurringFormInput } from '../recurring-form';

const base: RecurringFormInput = {
  type: 'expense',
  amount: '1200.50',
  accountId: 'a1',
  categoryId: 'c1',
  frequency: 'monthly',
  startDate: new Date(2026, 0, 31, 15, 30),
  endDate: null,
  reminderOn: true,
  reminderDays: 1,
};

describe('validateRecurringForm', () => {
  it('accepts a rule, normalises dates to midnight and converts the amount', () => {
    const result = validateRecurringForm(base, 'USD');
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.data.amountMinor).toBe(120050);
      expect(result.data.startDate).toEqual(new Date(2026, 0, 31));
      expect(result.data.reminderDaysBefore).toBe(1);
      expect(result.data.endDate).toBeNull();
    }
  });

  it('allows a start date in the past (FR-071)', () => {
    expect(validateRecurringForm({ ...base, startDate: new Date(2020, 0, 1) }, 'USD').ok).toBe(
      true,
    );
  });

  it('stores no reminder when it is switched off', () => {
    const result = validateRecurringForm({ ...base, reminderOn: false, reminderDays: 99 }, 'USD');
    expect(result.ok && result.data.reminderDaysBefore).toBeNull();
  });

  it('requires an amount, account, category and start date', () => {
    const result = validateRecurringForm(
      { ...base, amount: '0', accountId: '', categoryId: '', startDate: null },
      'USD',
    );
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(Object.keys(result.errors).sort()).toEqual([
        'accountId',
        'amount',
        'categoryId',
        'startDate',
      ]);
    }
  });

  it('rejects an end date before the start date but allows the same day', () => {
    expect(validateRecurringForm({ ...base, endDate: new Date(2026, 0, 30) }, 'USD').ok).toBe(
      false,
    );
    expect(validateRecurringForm({ ...base, endDate: new Date(2026, 0, 31) }, 'USD').ok).toBe(true);
  });

  it('accepts 0 to 30 reminder days only', () => {
    expect(validateRecurringForm({ ...base, reminderDays: 0 }, 'USD').ok).toBe(true);
    expect(validateRecurringForm({ ...base, reminderDays: 30 }, 'USD').ok).toBe(true);
    expect(validateRecurringForm({ ...base, reminderDays: 31 }, 'USD').ok).toBe(false);
    expect(validateRecurringForm({ ...base, reminderDays: -1 }, 'USD').ok).toBe(false);
    expect(validateRecurringForm({ ...base, reminderDays: 1.5 }, 'USD').ok).toBe(false);
  });
});
