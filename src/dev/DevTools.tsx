import { useState } from 'react';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import type { Account } from '@/domain/accounts';
import type { Category } from '@/domain/categories';

import { deleteSampleData, generateSampleData } from './sample-data';

type Props = { uid: string; accounts: readonly Account[]; categories: readonly Category[] };

/** Development builds only: generate or remove 100 sample transactions. */
export function DevTools({ uid, accounts, categories }: Props) {
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);

  async function run(job: () => Promise<number>, verb: string) {
    setBusy(true);
    try {
      const count = await job();
      setMessage(`${verb} ${count} sample transactions.`);
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  const progress = (done: number, total: number) => setMessage(`${done} of ${total}…`);

  return (
    <>
      <AppText variant="subtitle" bold>
        Developer tools
      </AppText>
      <AppText tone="secondary">Not included in release builds.</AppText>
      <Button
        title="Generate 100 sample transactions"
        variant="secondary"
        loading={busy}
        onPress={() =>
          run(() => generateSampleData(uid, accounts, categories, progress), 'Created')
        }
      />
      <Button
        title="Delete sample transactions"
        variant="secondary"
        loading={busy}
        onPress={() => run(() => deleteSampleData(uid, progress), 'Deleted')}
      />
      {message ? <AppText accessibilityLiveRegion="polite">{message}</AppText> : null}
    </>
  );
}
