import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { RemovalActions } from '@/components/RemovalActions';
import { Screen } from '@/components/Screen';
import { minorToInputText } from '@/domain/money';
import { AccountForm } from '@/features/accounts/AccountForm';
import { useAccounts } from '@/features/accounts/accounts-context';
import {
  accountRemovalOptions,
  archiveAccount,
  removeAccount,
  saveAccount,
} from '@/features/accounts/actions';
import { useAuth } from '@/features/auth/auth-context';
import { useProfile } from '@/features/auth/profile-context';
import { confirmDestructive } from '@/lib/confirm';

export default function EditAccountScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const profile = useProfile();
  const { status, accounts } = useAccounts();
  const [canDelete, setCanDelete] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | undefined>();

  const uid = user?.uid;
  useEffect(() => {
    if (!uid || !id) return;
    let cancelled = false;
    accountRemovalOptions(uid, id).then((options) => {
      if (!cancelled) setCanDelete(options.canDelete);
    });
    return () => {
      cancelled = true;
    };
  }, [uid, id]);

  if (!uid || profile.status !== 'ready' || status === 'loading' || status === 'idle') {
    return <CenteredMessage loading />;
  }
  const account = accounts.find((a) => a.id === id);
  if (!account) {
    return (
      <CenteredMessage title="Account not found" message="It may have been deleted.">
        <Button title="Back" onPress={() => router.back()} />
      </CenteredMessage>
    );
  }
  const { currency } = profile.profile;

  async function toggleArchive() {
    setBusy(true);
    setError(undefined);
    const result = await archiveAccount(uid as string, account!.id, !account!.archived);
    setBusy(false);
    if (result.ok) router.back();
    else setError(result.error);
  }

  function askDelete() {
    confirmDestructive(
      'Delete account?',
      `"${account!.name}" will be removed for good.`,
      'Delete',
      async () => {
        setBusy(true);
        setError(undefined);
        const result = await removeAccount(uid as string, account!.id);
        setBusy(false);
        if (result.ok) router.back();
        else setError(result.error);
      },
    );
  }

  return (
    <Screen>
      <AppText variant="title">Edit account</AppText>
      <AppText tone="secondary">
        Current balance is shown on the home screen. Changing the opening balance moves the current
        balance by the same amount.
      </AppText>
      <AccountForm
        initial={{
          name: account.name,
          type: account.type,
          openingBalance: minorToInputText(account.openingBalanceMinor, currency),
        }}
        submitLabel="Save changes"
        currency={currency}
        onSubmit={(input) => saveAccount(uid, account.id, currency, input)}
      />
      <Button
        title="Adjust balance"
        variant="secondary"
        onPress={() => router.push(`/accounts/adjust/${account.id}`)}
      />
      <RemovalActions
        noun="account"
        archived={account.archived}
        canDelete={canDelete}
        busy={busy}
        error={error}
        onToggleArchive={toggleArchive}
        onDelete={askDelete}
      />
    </Screen>
  );
}
