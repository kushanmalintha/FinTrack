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
import { useTheme } from '@/theme';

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

// The five main areas live in the (main) tab bar. Every other screen is pushed on top of it with
// a header that holds the back control (NFR-009). Each screen shows its own title in its body,
// so the header title is empty. The root layout already pads the status bar, so the header
// does not add the top inset a second time.
function AppStack() {
  const { colors } = useTheme();
  return (
    <Stack
      screenOptions={{
        headerShown: true,
        animation: 'slide_from_right',
        title: '',
        headerTitle: '',
        headerShadowVisible: false,
        // Read by the native header at runtime but missing from the published types.
        ...({ headerTopInsetEnabled: false } as object),
        headerTintColor: colors.primary,
        headerStyle: { backgroundColor: colors.background },
        contentStyle: { backgroundColor: colors.background },
      }}
    >
      <Stack.Screen name="(main)" options={{ headerShown: false, animation: 'fade' }} />
    </Stack>
  );
}

// One shared listener per collection, started once the user is inside the app.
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
                    <AppStack />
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
