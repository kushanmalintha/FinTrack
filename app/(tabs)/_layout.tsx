import { Stack } from 'expo-router';
import { View } from 'react-native';

import { AccountsProvider } from '@/features/accounts/accounts-context';
import { AlertNoticeProvider } from '@/features/budgets/alert-notice';
import { BudgetsProvider } from '@/features/budgets/budgets-context';
import { GoalsProvider } from '@/features/goals/goals-context';
import { LoansProvider } from '@/features/loans/loans-context';
import { CategoriesProvider } from '@/features/categories/categories-context';
import { useSeedDefaultCategories } from '@/features/categories/use-seed-default-categories';

function Seeder() {
  useSeedDefaultCategories();
  return null;
}

// One shared listener per collection, started once the user is inside the app. The tab bar
// (transactions, budgets, goals, reports) arrives with the milestones that build those screens.
export default function TabsLayout() {
  return (
    <AccountsProvider>
      <CategoriesProvider>
        <LoansProvider>
          <BudgetsProvider>
            <AlertNoticeProvider>
              <GoalsProvider>
                <Seeder />
                <View style={{ flex: 1 }}>
                  <Stack screenOptions={{ headerShown: false }} />
                </View>
              </GoalsProvider>
            </AlertNoticeProvider>
          </BudgetsProvider>
        </LoansProvider>
      </CategoriesProvider>
    </AccountsProvider>
  );
}
