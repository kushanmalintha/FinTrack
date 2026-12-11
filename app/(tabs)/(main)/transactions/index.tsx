import { useFocusEffect, useRouter } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { MaterialCommunityIcons } from '@expo/vector-icons';
import { ActivityIndicator, Pressable, SectionList, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { AppText } from '@/components/AppText';
import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { Fab } from '@/components/Fab';
import { PeriodStepper } from '@/components/PeriodStepper';
import { formatDay } from '@/components/DateField';
import { activeFilters } from '@/domain/filter-chips';
import { currentPeriod, shiftPeriod } from '@/domain/periods';
import { groupByDate, type TransactionFilter, type TransactionType } from '@/domain/transactions';
import { useAccounts } from '@/features/accounts/accounts-context';
import { useProfile } from '@/features/auth/profile-context';
import { useCategories } from '@/features/categories/categories-context';
import { ALL, FilterSheet } from '@/features/transactions/FilterSheet';
import { TransactionRow } from '@/features/transactions/TransactionRow';
import { useTransactionList } from '@/features/transactions/use-transaction-list';
import { spacing, useTheme } from '@/theme';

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
  const [sheetOpen, setSheetOpen] = useState(false);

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
      groupByDate(list.items).map((g) => ({
        key: g.key,
        title: formatDay(g.date),
        data: g.items,
      })),
    [list.items],
  );

  if (profile.status !== 'ready' || accounts.status !== 'ready' || categories.status !== 'ready') {
    return <CenteredMessage loading />;
  }
  const { currency } = profile.profile;

  const chips = activeFilters(filter, accounts.accounts, categories.categories);
  const clearFilter = (key: string) => {
    if (key === 'type') setType(ALL);
    else if (key === 'accountId') setAccountId(ALL);
    else setCategoryId(ALL);
  };

  const header = (
    <View style={styles.header}>
      <PeriodStepper period={period} offset={offset} onChange={setOffset} />
      <View style={styles.filterRow}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={`Filters${chips.length ? `, ${chips.length} active` : ''}`}
          onPress={() => setSheetOpen(true)}
          style={[styles.chip, { backgroundColor: colors.surface, borderColor: colors.border }]}
        >
          <MaterialCommunityIcons name="filter-variant" size={20} color={colors.text} />
          <AppText bold>Filters</AppText>
        </Pressable>
        {chips.map((c) => (
          <Pressable
            key={c.key}
            accessibilityRole="button"
            accessibilityLabel={`Remove filter ${c.label}`}
            onPress={() => clearFilter(c.key)}
            style={[styles.chip, { backgroundColor: colors.primary, borderColor: colors.primary }]}
          >
            <AppText bold style={{ color: colors.onPrimary }}>
              {c.label}
            </AppText>
            <MaterialCommunityIcons name="close" size={18} color={colors.onPrimary} />
          </Pressable>
        ))}
      </View>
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
        ListHeaderComponent={header}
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
      <FilterSheet
        visible={sheetOpen}
        onClose={() => setSheetOpen(false)}
        type={type}
        accountId={accountId}
        categoryId={categoryId}
        accounts={accounts.accounts}
        categories={categories.categories}
        onType={setType}
        onAccount={setAccountId}
        onCategory={setCategoryId}
        onClear={() => {
          setType(ALL);
          setAccountId(ALL);
          setCategoryId(ALL);
        }}
      />
      <Fab label="Add transaction" onPress={() => router.push('/transactions/new')} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: spacing.lg, paddingBottom: 96, gap: spacing.xs },
  header: { gap: spacing.md },
  filterRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    minHeight: 48,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.md,
    borderRadius: 999,
    borderWidth: 1,
  },
  sectionHeader: { marginTop: spacing.md },
  item: { marginTop: spacing.xs },
  empty: { paddingVertical: spacing.xl },
});
