import { useLocalSearchParams, useRouter } from 'expo-router';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Screen } from '@/components/Screen';
import { outstandingMinor } from '@/domain/loans';
import { formatMinor, minorToInputText } from '@/domain/money';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { addRepayment } from '@/features/loans/actions';
import { useLoans } from '@/features/loans/loans-context';
import { RefundForm } from '@/features/transactions/RefundForm';

/** Records a repayment against one loan (FR-111). */
export default function NewRepaymentScreen() {
  const router = useRouter();
  const { loanId } = useLocalSearchParams<{ loanId: string }>();
  const { user } = useAuth();
  const profile = useProfile();
  const accounts = useAccounts();
  const { status, loans } = useLoans();

  if (
    !user ||
    profile.status !== 'ready' ||
    accounts.status !== 'ready' ||
    status === 'loading' ||
    status === 'idle'
  ) {
    return <CenteredMessage loading />;
  }
  const loan = loans.find((l) => l.id === loanId);
  if (!loan) {
    return (
      <CenteredMessage title="Loan not found" message="It may have been deleted.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;
  const outstanding = outstandingMinor(loan);
  if (outstanding === 0) {
    return (
      <CenteredMessage title="Settled" message="Nothing is outstanding on this loan.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }
  const lent = loan.kind === 'lent';

  return (
    <Screen>
      <AppText variant="title">Record repayment</AppText>
      <AppText tone="secondary">
        {loan.counterparty} · {formatMinor(outstanding, currency)} outstanding.{' '}
        {lent
          ? 'The money is added to the account you choose.'
          : 'The money is taken from the account you choose.'}
      </AppText>
      <RefundForm
        initial={{
          amount: minorToInputText(outstanding, currency),
          accountId: loan.accountId,
          date: new Date(),
          note: '',
        }}
        amountLabel="Repayment amount"
        accountLabel={lent ? 'Money received into' : 'Money paid from'}
        submitLabel="Save repayment"
        currency={currency}
        accounts={accounts.accounts}
        onSubmit={(input) => addRepayment(user.uid, loan.id, currency, outstanding, input)}
      />
    </Screen>
  );
}
