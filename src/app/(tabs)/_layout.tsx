import { Tabs, router } from 'expo-router';
import { ColorValue, Pressable, View } from 'react-native';
import Svg, { Circle, Path } from 'react-native-svg';
import { useEffect } from 'react';
import * as live from '@/data/live';
import { sampleMatches } from '@/data/sampleViews';
import { setHomeDot, useHomeDot, useSession } from '@/lib/session';
import { colors, tabBar } from '@/theme/tokens';

const icon = (d: React.ReactNode) => ({ color }: { color: ColorValue }) => (
  <Svg width={24} height={24} viewBox="0 0 24 24" fill="none" stroke={color as string} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round">{d}</Svg>
);

export default function TabsLayout() {
  // A dot on Home instead of an Alerts tab: matches to confirm, or disputes to settle.
  const dot = useHomeDot();
  const { session, demo } = useSession();
  useEffect(() => {
    if (demo) return setHomeDot(sampleMatches().pending.filter((m) => m.waitingForMe).length);
    if (!session) return setHomeDot(0);
    const check = () => live.countWaiting().then(setHomeDot).catch(() => {});
    check();
    const t = setInterval(check, 120_000);
    return () => clearInterval(t);
  }, [session, demo]);
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Tabs
        screenOptions={{
          headerShown: false,
          tabBarActiveTintColor: colors.lime,
          tabBarInactiveTintColor: colors.muted,
          tabBarStyle: { backgroundColor: colors.bg, borderTopColor: colors.hairline, height: tabBar.height, paddingTop: 8 },
          tabBarLabelStyle: { fontSize: 11 },
          sceneStyle: { backgroundColor: colors.bg },
        }}
      >
        <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color }) => (
          <View>
            {icon(<Path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z" />)({ color })}
            {dot > 0 && <View accessibilityLabel={`${dot} waiting for you`} style={{ position: 'absolute', top: -1, right: -3, width: 9, height: 9, borderRadius: 5, backgroundColor: colors.lime, borderWidth: 1.5, borderColor: colors.bg }} />}
          </View>
        ) }} />
        <Tabs.Screen name="crew" options={{ title: 'Crew', tabBarIcon: icon(<><Circle cx={9} cy={8} r={3.5} /><Circle cx={17} cy={9} r={2.5} /><Path d="M3 20c0-3.5 3-5.5 6-5.5s6 2 6 5.5M15 14.5c3 0 6 1.5 6 4.5" /></>) }} />
        <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: icon(<><Circle cx={12} cy={8} r={4} /><Path d="M4 21c0-4 4-6 8-6s8 2 8 6" /></>) }} />
      </Tabs>
      {/* Floats over the three tabs, so it isn't one of them. Only the button takes touches. */}
      <Pressable accessibilityRole="button" accessibilityLabel="Enter a score" onPress={() => router.push('/score')}
        style={({ pressed }) => ({
          position: 'absolute', bottom: tabBar.height + tabBar.fabGap, alignSelf: 'center',
          width: tabBar.fabSize, height: tabBar.fabSize, borderRadius: tabBar.fabSize / 2,
          backgroundColor: colors.lime, alignItems: 'center', justifyContent: 'center',
          boxShadow: `0px 6px 20px ${colors.shadow}`, opacity: pressed ? 0.8 : 1,
        })}>
        <Svg width={26} height={26} viewBox="0 0 24 24" stroke={colors.onLime} strokeWidth={2.4} strokeLinecap="round"><Path d="M12 5v14M5 12h14" /></Svg>
      </Pressable>
    </View>
  );
}
