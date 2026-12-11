import { AppText } from '@/components/AppText';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Screen } from '@/components/Screen';
import { activeAccounts } from '@/domain/accounts';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { useCategories } from '@/features/categories/categories-context';
import { useBudgetAlerts } from '@/features/budgets/use-budget-alerts';
import { addTransaction } from '@/features/transactions/actions';
import { TransactionForm } from '@/features/transactions/TransactionForm';

export default function NewTransactionScreen() {
  const { user } = useAuth();
  const profile = useProfile();
  const accounts = useAccounts();
  const categories = useCategories();
  const checkAlerts = useBudgetAlerts();
  if (
    !user ||
    profile.status !== 'ready' ||
    accounts.status !== 'ready' ||
    categories.status !== 'ready'
  ) {
    return <CenteredMessage loading />;
  }
  const { currency } = profile.profile;
  const firstAccount = activeAccounts(accounts.accounts).sort((a, b) =>
    a.name.localeCompare(b.name),
  )[0];

  return (
    <Screen>
      <AppText variant="title">Add transaction</AppText>
      <TransactionForm
        initial={{
          type: 'expense',
          amount: '',
          accountId: firstAccount?.id ?? '',
          toAccountId: '',
          categoryId: '',
          date: new Date(),
          note: '',
        }}
        typeLocked={false}
        submitLabel="Save"
        currency={currency}
        accounts={accounts.accounts}
        categories={categories.categories}
        onSubmit={async (input) => {
          const result = await addTransaction(user.uid, currency, input);
          if (result.ok) checkAlerts(input);
          return result;
        }}
      />
    </Screen>
  );
}
