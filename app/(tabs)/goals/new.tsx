import { AppText } from '@/components/AppText';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { addGoal } from '@/features/goals/actions';
import { GoalForm } from '@/features/goals/GoalForm';

export default function NewGoalScreen() {
  const { user } = useAuth();
  const profile = useProfile();
  if (!user || profile.status !== 'ready') return <CenteredMessage loading />;
  const { currency } = profile.profile;

  return (
    <Screen>
      <AppText variant="title">Add goal</AppText>
      <GoalForm
        initial={{ name: '', target: '', targetDate: null }}
        submitLabel="Save goal"
        currency={currency}
        onSubmit={(input) => addGoal(user.uid, currency, input)}
      />
    </Screen>
  );
}
