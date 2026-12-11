import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { ChoiceChips } from '@/components/ChoiceChips';
import { formatDay } from '@/components/DateField';
import { currentPeriod, periodLabel, shiftPeriod } from '@/domain/periods';
import {
  groupByDate,
  TRANSACTION_TYPES,
  type TransactionFilter,
  type TransactionType,
} from '@/domain/transactions';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useProfile } from '@/features/auth/profile-context';
import { useCategories } from '@/features/categories/categories-context';
import { TransactionRow } from '@/features/transactions/TransactionRow';
import { useTransactionList } from '@/features/transactions/use-transaction-list';
import { spacing, useTheme } from '@/theme';

const ALL = '';

export default function TransactionsScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const profile = useProfile();
  const accounts = useAccounts();
  const categories = useCategories();
  const [offset, setOffset] = useState(0);
  const [accountId, setAccountId] = useState(ALL);
  const [categoryId, setCategoryId] = useState(ALL);
  const [type, setType] = useState<TransactionType | typeof ALL>(ALL);

  const startDay = profile.status === 'ready' ? profile.profile.budgetStartDay : 1;
  const period = useMemo(
    () => shiftPeriod(currentPeriod(new Date(), startDay), offset, startDay),
    [offset, startDay],
  );
  const filter: TransactionFilter = {
    accountId: accountId || undefined,
    categoryId: categoryId || undefined,
    type: type || undefined,
  };
  const list = useTransactionList(period.start.getTime(), period.endExclusive.getTime(), filter);

  // Come back from an edit and the list is current again.
  const firstFocus = useRef(true);
  const { reload } = list;
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) firstFocus.current = false;
      else reload();
    }, [reload]),
  );

  const sections = useMemo(
    () =>
      groupByDate(list.items).map((g) => ({ key: g.key, title: formatDay(g.date), data: g.items })),
    [list.items],
  );

  if (profile.status !== 'ready' || accounts.status !== 'ready' || categories.status !== 'ready') {
    return <CenteredMessage loading />;
  }
  const { currency } = profile.profile;

  const header = (
    <View style={styles.header}>
      <View style={styles.periodRow}>
        <Button title="‹ Previous" variant="text" onPress={() => setOffset((o) => o - 1)} />
        <AppText bold accessibilityLiveRegion="polite">
          {periodLabel(period)}
        </AppText>
        <Button
          title="Next ›"
          variant="text"
          disabled={offset >= 0}
          onPress={() => setOffset((o) => o + 1)}
        />
      </View>
      <ChoiceChips
        label="Type"
        options={[
          { value: ALL, label: 'All' },
          ...TRANSACTION_TYPES.map((t) => ({ value: t.type as string, label: t.label })),
        ]}
        value={type}
        onChange={(v) => setType(v as TransactionType | typeof ALL)}
      />
      <ChoiceChips
        label="Account"
        options={[
          { value: ALL, label: 'All' },
          ...accounts.accounts
            .slice()
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((a) => ({ value: a.id, label: a.name })),
        ]}
        value={accountId}
        onChange={setAccountId}
      />
      <ChoiceChips
        label="Category"
        options={[
          { value: ALL, label: 'All' },
          ...categories.categories
            .slice()
            .sort((a, b) => a.name.localeCompare(b.name))
            .map((c) => ({ value: c.id, label: c.name })),
        ]}
        value={categoryId}
        onChange={setCategoryId}
      />
    </View>
  );

  const empty =
    list.status === 'loading' ? (
      <ActivityIndicator accessibilityLabel="Loading" color={colors.primary} />
    ) : list.status === 'error' ? (
      <View style={{ gap: spacing.md }}>
        <AppText tone="danger">Could not load transactions. Check your connection.</AppText>
        <Button title="Try again" onPress={list.reload} />
      </View>
    ) : (
      <AppText tone="secondary">No transactions in this period.</AppText>
    );

  return (
    <SafeAreaView
      edges={['left', 'right', 'bottom']}
      style={[styles.fill, { backgroundColor: colors.background }]}
    >
      <SectionList
        sections={sections}
        keyExtractor={(item) => item.id}
        stickySectionHeadersEnabled={false}
        contentContainerStyle={styles.content}
        ListHeaderComponent={
          <View style={{ gap: spacing.lg }}>
            <AppText variant="title">Transactions</AppText>
            <Button title="Add transaction" onPress={() => router.push('/transactions/new')} />
            {header}
          </View>
        }
        renderSectionHeader={({ section }) => (
          <AppText tone="secondary" bold style={styles.sectionHeader}>
            {section.title}
          </AppText>
        )}
        renderItem={({ item }) => (
          <View style={styles.item}>
            <TransactionRow
              transaction={item}
              accounts={accounts.accounts}
              categories={categories.categories}
              currency={currency}
            />
          </View>
        )}
        ListEmptyComponent={<View style={styles.empty}>{empty}</View>}
        ListFooterComponent={
          list.loadingMore ? (
            <ActivityIndicator accessibilityLabel="Loading more" color={colors.primary} />
          ) : list.hasMore && list.items.length > 0 ? (
            <Button title="Load more" variant="secondary" onPress={list.loadMore} />
          ) : undefined
        }
        onEndReachedThreshold={0.5}
        onEndReached={list.loadMore}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: spacing.lg, gap: spacing.xs },
  header: { gap: spacing.md },
  periodRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sectionHeader: { marginTop: spacing.md },
  item: { marginTop: spacing.xs },
  empty: { paddingVertical: spacing.xl },
});
