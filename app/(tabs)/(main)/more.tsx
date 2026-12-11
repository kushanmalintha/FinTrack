import { MaterialCommunityIcons } from '@expo/vector-icons';
import { useRouter, type Href } from 'expo-router';
import type { ComponentProps } from 'react';
import { View } from 'react-native';

import { AppText } from '@/components/AppText';
import { ListRow } from '@/components/ListRow';
import { Screen } from '@/components/Screen';
import { signOut } from '@/features/auth/actions';
import { spacing, useTheme } from '@/theme';

type IconName = ComponentProps<typeof MaterialCommunityIcons>['name'];

const ENTRIES: { title: string; subtitle: string; icon: IconName; href: Href }[] = [
  {
    title: 'Savings goals',
    subtitle: 'Save towards a target',
    icon: 'piggy-bank-outline',
    href: '/goals',
  },
  {
    title: 'Debts and loans',
    subtitle: 'Money lent and borrowed',
    icon: 'handshake-outline',
    href: '/loans',
  },
  {
    title: 'Recurring bills',
    subtitle: 'Rules and reminders',
    icon: 'calendar-sync-outline',
    href: '/recurring',
  },
  {
    title: 'Categories',
    subtitle: 'Manage your categories',
    icon: 'tag-multiple-outline',
    href: '/categories',
  },
  {
    title: 'Settings',
    subtitle: 'Budget period and currency',
    icon: 'cog-outline',
    href: '/settings',
  },
];

/** Everything that is not in the bottom bar (NFR-009). */
export default function MoreScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  return (
    <Screen>
      <AppText variant="title">More</AppText>
      <View style={{ gap: spacing.sm }}>
        {ENTRIES.map((e) => (
          <ListRow
            key={e.title}
            title={e.title}
            subtitle={e.subtitle}
            left={<MaterialCommunityIcons name={e.icon} size={24} color={colors.textSecondary} />}
            onPress={() => router.push(e.href)}
          />
        ))}
      </View>
      <ListRow
        title="Sign out"
        left={<MaterialCommunityIcons name="logout" size={24} color={colors.danger} />}
        onPress={() => void signOut()}
      />
    </Screen>
  );
}
