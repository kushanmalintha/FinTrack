import { useRouter } from 'expo-router';
import { useState } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CategoryIcon } from '@/components/CategoryIcon';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { categoriesOfKind, type Category } from '@/domain/categories';
import type { CategoryKind } from '@/domain/default-categories';
import { useCategories } from '@/features/categories/categories-context';
import { spacing } from '@/theme';

const SECTIONS: { kind: CategoryKind; title: string }[] = [
  { kind: 'expense', title: 'Expense categories' },
  { kind: 'income', title: 'Income categories' },
];

export default function CategoriesScreen() {
  const router = useRouter();
  const { status, categories, retry } = useCategories();
  const [showArchived, setShowArchived] = useState(false);

  if (status === 'loading' || status === 'idle') return <CenteredMessage loading />;
  if (status === 'error') {
    return (
      <CenteredMessage title="Could not load your categories" message="Check your connection.">
        <Button title="Try again" onPress={retry} />
      </CenteredMessage>
    );
  }

  const archivedCount = categories.filter((c) => c.archived).length;

  const row = (category: Category) => (
    <ListRow
      key={category.id}
      title={category.name}
      subtitle={category.archived ? 'Archived' : undefined}
      left={<CategoryIcon icon={category.icon} color={category.color} />}
      muted={category.archived}
      onPress={() => router.push(`/categories/${category.id}`)}
      accessibilityHint="Opens the category to edit it"
    />
  );

  return (
    <Screen>
      <AppText variant="title">Categories</AppText>
      {SECTIONS.map(({ kind, title }) => (
        <View key={kind} style={{ gap: spacing.sm }}>
          <AppText variant="subtitle" bold>
            {title}
          </AppText>
          {categoriesOfKind(categories, kind, { includeArchived: showArchived }).map(row)}
          <Button
            title={`Add ${kind} category`}
            variant="secondary"
            onPress={() => router.push(`/categories/new?kind=${kind}`)}
          />
        </View>
      ))}
      {archivedCount > 0 ? (
        <Button
          title={showArchived ? 'Hide archived' : `Show archived (${archivedCount})`}
          variant="text"
          onPress={() => setShowArchived((v) => !v)}
        />
      ) : null}
      <Button title="Back" variant="text" onPress={() => router.back()} />
    </Screen>
  );
}
