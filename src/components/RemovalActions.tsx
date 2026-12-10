import { View } from 'react-native';

import { spacing, useTheme } from '@/theme';

import { AppText } from './AppText';
import { Button } from './Button';

type Props = {
  /** "account" or "category", used in the wording. */
  noun: string;
  archived: boolean;
  canDelete: boolean;
  busy: boolean;
  error?: string;
  onToggleArchive: () => void;
  onDelete: () => void;
};

/** Archive or delete buttons. Delete only shows when nothing refers to the item (I-5). */
export function RemovalActions({
  noun,
  archived,
  canDelete,
  busy,
  error,
  onToggleArchive,
  onDelete,
}: Props) {
  const { colors } = useTheme();
  return (
    <View style={{ gap: spacing.sm, marginTop: spacing.lg }}>
      <AppText variant="caption" tone="secondary">
        {archived
          ? `This ${noun} is archived. It is hidden from pickers and its history stays.`
          : canDelete
            ? `Archive hides this ${noun} from pickers. Delete removes it for good.`
            : `This ${noun} is in use, so it can be archived but not deleted.`}
      </AppText>
      {error ? (
        <AppText tone="danger" accessibilityLiveRegion="polite">
          {error}
        </AppText>
      ) : null}
      <Button
        title={archived ? `Restore ${noun}` : `Archive ${noun}`}
        variant="secondary"
        onPress={onToggleArchive}
        disabled={busy}
      />
      {canDelete ? (
        <Button
          title={`Delete ${noun}`}
          variant="text"
          onPress={onDelete}
          disabled={busy}
          textColor={colors.danger}
        />
      ) : null}
    </View>
  );
}
