import { useFonts } from 'expo-font';
import { Redirect, Stack, usePathname, useSegments } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { SpaceGrotesk_700Bold } from '@expo-google-fonts/space-grotesk';
import { Inter_400Regular, Inter_600SemiBold } from '@expo-google-fonts/inter';
import { JetBrainsMono_500Medium } from '@expo-google-fonts/jetbrains-mono';
import { colors } from '@/theme/tokens';
import { SessionProvider, setNextPath, useSession } from '@/lib/session';

export { ErrorBoundary } from 'expo-router';
SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({ SpaceGrotesk_700Bold, Inter_400Regular, Inter_600SemiBold, JetBrainsMono_500Medium });
  // If the fonts can't load, the app still opens, in the system font.
  const ready = loaded || !!error;
  useEffect(() => { if (ready) SplashScreen.hideAsync(); }, [ready]);
  if (!ready) return null;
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
  const path = usePathname();
  const isLink = seg === 'c' || seg === 'j';
  const needsSetup = !!session && hasProfile === false;
  // Signed up earlier but never finished setup, and now opened a shared link: come back to it afterwards.
  useEffect(() => { if (needsSetup && isLink) setNextPath(path); }, [needsSetup, isLink, path]);
  if (!ready || demo) return null;
  // Shared links (/c/<code> confirms, /j/<code> joins a crew) and the password reset page open before sign-in.
  if (!session && seg !== 'sign-in' && !isLink && seg !== 'reset') return <Redirect href="/sign-in" />;
  if (needsSetup && seg !== 'onboarding') return <Redirect href="/onboarding" />;
  return null;
}
