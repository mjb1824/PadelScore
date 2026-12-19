import { useFonts } from 'expo-font';
import { Redirect, Stack, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { Inter_400Regular, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import { colors } from '@/theme/tokens';
import { SessionProvider, useSession } from '@/lib/session';

export { ErrorBoundary } from 'expo-router';
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({ SpaceGrotesk_700Bold, Inter_400Regular, Inter_600SemiBold, JetBrainsMono_500Medium });
  useEffect(() => { if (error) throw error; }, [error]);
  useEffect(() => { if (loaded) SplashScreen.hideAsync(); }, [loaded]);
  if (!loaded) return null;
  return (
    <SessionProvider>
      <Gate />
      <StatusBar style="light" />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.bg } }}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="score" options={{ presentation: 'modal' }} />
        <Stack.Screen name="result" options={{ presentation: 'modal' }} />
      </Stack>
    </SessionProvider>
  );
}

function Gate() {
  const { session, ready, hasProfile, demo } = useSession();
  const seg = useSegments()[0] as string | undefined;
  if (!ready || demo) return null;
  // A confirm link (/c/<code>) and the password reset page open before sign-in.
  if (!session && seg !== 'sign-in' && seg !== 'c' && seg !== 'reset') return <Redirect href="/sign-in" />;
  if (session && hasProfile === false && seg !== 'onboarding') return <Redirect href="/onboarding" />;
  return null;
}
