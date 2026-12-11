import { useRouter } from 'expo-router';
import { View } from 'react-native';

import { spacing } from '@/theme';

import { Button } from './Button';

type Props = {
  submitLabel: string;
  onSubmit: () => void;
  loading?: boolean;
  disabled?: boolean;
  /** Defaults to going back one screen. */
  onCancel?: () => void;
  /** False when the form has nowhere to go back to, for example during first-time setup. */
  showCancel?: boolean;
};

/** Cancel and save side by side, at the end of a form (NFR-009). */
export function FormActions({
  submitLabel,
  onSubmit,
  loading,
  disabled,
  onCancel,
  showCancel = true,
}: Props) {
  const router = useRouter();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.md }}>
      {showCancel ? (
        <View style={{ flex: 1 }}>
          <Button
            title="Cancel"
            variant="secondary"
            disabled={loading}
            onPress={onCancel ?? (() => router.back())}
          />
        </View>
      ) : null}
      <View style={{ flex: 1 }}>
        <Button title={submitLabel} onPress={onSubmit} loading={loading} disabled={disabled} />
      </View>
    </View>
  );
}
