import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { chart, PlayerRow } from '@/data/sample';
import { levelName, reliability, reliabilityLabel } from '@/lib/levels';
import { colors, fonts, space } from '@/theme/tokens';
import { Avatar, Button, Display, Hairline, Label, Muted, Txt } from './kit';
import { LevelChart } from './LevelChart';

const sideText = { right: 'Right · drive', left: 'Left · revés', both: 'Both' } as const;

export function ProfileView({ p, own }: { p: PlayerRow; own?: boolean }) {
  const top = useSafeAreaInsets().top;
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 12, paddingBottom: 40 }}>
      {!own && <Pressable onPress={() => router.back()} style={{ paddingHorizontal: space.screen, paddingVertical: 6 }}><Txt style={{ fontSize: 22 }}>‹</Txt></Pressable>}
      <View style={{ flexDirection: 'row', gap: 14, alignItems: 'center', paddingHorizontal: space.screen }}>
        <Avatar initials={p.initials} color={colors.cyan} size={64} />
        <View style={{ flex: 1 }}>
          <Display style={{ fontSize: 24 }}>{p.name}</Display>
          <Muted>{p.city} · Since {p.since}</Muted>
          {!own && <Txt style={{ fontSize: 12, color: colors.lime }}>In Tuesday Night Crew with you</Txt>}
        </View>
      </View>
      <View style={{ flexDirection: 'row', marginHorizontal: space.screen, marginTop: 16, paddingVertical: 12, backgroundColor: colors.surface, borderRadius: 16 }}>
        {[[p.matches, 'Matches'], [p.crews, 'Crews'], [p.followers, 'Followers'], [p.following, 'Following']].map(([v, l]) => (
          <View key={String(l)} style={{ flex: 1, alignItems: 'center' }}><Display>{String(v ?? 0)}</Display><Muted style={{ fontSize: 12 }}>{l}</Muted></View>
        ))}
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginHorizontal: space.screen, marginTop: 14 }}>
        {own ? <><Button title="Edit profile" kind="secondary" style={{ flex: 1 }} /><Button title="My QR" kind="secondary" style={{ flex: 1 }} /></>
             : <><Button title="Follow" style={{ flex: 1 }} /><Button title="Message" kind="secondary" style={{ flex: 1 }} /></>}
      </View>

      <View style={{ marginHorizontal: space.screen, marginTop: 18, padding: 16, borderRadius: 16, borderWidth: 1, borderColor: 'rgba(212,255,58,0.45)' }}>
        <Label>Level</Label>
        <View style={{ flexDirection: 'row', alignItems: 'baseline', gap: 8 }}>
          <Txt style={{ fontFamily: fonts.display, fontSize: 40, lineHeight: 46, color: colors.lime }}>{p.level.toFixed(2)}</Txt>
        </View>
        <Muted>{levelName(p.level)}</Muted>
        <View style={{ marginTop: 12, padding: 12, borderRadius: 12, backgroundColor: 'rgba(77,243,255,0.06)' }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Muted style={{ fontSize: 12 }}>Level reliability</Muted><Txt style={{ fontFamily: fonts.bodyBold, fontSize: 12 }}>{reliability(p.rd)}%</Txt></View>
          <View style={{ height: 6, borderRadius: 3, backgroundColor: 'rgba(143,166,191,0.2)', marginTop: 6 }}><View style={{ width: `${reliability(p.rd)}%`, height: 6, borderRadius: 3, backgroundColor: colors.cyan }} /></View>
          <Muted style={{ fontSize: 11, marginTop: 4 }}>{reliabilityLabel(p.matches)} · rises with every match played</Muted>
        </View>
        <LevelChart points={chart} />
        <Pressable onPress={() => router.push('/levels')}><Txt style={{ color: colors.cyan, fontSize: 13 }}>How levels work</Txt></Pressable>
      </View>

      <View style={{ flexDirection: 'row', marginHorizontal: space.screen, marginTop: 12 }}>
        <Hairline style={{ position: 'absolute', top: 0, left: 0, right: 0 }} />
        {[['Hand', p.hand === 'left' ? 'Left' : 'Right'], ['Side', sideText[p.side ?? 'both']]].map(([l, v]) => (
          <View key={l} style={{ flex: 1, paddingVertical: 12 }}><Label>{l}</Label><Txt style={{ fontFamily: fonts.bodyBold, fontSize: 15 }}>{v}</Txt></View>
        ))}
        <Hairline style={{ position: 'absolute', bottom: 0, left: 0, right: 0 }} />
      </View>
    </ScrollView>
  );
}
