import { Stack } from 'expo-router';
import { View } from 'react-native';

import { AccountsProvider } from '@/features/accounts/accounts-context';
import { AlertNoticeProvider } from '@/features/budgets/alert-notice';
import { BudgetsProvider } from '@/features/budgets/budgets-context';
import { GoalsProvider } from '@/features/goals/goals-context';
import { RecurringProvider } from '@/features/recurring/recurring-context';
import { useRecurringCatchUp } from '@/features/recurring/use-recurring-catch-up';
import { useReminderSync } from '@/features/recurring/use-reminder-sync';
import { LoansProvider } from '@/features/loans/loans-context';
import { CategoriesProvider } from '@/features/categories/categories-context';
import { useSeedDefaultCategories } from '@/features/categories/use-seed-default-categories';

function Seeder() {
  useSeedDefaultCategories();
  return null;
}

// Creates missed recurring occurrences on launch and foreground (FR-071), then keeps reminders
// in step with the rules (FR-072). It needs the budgets and categories listeners, so it sits inside.
function RecurringRunner() {
  useRecurringCatchUp();
  useReminderSync();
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
                <RecurringProvider>
                  <Seeder />
                  <RecurringRunner />
                  <View style={{ flex: 1 }}>
                    <Stack screenOptions={{ headerShown: false }} />
                  </View>
                </RecurringProvider>
              </GoalsProvider>
            </AlertNoticeProvider>
          </BudgetsProvider>
        </LoansProvider>
      </CategoriesProvider>
    </AccountsProvider>
  );
}
