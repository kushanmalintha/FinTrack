import { MaterialCommunityIcons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import type { ComponentProps } from 'react';

import { MIN_TOUCH_TARGET, useTheme, type ThemeColors } from '@/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

function tab(colors: ThemeColors, title: string, icon: IconName, iconOutline: IconName) {
  return {
    title,
    tabBarIcon: ({ focused }: { focused: boolean }) => (
      <MaterialCommunityIcons
        name={focused ? icon : iconOutline}
        size={24}
        color={focused ? colors.primary : colors.textSecondary}
      />
    ),
  };
}

/** The bottom bar: the five main areas, one tap away (NFR-009). Everything else is pushed on top. */
export default function MainTabsLayout() {
  const { colors } = useTheme();
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        animation: 'shift',
        // The navigator's default theme is light grey, which shows behind the screens while they slide.
        sceneStyle: { backgroundColor: colors.background },
        freezeOnBlur: true,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarStyle: {
          backgroundColor: colors.background,
          borderTopColor: colors.border,
          minHeight: MIN_TOUCH_TARGET + 8,
        },
        tabBarLabelStyle: { fontSize: 12, fontWeight: '600' },
      }}
    >
      <Tabs.Screen name="index" options={tab(colors, 'Home', 'home', 'home-outline')} />
      <Tabs.Screen
        name="transactions/index"
        options={tab(colors, 'Transactions', 'swap-horizontal-bold', 'swap-horizontal')}
      />
      <Tabs.Screen
        name="budgets/index"
        options={tab(colors, 'Budgets', 'wallet', 'wallet-outline')}
      />
      <Tabs.Screen
        name="reports/index"
        options={tab(colors, 'Reports', 'chart-box', 'chart-box-outline')}
      />
      <Tabs.Screen
        name="more"
        options={tab(colors, 'More', 'dots-horizontal-circle', 'dots-horizontal')}
      />
    </Tabs>
  );
}
