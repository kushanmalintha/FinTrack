import { useLocalSearchParams, useRouter } from 'expo-router';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Screen } from '@/components/Screen';
import { formatMinor } from '@/domain/money';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { addContribution } from '@/features/goals/actions';
import { ContributionForm } from '@/features/goals/ContributionForm';
import { useGoals } from '@/features/goals/goals-context';

/** Adds money to a goal or withdraws it (FR-061). Account balances do not change (D-015). */
export default function ContributeScreen() {
  const router = useRouter();
  const { goalId } = useLocalSearchParams<{ goalId: string }>();
  const { user } = useAuth();
  const profile = useProfile();
  const { status, goals } = useGoals();

  if (!user || profile.status !== 'ready' || status === 'loading' || status === 'idle') {
    return <CenteredMessage loading />;
  }
  const goal = goals.find((g) => g.id === goalId);
  if (!goal) {
    return (
      <CenteredMessage title="Goal not found" message="It may have been deleted.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;

  return (
    <Screen>
      <AppText variant="title">{goal.name}</AppText>
      <AppText tone="secondary">
        {formatMinor(goal.savedMinor, currency)} saved of {formatMinor(goal.targetMinor, currency)}.
        This does not change any account balance.
      </AppText>
      <ContributionForm
        initial={{ direction: 'add', amount: '', date: new Date(), note: '' }}
        currency={currency}
        onSubmit={(input) => addContribution(user.uid, goal.id, currency, goal.savedMinor, input)}
      />
    </Screen>
  );
}
