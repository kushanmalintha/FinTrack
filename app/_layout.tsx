import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/Button';
import { CenteredMessage } from '@/components/CenteredMessage';
import { OfflineBanner } from '@/components/OfflineBanner';
import { AuthProvider, useAuth } from '@/features/auth/auth-context';
import { signOut } from '@/features/auth/actions';
import { ProfileProvider, useProfile } from '@/features/auth/profile-context';
import { useTheme } from '@/theme';

/** Chooses which route group the user sees: auth, onboarding or the app (ARCHITECTURE: App launch). */
function Routes() {
  const { colors } = useTheme();
  const auth = useAuth();
  const profile = useProfile();

  if (auth.status === 'loading') {
    return <CenteredMessage loading />;
  }

  const signedOut = auth.status === 'signedOut';
  const signedIn = auth.status === 'signedIn';

  if (signedIn && (profile.status === 'idle' || profile.status === 'loading')) {
    return <CenteredMessage loading />;
  }

  if (signedIn && profile.status === 'error') {
    return (
      <CenteredMessage
        title="Could not load your profile"
        message="Check your connection and try again."
      >
        <Button title="Try again" onPress={profile.retry} />
        <Button title="Sign out" variant="text" onPress={() => void signOut()} />
      </CenteredMessage>
    );
  }

  return (
    <Stack
      screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}
    >
      <Stack.Protected guard={signedOut}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && profile.status === 'missing'}>
        <Stack.Screen name="(onboarding)" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && profile.status === 'ready'}>
        <Stack.Screen name="(tabs)" />
      </Stack.Protected>
    </Stack>
  );
}

function Frame() {
  const theme = useTheme();
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, paddingTop: insets.top, backgroundColor: theme.colors.background }}>
      <StatusBar style={theme.name === 'dark' ? 'light' : 'dark'} />
      <OfflineBanner />
      <Routes />
    </View>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <ProfileProvider>
        <Frame />
      </ProfileProvider>
    </AuthProvider>
  );
}
