import { router } from 'expo-router';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { crew, players } from '@/data/sample';
import { colors, fonts, space } from '@/theme/tokens';
import { Avatar, Button, Card, Display, Label, Muted, SectionTitle, Txt } from '@/ui/kit';

export default function Crew() {
  const top = useSafeAreaInsets().top;
  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 12, paddingBottom: 40 }}>
      <View style={{ paddingHorizontal: space.screen }}>
        <Label color={colors.cyan}>Crew</Label>
        <Display style={{ fontSize: 26, marginTop: 2 }}>{crew.name} ▾</Display>
        <Muted style={{ marginTop: 4 }}>{crew.ranking.length} players · {crew.club} · {crew.streakWeeks}-week streak</Muted>
      </View>

      <SectionTitle title="This week" />
      <Card style={{ flexDirection: 'row', alignItems: 'center' }}>
        <View style={{ flex: 1 }}>
          <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 15 }}>{crew.thisWeek.when} · {crew.thisWeek.club}</Txt>
          <Muted style={{ fontSize: 12 }}>Booked by {crew.thisWeek.bookedBy} · {crew.thisWeek.inCount} of 4 in · <Txt style={{ fontSize: 12, color: colors.lime }}>Great fit</Txt></Muted>
        </View>
        <Button title="I'm in" />
      </Card>

      <SectionTitle title={`${crew.month} ranking`} />
      <Muted style={{ paddingHorizontal: space.screen, fontSize: 12, marginBottom: 8 }}>
        Win = opponents' level × 10, more the less likely the win. Your best 8 matches count, plus 1 point per match played (max 10). {crew.daysLeft} days left.
      </Muted>
      {crew.ranking.map((r, i) => {
        const p = players[r.id]; const me = r.id === 'me';
        return (
          <Pressable key={r.id} onPress={() => !me && router.push({ pathname: '/player/[id]', params: { id: r.id } })}
            style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: space.screen,
              backgroundColor: me ? 'rgba(212,255,58,0.06)' : 'transparent', borderLeftWidth: me ? 3 : 0, borderLeftColor: colors.lime }}>
            <View style={{ width: 22, alignItems: 'center' }}>
              <Txt style={{ fontFamily: fonts.display, fontSize: 18, color: me ? colors.lime : colors.text }}>{i + 1}</Txt>
              {r.move ? <Txt style={{ fontSize: 10, color: r.move > 0 ? colors.lime : colors.loss }}>{r.move > 0 ? '▲' : '▼'}{Math.abs(r.move)}</Txt> : null}
            </View>
            <Avatar initials={p.initials} color={me ? colors.lime : 'rgba(143,166,191,0.35)'} />
            <View style={{ flex: 1 }}>
              <Txt style={{ fontFamily: fonts.bodyBold }}>{me ? 'You' : p.name}</Txt>
              <Muted style={{ fontSize: 12 }}>Level {p.level.toFixed(2)} · {r.matches} matches</Muted>
            </View>
            <Txt style={{ fontFamily: fonts.display, fontSize: 20, color: me ? colors.lime : colors.text }}>{r.points}</Txt>
          </Pressable>
        );
      })}

      <Card style={{ marginTop: 24 }}>
        <Txt style={{ fontFamily: fonts.bodyBold }}>Grow the crew</Txt>
        <Muted style={{ fontSize: 12 }}>Friends join in one tap and land in this crew. No password.</Muted>
        <Button title="Share to WhatsApp" style={{ marginTop: 12, backgroundColor: colors.whatsapp }} />
      </Card>
    </ScrollView>
  );
}
