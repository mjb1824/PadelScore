import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { chart, crew, pending, players, recent, teamNames } from '@/data/sample';
import { levelName, reliability } from '@/lib/levels';
import { colors, fonts, space } from '@/theme/tokens';
import { Avatar, Button, Card, delta, Hairline, Label, Muted, SectionTitle, Txt } from '@/ui/kit';
import { LevelChart } from '@/ui/LevelChart';
import { ScoreLines } from '@/ui/ScoreLines';

export default function Home() {
  const me = players.me;
  const top = useSafeAreaInsets().top;
  const myRank = crew.ranking.findIndex((r) => r.id === 'me');
  const above = crew.ranking[myRank - 1];
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 12, paddingBottom: 40 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.screen }}>
        <Txt style={{ fontFamily: fonts.display, fontSize: 22, letterSpacing: 0.5 }}>PADEL SCORE <Txt style={{ fontFamily: fonts.display, fontSize: 22, color: colors.cyan }}>//</Txt> IL</Txt>
      </View>

      <View style={{ paddingHorizontal: space.screen, marginTop: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Avatar initials={me.initials} color={colors.lime} size={32} />
          <Txt style={{ color: colors.body }}>Hi Marco</Txt>
        </View>
        <View style={{ marginTop: 14 }}><Label>Your level</Label></View>
        <Pressable onPress={() => router.push('/levels')} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
          <Txt style={{ fontFamily: fonts.display, fontSize: 56, lineHeight: 62, color: colors.lime }}>{me.level.toFixed(2)}</Txt>
          <Txt style={{ color: colors.lime, fontSize: 15 }}>▲ 0.08</Txt>
        </Pressable>
        <Txt><Txt style={{ fontFamily: fonts.bodyBold }}>{levelName(me.level)}</Txt><Txt style={{ color: colors.muted }}> · Level reliability {reliability(me.rd)}%</Txt></Txt>
      </View>

      <View style={{ paddingHorizontal: space.screen, marginTop: 22 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Label>Last 5 matches</Label>
          <Pressable onPress={() => router.push('/levels')}><Txt style={{ color: colors.cyan, fontSize: 13 }}>How levels work</Txt></Pressable>
        </View>
        <LevelChart points={chart} />
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
          <Muted style={{ fontSize: 12 }}>Next: <Txt style={{ fontSize: 12 }}>Competition</Txt> at 5.0</Muted>
          <Muted style={{ fontSize: 12 }}>{(5 - me.level).toFixed(2)} to go</Muted>
        </View>
        <View style={{ height: 3, borderRadius: 2, backgroundColor: 'rgba(143,166,191,0.2)', marginTop: 6 }}>
          <View style={{ width: `${((me.level - 4) / 1) * 100}%`, height: 3, borderRadius: 2, backgroundColor: colors.lime }} />
        </View>
      </View>

      <View style={{ paddingHorizontal: space.screen, marginTop: 24 }}>
        <Button title="+ Enter a score" onPress={() => router.push('/score')} style={{ height: 52 }} />
      </View>

      <SectionTitle title="Waiting for you" />
      <Card>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Muted style={{ fontSize: 12 }}>{pending.when} · by {pending.by}</Muted>
          <Muted style={{ fontSize: 12 }}>Auto in {pending.autoIn}</Muted>
        </View>
        <View style={{ marginTop: 10 }}><ScoreLines top={teamNames(pending.us)} bottom={teamNames(pending.them)} sets={pending.sets} size={18} /></View>
        <Muted style={{ marginTop: 10 }}>If confirmed: 4.12 → 4.07 <Txt style={{ color: colors.loss, fontSize: 13 }}>−0.05</Txt></Muted>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
          <Button title="Confirm" style={{ flex: 1 }} onPress={() => router.push('/result')} />
          <Button title="Wrong score" kind="secondary" style={{ flex: 1 }} />
        </View>
      </Card>

      <SectionTitle title="Recent games" action="See all" />
      <View style={{ paddingHorizontal: space.screen }}>
        {recent.map((m) => (
          <View key={m.id}>
            <Hairline />
            <View style={{ paddingVertical: 14 }}>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                <Muted style={{ fontSize: 12 }}>{m.date} · {m.club}</Muted>
                <Txt style={{ fontSize: 12, fontFamily: fonts.bodyBold, color: m.won ? colors.lime : colors.loss }}>{m.won ? 'Won' : 'Lost'} {delta(m.delta)}</Txt>
              </View>
              <ScoreLines top={teamNames(m.us)} bottom={teamNames(m.them)} sets={m.sets} />
            </View>
          </View>
        ))}
      </View>

      <SectionTitle title={crew.name} action="Open" onAction={() => router.push('/crew')} />
      <View style={{ marginHorizontal: space.screen }}>
        <Hairline />
        <View style={{ flexDirection: 'row', paddingVertical: 14 }}>
          {[[`#${myRank + 1}`, crew.month], [String(crew.ranking[myRank].points), 'points'], [String(above.points - crew.ranking[myRank].points), `behind ${players[above.id].name.split(' ')[0]} (#${myRank})`]].map(([v, l], i) => (
            <View key={i} style={{ flex: 1 }}>
              <Txt style={{ fontFamily: fonts.display, fontSize: 20, color: i === 2 ? colors.lime : colors.text }}>{v}</Txt>
              <Muted style={{ fontSize: 12 }}>{l}</Muted>
            </View>
          ))}
        </View>
        <Hairline />
      </View>
    </ScrollView>
  );
}
