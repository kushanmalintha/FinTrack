import { useLocalSearchParams } from 'expo-router';

import { AppText } from '@/components/AppText';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/features/auth/auth-context';
import { addCategory } from '@/features/categories/actions';
import { CategoryForm } from '@/features/categories/CategoryForm';

export default function NewCategoryScreen() {
  const { user } = useAuth();
  const { kind } = useLocalSearchParams<{ kind?: string }>();
  if (!user) return <CenteredMessage loading />;

  return (
    <Screen>
      <AppText variant="title">Add category</AppText>
      <CategoryForm
        initial={{
          name: '',
          kind: kind === 'income' ? 'income' : 'expense',
          icon: 'tag-outline',
          color: 'blue',
        }}
        submitLabel="Add category"
        onSubmit={(input) => addCategory(user.uid, input)}
      />
    </Screen>
  );
}
