import { Stack } from 'expo-router';

// M1 has a single home screen. The tab bar (transactions, budgets, goals, reports) arrives with
// the milestones that build those screens.
export default function TabsLayout() {
  return <Stack screenOptions={{ headerShown: false }} />;
}
