import { Stack } from 'expo-router';

import { AccountsProvider } from '@/features/accounts/accounts-context';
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
        <Seeder />
        <Stack screenOptions={{ headerShown: false }} />
      </CategoriesProvider>
    </AccountsProvider>
  );
}
