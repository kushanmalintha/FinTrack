import { Modal, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { ChoiceChips } from '@/components/ChoiceChips';
import { TRANSACTION_TYPES, type TransactionType } from '@/domain/transactions';
import { radius, spacing, useTheme } from '@/theme';

export const ALL = '';

type Option = { id: string; name: string };

type Props = {
  visible: boolean;
  onClose: () => void;
  type: TransactionType | typeof ALL;
  accountId: string;
  categoryId: string;
  accounts: readonly Option[];
  categories: readonly Option[];
  onType: (value: TransactionType | typeof ALL) => void;
  onAccount: (value: string) => void;
  onCategory: (value: string) => void;
  onClear: () => void;
};

const byName = (a: Option, b: Option) => a.name.localeCompare(b.name);

/** The type, account and category filters in a bottom sheet, so the list can start near the top. */
export function FilterSheet({
  visible,
  onClose,
  type,
  accountId,
  categoryId,
  accounts,
  categories,
  onType,
  onAccount,
  onCategory,
  onClear,
}: Props) {
  const { colors } = useTheme();
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="Close filters"
        style={styles.backdrop}
        onPress={onClose}
      />
      <SafeAreaView
        edges={['bottom']}
        style={[styles.sheet, { backgroundColor: colors.background, borderColor: colors.border }]}
      >
        <AppText variant="subtitle" bold>
          Filters
        </AppText>
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={{ gap: spacing.lg }}
          keyboardShouldPersistTaps="handled"
        >
          <ChoiceChips
            label="Type"
            options={[
              { value: ALL, label: 'All' },
              ...TRANSACTION_TYPES.map((t) => ({ value: t.type as string, label: t.label })),
            ]}
            value={type}
            onChange={(v) => onType(v as TransactionType | typeof ALL)}
          />
          <ChoiceChips
            label="Account"
            options={[
              { value: ALL, label: 'All' },
              ...accounts
                .slice()
                .sort(byName)
                .map((a) => ({ value: a.id, label: a.name })),
            ]}
            value={accountId}
            onChange={onAccount}
          />
          <ChoiceChips
            label="Category"
            options={[
              { value: ALL, label: 'All' },
              ...categories
                .slice()
                .sort(byName)
                .map((c) => ({ value: c.id, label: c.name })),
            ]}
            value={categoryId}
            onChange={onCategory}
          />
        </ScrollView>
        <View style={styles.actions}>
          <View style={styles.action}>
            <Button title="Clear all" variant="secondary" onPress={onClear} />
          </View>
          <View style={styles.action}>
            <Button title="Done" onPress={onClose} />
          </View>
        </View>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(0,0,0,0.4)' },
  sheet: {
    maxHeight: '80%',
    padding: spacing.lg,
    gap: spacing.md,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
  },
  scroll: { flexGrow: 0 },
  actions: { flexDirection: 'row', gap: spacing.md },
  action: { flex: 1 },
});
