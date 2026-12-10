import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { Screen } from '@/components/Screen';
import { signOut } from '@/features/auth/actions';
import { useProfile } from '@/features/auth/profile-context';

export default function HomeScreen() {
  const profile = useProfile();
  const name = profile.status === 'ready' ? profile.profile.displayName : '';
  const currency = profile.status === 'ready' ? profile.profile.currency : '';

  return (
    <Screen>
      <AppText variant="title">{name ? `Hello, ${name}` : 'Hello'}</AppText>
      <AppText tone="secondary">
        Your currency is {currency}. Accounts, transactions and budgets are coming next.
      </AppText>
      <Button title="Sign out" variant="secondary" onPress={() => void signOut()} />
    </Screen>
  );
}
