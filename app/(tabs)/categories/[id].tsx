import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { RemovalActions } from '@/components/RemovalActions';
import { Screen } from '@/components/Screen';
import { useAuth } from '@/features/auth/auth-context';
import {
  archiveCategory,
  categoryRemovalOptions,
  removeCategory,
  saveCategory,
} from '@/features/categories/actions';
import { useCategories } from '@/features/categories/categories-context';
import { CategoryForm } from '@/features/categories/CategoryForm';
import { confirmDestructive } from '@/lib/confirm';

export default function EditCategoryScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const { status, categories } = useCategories();
  const [canDelete, setCanDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const uid = user?.uid;
  useEffect(() => {
    if (!uid || !id) return;
    let cancelled = false;
    categoryRemovalOptions(uid, id).then((options) => {
      if (!cancelled) setCanDelete(options.canDelete);
    });
    return () => {
      cancelled = true;
    };
  }, [uid, id]);

  if (!uid || status === 'loading' || status === 'idle') return <CenteredMessage loading />;
  const category = categories.find((c) => c.id === id);
  if (!category) {
    return (
      <CenteredMessage title="Category not found" message="It may have been deleted.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }

  async function toggleArchive() {
    setBusy(true);
    setError(undefined);
    const result = await archiveCategory(uid as string, category!.id, !category!.archived);
    setBusy(false);
    if (result.ok) router.back();
    else setError(result.error);
  }

  function askDelete() {
    confirmDestructive(
      'Delete category?',
      `"${category!.name}" will be removed for good.`,
      'Delete',
      async () => {
        setBusy(true);
        setError(undefined);
        const result = await removeCategory(uid as string, category!.id);
        setBusy(false);
        if (result.ok) router.back();
        else setError(result.error);
      },
    );
  }

  return (
    <Screen>
      <AppText variant="title">Edit category</AppText>
      <CategoryForm
        initial={{
          name: category.name,
          kind: category.kind,
          icon: category.icon,
          color: category.color,
        }}
        submitLabel="Save changes"
        kindLocked
        onSubmit={(input) => saveCategory(uid, category.id, input)}
      />
      <RemovalActions
        noun="category"
        archived={category.archived}
        canDelete={canDelete}
        busy={busy}
        error={error}
        onToggleArchive={toggleArchive}
        onDelete={askDelete}
      />
    </Screen>
  );
}
