import { AppText } from '@/components/AppText';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Screen } from '@/components/Screen';
import { activeAccounts } from '@/domain/accounts';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { addLoan } from '@/features/loans/actions';
import { LoanForm } from '@/features/loans/LoanForm';

export default function NewLoanScreen() {
  const { user } = useAuth();
  const profile = useProfile();
  const accounts = useAccounts();
  if (!user || profile.status !== 'ready' || accounts.status !== 'ready') {
    return <CenteredMessage loading />;
  }
  const { currency } = profile.profile;
  const first = activeAccounts(accounts.accounts).sort((a, b) => a.name.localeCompare(b.name))[0];

  return (
    <Screen>
      <AppText variant="title">Add loan</AppText>
      <AppText tone="secondary">
        Lending lowers the account balance and borrowing raises it. Loans are not income or
        spending.
      </AppText>
      <LoanForm
        initial={{
          kind: 'lent',
          counterparty: '',
          amount: '',
          accountId: first?.id ?? '',
          date: new Date(),
          dueDate: null,
          note: '',
        }}
        kindLocked={false}
        submitLabel="Save loan"
        currency={currency}
        accounts={accounts.accounts}
        onSubmit={(input) => addLoan(user.uid, currency, input)}
      />
    </Screen>
  );
}
