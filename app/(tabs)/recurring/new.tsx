import { AppText } from '@/components/AppText';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Screen } from '@/components/Screen';
import { activeAccounts } from '@/domain/accounts';
import { DEFAULT_REMINDER_DAYS } from '@/domain/recurring';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { useCategories } from '@/features/categories/categories-context';
import { addRule } from '@/features/recurring/actions';
import { RecurringForm } from '@/features/recurring/RecurringForm';

export default function NewRecurringScreen() {
  const { user } = useAuth();
  const profile = useProfile();
  const accounts = useAccounts();
  const categories = useCategories();
  if (
    !user ||
    profile.status !== 'ready' ||
    accounts.status !== 'ready' ||
    categories.status !== 'ready'
  ) {
    return <CenteredMessage loading />;
  }
  const { currency } = profile.profile;
  const first = activeAccounts(accounts.accounts).sort((a, b) => a.name.localeCompare(b.name))[0];

  return (
    <Screen>
      <AppText variant="title">Add recurring rule</AppText>
      <AppText tone="secondary">
        A start date in the past creates every missed occurrence the next time the app opens.
      </AppText>
      <RecurringForm
        initial={{
          type: 'expense',
          amount: '',
          accountId: first?.id ?? '',
          categoryId: '',
          frequency: 'monthly',
          startDate: new Date(),
          endDate: null,
          reminderOn: true,
          reminderDays: DEFAULT_REMINDER_DAYS,
        }}
        locked={false}
        submitLabel="Save rule"
        currency={currency}
        accounts={accounts.accounts}
        categories={categories.categories}
        onSubmit={(input) => addRule(user.uid, currency, input)}
      />
    </Screen>
  );
}
