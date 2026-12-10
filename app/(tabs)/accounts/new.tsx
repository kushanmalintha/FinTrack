import { AppText } from '@/components/AppText';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Screen } from '@/components/Screen';
import { AccountForm } from '@/features/accounts/AccountForm';
import { addAccount } from '@/features/accounts/actions';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';

export default function NewAccountScreen() {
  const { user } = useAuth();
  const profile = useProfile();
  if (!user || profile.status !== 'ready') return <CenteredMessage loading />;
  const { currency } = profile.profile;

  return (
    <Screen>
      <AppText variant="title">Add account</AppText>
      <AccountForm
        initial={{ name: '', type: 'cash', openingBalance: '' }}
        submitLabel="Add account"
        currency={currency}
        onSubmit={(input) => addAccount(user.uid, currency, input)}
      />
    </Screen>
  );
}
