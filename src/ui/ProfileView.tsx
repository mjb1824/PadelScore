import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ChartPoint, Profile } from '@/data/models';
import { levelName, reliability, reliabilityLabel } from '@/lib/levels';
import { colors, fonts, space, tabBar } from '@/theme/tokens';
import { goBack } from './goBack';
import { Avatar, Button, Display, Hairline, Label, Muted, Txt } from './kit';
import { LevelChart } from './LevelChart';

const sideText = { right: 'Right · drive', left: 'Left · revés', both: 'Both' } as const;

export function ProfileView({ p, chart, own, demo, onFollow, onSignOut }: {
  p: Profile; chart: ChartPoint[]; own?: boolean; demo?: boolean; onFollow?: () => void; onSignOut?: () => void;
}) {
  const top = useSafeAreaInsets().top;
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 12, paddingBottom: own ? tabBar.scrollEnd : 40 }}>
      {!own && <Pressable onPress={goBack} style={{ paddingHorizontal: space.screen, paddingVertical: 6 }}><Txt style={{ fontSize: 22 }}>‹</Txt></Pressable>}
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingHorizontal: space.screen }}>
        <Avatar initials={p.initials} color={colors.cyan} size={64} />
        <View style={{ flex: 1 }}>
          <Display style={{ fontSize: 24 }}>{p.name}</Display>
          {p.since ? <Muted>Since {p.since}</Muted> : null}
          {!own && p.sharedCrew ? <Txt style={{ fontSize: 12, color: colors.lime }}>In {p.sharedCrew} with you</Txt> : null}
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginHorizontal: space.screen, marginTop: 16, paddingVertical: 12, backgroundColor: colors.surface, borderRadius: 16 }}>
        {[[p.matches, 'Matches'], [p.crews, 'Crews'], [p.followers, 'Followers'], [p.following, 'Following']].map(([v, l]) => (
          <View key={String(l)} style={{ flex: 1, alignItems: 'center' }}><Display>{String(v ?? 0)}</Display><Muted style={{ fontSize: 12 }}>{l}</Muted></View>
        ))}
      </View>
      {/* Edit profile and My QR on your own profile come back once they work. */}
      {!own && (
        <View style={{ flexDirection: 'row', gap: 10, marginHorizontal: space.screen, marginTop: 14 }}>
          <Button title={p.iFollow ? 'Following' : 'Follow'} kind={p.iFollow ? 'secondary' : 'primary'} style={{ flex: 1 }} onPress={onFollow} />
          {/* Kept on other players' profiles (Marco, 19 Dec); shows in sample data until messaging is built. */}
          {demo && <Button title="Message" kind="secondary" style={{ flex: 1 }} />}
        </View>
      )}

      <View style={{ marginHorizontal: space.screen, marginTop: 18, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: colors.limeOutline }}>
        <Label>Level</Label>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Txt style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 46, color: colors.lime }}>{p.level.toFixed(2)}</Txt>
        </View>
        <Muted>{levelName(p.level)}</Muted>
        <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: colors.cyanTint }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Muted style={{ fontSize: 12 }}>Level reliability</Muted><Txt style={{ fontFamily: fonts.bodyBold, fontSize: 12 }}>{reliability(p.rd)}%</Txt></View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: colors.track, marginTop: 6 }}><View style={{ width: `${reliability(p.rd)}%`, height: 6, borderRadius: 3, backgroundColor: colors.cyan }} /></View>
          <Muted style={{ fontSize: 11, marginTop: 4 }}>{reliabilityLabel(p.matches)} · rises with every match played</Muted>
        </View>
        {chart.length > 1 ? <LevelChart points={chart} /> : <Muted style={{ marginVertical: 10 }}>No confirmed matches yet.</Muted>}
        <Pressable onPress={() => router.push('/levels')}><Txt style={{ color: colors.cyan, fontSize: 13 }}>How levels work</Txt></Pressable>
      </View>

      <View style={{ flexDirection: 'row', marginHorizontal: space.screen, marginTop: 12 }}>
        <Hairline style={{ position: 'absolute', top: 0, left: 0, right: 0 }} />
        {[['Hand', p.hand === 'left' ? 'Left' : p.hand === 'right' ? 'Right' : '–'], ['Side', p.side ? sideText[p.side] : '–']].map(([l, v]) => (
          <View key={l} style={{ flex: 1, paddingVertical: 12 }}><Label>{l}</Label><Txt style={{ fontFamily: fonts.bodyBold, fontSize: 15 }}>{v}</Txt></View>
        ))}
        <Hairline style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }} />
      </View>
      {own && onSignOut && (
        <Pressable onPress={onSignOut} style={{ paddingHorizontal: space.screen, marginTop: 28 }}>
          <Txt style={{ color: colors.cyan }}>{demo ? 'Leave sample data' : 'Sign out'}</Txt>
        </Pressable>
      )}
    </ScrollView>
  );
}
