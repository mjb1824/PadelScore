import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { players } from '@/data/sample';
import { rateMatch } from '@/lib/rating';
import { checkMatch, checkSet, SetScore } from '@/lib/score';
import { colors, fonts, space } from '@/theme/tokens';
import { Avatar, Button, delta, Display, Label, Muted, Txt } from '@/ui/kit';

type Cell = { set: number; side: 'a' | 'b' };
const team = (ids: string[], color: string, title: string) => (
  <View style={{ flex: 1, backgroundColor: colors.surface, borderLeftWidth: 3, borderLeftColor: color, borderRadius: 14, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, padding: 12, gap: 8 }}>
    <Label color={color}>{title}</Label>
    {ids.map((id) => (
      <View key={id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <Avatar initials={players[id].initials} color={color} />
        <View><Txt style={{ fontFamily: fonts.bodyBold, fontSize: 13 }}>{id === 'me' ? 'You' : players[id].name}</Txt><Muted style={{ fontSize: 12 }}>{players[id].level.toFixed(2)}</Muted></View>
      </View>
    ))}
  </View>
);

export default function EnterScore() {
  const top = useSafeAreaInsets().top;
  const [vals, setVals] = useState<string[][]>([['', ''], ['', ''], ['', '']]);
  const [cur, setCur] = useState<Cell>({ set: 0, side: 'a' });
  const [stb, setStb] = useState(true);
  const [friendly, setFriendly] = useState(false);

  const sets: SetScore[] = useMemo(() => vals.map((v, i) => ({ a: v[0] === '' ? NaN : +v[0], b: v[1] === '' ? NaN : +v[1], superTiebreak: i === 2 && stb })), [vals, stb]);
  const filled = sets.filter((s, i) => !(isNaN(s.a) && isNaN(s.b)) || i < 2);
  const setErr = sets.map((s, i) => (!isNaN(s.a) && !isNaN(s.b) ? (checkSet(s).ok ? null : `Set ${i + 1}`) : null));
  const firstErr = sets.findIndex((s) => !isNaN(s.a) && !isNaN(s.b) && !checkSet(s).ok);
  const two = sets.slice(0, 2).every((s) => checkSet(s).ok);
  const needThird = two && checkSet(sets[0]).ok && (checkSet(sets[0]) as any).winner !== (checkSet(sets[1]) as any).winner;
  const used = needThird ? sets : sets.slice(0, 2);
  const match = checkMatch(used);
  const ids = { a: ['me', 'yoni'], b: ['amit', 'noa'] };
  const preview = match.ok ? rateMatch({
    teamA: [players.me, players.yoni], teamB: [players.amit, { ...players.noa }], sets: used, friendly,
  }, match.winner === 'a') : null;

  const press = (k: string) => {
    setVals((v) => {
      const n = v.map((r) => [...r]);
      const cell = n[cur.set][cur.side === 'a' ? 0 : 1];
      if (k === 'del') n[cur.set][cur.side === 'a' ? 0 : 1] = cell.slice(0, -1);
      else {
        n[cur.set][cur.side === 'a' ? 0 : 1] = (cell + k).slice(0, 2);
        const next: Cell = cur.side === 'a' ? { set: cur.set, side: 'b' } : { set: Math.min(2, cur.set + 1), side: 'a' };
        const max = cur.set === 2 && stb ? 2 : 1;
        if ((cell + k).length >= max) setCur(next);
      }
      return n;
    });
  };

  const box = (i: number, side: 'a' | 'b') => {
    const v = vals[i][side === 'a' ? 0 : 1];
    const s = sets[i]; const done = !isNaN(s.a) && !isNaN(s.b);
    const ok = done && checkSet(s).ok; const won = ok && (side === 'a' ? s.a > s.b : s.b > s.a);
    const focus = cur.set === i && cur.side === side;
    const color = side === 'a' ? colors.lime : colors.cyan;
    const bad = done && !ok;
    return (
      <Pressable key={side + i} onPress={() => setCur({ set: i, side })}
        style={{ flex: 1, height: 56, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: bad ? 'rgba(255,159,90,0.10)' : colors.surface,
          borderWidth: 1.5, borderColor: bad ? colors.loss : focus ? colors.text : won ? color : 'rgba(143,166,191,0.25)', opacity: i === 2 && !needThird ? 0.35 : 1 }}>
        <Txt style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: bad ? colors.loss : v ? color : colors.muted }}>{v}</Txt>
      </Pressable>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView contentContainerStyle={{ paddingTop: top + 12, paddingHorizontal: space.screen, paddingBottom: 20 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Display style={{ fontSize: 24 }}>Enter score</Display>
          <Pressable onPress={() => router.back()} hitSlop={12}><Txt style={{ fontSize: 22 }}>✕</Txt></Pressable>
        </View>
        <Muted>Today 20:30 · Padel Israel TAU <Txt style={{ color: colors.cyan, fontSize: 13 }}>Change</Txt></Muted>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>{team(ids.a, colors.lime, 'Your team')}{team(ids.b, colors.cyan, 'Opponents')}</View>
        <Muted style={{ fontSize: 12, marginTop: 6 }}>Same four as last time. Tap a player to swap, or add someone who isn't on the app.</Muted>

        <View style={{ flexDirection: 'row', marginTop: 18, gap: 8, alignItems: 'center' }}>
          <View style={{ width: 52 }} />
          {['Set 1', 'Set 2', stb ? 'Tie-break' : 'Set 3'].map((t) => <Muted key={t} style={{ flex: 1, textAlign: 'center', fontSize: 12 }}>{t}</Muted>)}
        </View>
        {(['a', 'b'] as const).map((side) => (
          <View key={side} style={{ flexDirection: 'row', marginTop: 8, gap: 8, alignItems: 'center' }}>
            <Txt style={{ width: 52, fontFamily: fonts.bodyBold, fontSize: 13 }}>{side === 'a' ? 'You' : 'Opp.'}</Txt>
            {[0, 1, 2].map((i) => box(i, side))}
          </View>
        ))}
        {needThird && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 12 }}>
            <Muted>One set each, so set 3 is:</Muted>
            {[['Full set', false], ['Super tie-break', true]].map(([l, v]) => (
              <Pressable key={String(l)} onPress={() => setStb(v as boolean)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: stb === v ? colors.cyan : 'transparent', borderWidth: 1, borderColor: 'rgba(143,166,191,0.35)' }}>
                <Txt style={{ fontSize: 12, color: stb === v ? colors.bg : colors.text }}>{String(l)}</Txt>
              </Pressable>
            ))}
          </View>
        )}
        {firstErr >= 0 && (
          <View style={{ marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: 'rgba(255,159,90,0.10)' }}>
            <Txt style={{ color: colors.loss }}>{(checkMatch(sets.slice(0, firstErr + 1).map((s, i) => i < firstErr ? { a: 6, b: 0 } : s)) as any).message ?? ''}</Txt>
          </View>
        )}
        {match.ok && preview && (
          <View style={{ marginTop: 14, padding: 14, borderRadius: 14, backgroundColor: colors.surface }}>
            <Display style={{ color: match.winner === 'a' ? colors.lime : colors.cyan }}>{match.winner === 'a' ? 'You won' : 'You lost'} {match.winner === 'a' ? `${match.setsA}–${match.setsB}` : `${match.setsA}–${match.setsB}`}</Display>
            <Muted style={{ marginTop: 4 }}>
              {friendly ? 'Friendly: levels stay the same.' : `Your level once confirmed: ${preview.a[0].before.toFixed(2)} → ${preview.a[0].after.toFixed(2)} (${delta(preview.a[0].delta)}). Your chance was ${Math.round(preview.expectedA * 100)}%.`}
            </Muted>
          </View>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <Txt>Friendly <Muted style={{ fontSize: 12 }}>· doesn't change levels</Muted></Txt>
          <Switch value={friendly} onValueChange={setFriendly} trackColor={{ true: colors.lime, false: colors.surfaceRaised }} />
        </View>
        <Button title={match.ok ? 'Send to opponents' : firstErr >= 0 ? `Fix set ${firstErr + 1} to send` : 'Enter the score'} disabled={!match.ok} style={{ marginTop: 14, height: 52 }} onPress={() => router.back()} />
        {match.ok && <Muted style={{ textAlign: 'center', fontSize: 12, marginTop: 6 }}>Counts when Amit or Noa confirms, or after 24 h with no reply.</Muted>}
      </ScrollView>
      <View style={{ borderTopWidth: 1, borderTopColor: colors.hairline, padding: 12, paddingBottom: 24, flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
        {['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'].map((k) => (
          <Pressable key={k} onPress={() => press(k)} style={{ width: '23%', flexGrow: 1, height: 46, borderRadius: 10, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
            <Txt style={{ fontFamily: fonts.display, fontSize: 22, lineHeight: 28 }}>{k}</Txt>
          </Pressable>
        ))}
        <Pressable onPress={() => press('del')} style={{ width: '48%', flexGrow: 2, height: 46, borderRadius: 10, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}><Muted>Delete</Muted></Pressable>
      </View>
    </View>
  );
}
