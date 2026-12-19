import { router } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as live from '@/data/live';
import { initialsOf, shortName } from '@/data/models';
import { players as samplePlayers } from '@/data/sample';
import { useSession } from '@/lib/session';
import { settleMatch, SlotNo, teamsOk } from '@/lib/settle';
import { checkMatch, checkSet, SetScore } from '@/lib/score';
import { colors, fonts, space } from '@/theme/tokens';
import { Avatar, Button, delta, Display, Label, Muted, Txt } from '@/ui/kit';
import { PlayerPicker } from '@/ui/PlayerPicker';

type Cell = { set: number; side: 'a' | 'b' };
type Slot = live.Pick | null;
const nameOf = (p: live.Pick) => ('id' in p ? p.name : p.guestName);
const sp = (id: string): live.Pick => ({ id, name: samplePlayers[id]!.name, level: samplePlayers[id]!.level, rd: samplePlayers[id]!.rd });

function Team({ slots, offset, color, title, onPick }: { slots: Slot[]; offset: number; color: string; title: string; onPick: (i: number) => void }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface, borderLeftWidth: 3, borderLeftColor: color, borderRadius: 14, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, padding: 12, gap: 8 }}>
      <Label color={color}>{title}</Label>
      {slots.map((p, i) => {
        const me = offset + i === 0;
        return (
          <Pressable key={i} disabled={me} onPress={() => onPick(offset + i)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Avatar initials={p ? initialsOf(nameOf(p)) : '+'} color={p ? color : colors.muted} />
            <View style={{ flex: 1 }}>
              <Txt numberOfLines={1} style={{ fontFamily: fonts.bodyBold, fontSize: 13, color: p ? colors.text : colors.muted }}>{me ? 'You' : p ? shortName(nameOf(p)) : 'Add player'}</Txt>
              {p && <Muted style={{ fontSize: 12 }}>{'id' in p ? p.level.toFixed(2) : 'Not on the app'}</Muted>}
            </View>
          </Pressable>
        );
      })}
    </View>
  );
}

export default function EnterScore() {
  const top = useSafeAreaInsets().top;
  const [vals, setVals] = useState<string[][]>([['', ''], ['', ''], ['', '']]);
  const [cur, setCur] = useState<Cell>({ set: 0, side: 'a' });
  const [stb, setStb] = useState(true);
  const [friendly, setFriendly] = useState(false);
  const { demo } = useSession();
  const [slots, setSlots] = useState<Slot[]>([null, null, null, null]);
  const [club, setClub] = useState('');
  const [day, setDay] = useState<0 | 1>(0);
  const [picking, setPicking] = useState<number | null>(null);
  const [sameFour, setSameFour] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState<string | null>(null);

  useEffect(() => {
    if (demo) { setSlots([sp('me'), sp('yoni'), sp('amit'), sp('noa')]); setClub('Padel Israel TAU'); setSameFour(true); return; }
    (async () => {
      const [me, last] = await Promise.all([live.loadMe(), live.lastFour().catch(() => null)]);
      const meP: live.Pick = { id: me.id, name: me.name, level: me.level, rd: me.rd };
      if (last) { setSlots([meP, ...last.players.slice(1)]); setClub(last.club); setSameFour(true); }
      else setSlots([meP, null, null, null]);
    })().catch((e) => setSendErr((e as Error).message));
  }, [demo]);

  const sets: SetScore[] = useMemo(() => vals.map((v, i) => ({ a: v[0] === '' ? NaN : +v[0], b: v[1] === '' ? NaN : +v[1], superTiebreak: i === 2 && stb })), [vals, stb]);
  const filled = sets.filter((s, i) => !(isNaN(s.a) && isNaN(s.b)) || i < 2);
  const setErr = sets.map((s, i) => (!isNaN(s.a) && !isNaN(s.b) ? (checkSet(s).ok ? null : `Set ${i + 1}`) : null));
  const firstErr = sets.findIndex((s) => !isNaN(s.a) && !isNaN(s.b) && !checkSet(s).ok);
  const two = sets.slice(0, 2).every((s) => checkSet(s).ok);
  const needThird = two && checkSet(sets[0]).ok && (checkSet(sets[0]) as any).winner !== (checkSet(sets[1]) as any).winner;
  const used = needThird ? sets : sets.slice(0, 2);
  const match = checkMatch(used);
  const full = slots.every(Boolean);
  const picked = slots.map((p, i) => ({ slot: (i + 1) as SlotNo, playerId: p && 'id' in p ? p.id : null }));
  const teamsValid = full && teamsOk(picked);
  const settled = match.ok && full ? settleMatch({
    playedAt: new Date().toISOString(), createdAt: new Date().toISOString(), kind: friendly ? 'friendly' : 'competitive', sets: used,
    slots: slots.map((p, i) => ({ slot: (i + 1) as SlotNo, playerId: p && 'id' in p ? p.id : null, level: p && 'id' in p ? p.level : 0, rd: p && 'id' in p ? p.rd : 1, confirmed: i === 0 })),
  }) : null;
  const preview = settled && settled.ok ? { me: settled.players[0]!, chance: settled.expectedTeam1, weight: settled.weight } : null;
  const opponents = slots.slice(2).filter((p): p is live.Pick => !!p && 'id' in p).map((p) => nameOf(p).split(' ')[0]);
  const ready = match.ok && teamsValid;

  const send = async () => {
    if (!ready) return;
    if (demo) return router.back();
    setSending(true); setSendErr(null);
    try {
      const playedAt = new Date(Date.now() - day * 86400000);
      await live.logMatch({ playedAt, club, friendly, players: slots as [live.Pick, live.Pick, live.Pick, live.Pick], sets: used });
      router.back();
    } catch (e) { setSendErr((e as Error).message); } finally { setSending(false); }
  };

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
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8 }}>
          {(['Today', 'Yesterday'] as const).map((l, i) => (
            <Pressable key={l} onPress={() => setDay(i as 0 | 1)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: day === i ? colors.cyan : 'transparent', borderWidth: 1, borderColor: colors.hairline }}>
              <Txt style={{ fontSize: 12, color: day === i ? colors.bg : colors.text }}>{l}</Txt>
            </Pressable>
          ))}
          <TextInput value={club} onChangeText={setClub} placeholder="Club (optional)" placeholderTextColor={colors.muted}
            style={{ flex: 1, height: 34, color: colors.text, fontFamily: fonts.body, fontSize: 13, borderBottomWidth: 1, borderBottomColor: colors.hairline }} />
        </View>
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <Team slots={slots.slice(0, 2)} offset={0} color={colors.lime} title="Your team" onPick={setPicking} />
          <Team slots={slots.slice(2)} offset={2} color={colors.cyan} title="Opponents" onPick={setPicking} />
        </View>
        <Muted style={{ fontSize: 12, marginTop: 6 }}>
          {full && !teamsValid ? 'Each team needs one player who is on the app, so someone can confirm.'
            : `${sameFour ? 'Same four as last time. ' : ''}Tap a player to swap, or add someone who isn't on the app.`}
        </Muted>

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
        {match.ok && (
          <View style={{ marginTop: 14, padding: 14, borderRadius: 14, backgroundColor: colors.surface }}>
            <Display style={{ color: match.winner === 'a' ? colors.lime : colors.cyan }}>{match.winner === 'a' ? 'You won' : 'You lost'} {`${match.setsA}–${match.setsB}`}</Display>
            <Muted style={{ marginTop: 4 }}>
              {friendly ? 'Friendly: levels stay the same.'
                : !preview ? 'Add all four players to see your level change.'
                : `Your level once confirmed: ${preview.me.levelBefore.toFixed(2)} → ${preview.me.levelAfter.toFixed(2)} (${delta(preview.me.levelAfter - preview.me.levelBefore)}). Your chance was ${Math.round(preview.chance * 100)}%.${preview.weight === 0.5 ? ' Half weight with a player not on the app.' : ''}`}
            </Muted>
          </View>
        )}
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <Txt>Friendly <Muted style={{ fontSize: 12 }}>· doesn't change levels</Muted></Txt>
          <Switch value={friendly} onValueChange={setFriendly} trackColor={{ true: colors.lime, false: colors.surfaceRaised }} />
        </View>
        {sendErr && <Txt style={{ color: colors.loss, marginTop: 12 }}>{sendErr}</Txt>}
        <Button title={sending ? '…' : !full ? 'Add all four players' : !teamsValid ? 'Each team needs a player on the app' : match.ok ? 'Send to opponents' : firstErr >= 0 ? `Fix set ${firstErr + 1} to send` : 'Enter the score'}
          disabled={!ready || sending} style={{ marginTop: 14, height: 52 }} onPress={send} />
        {ready && <Muted style={{ textAlign: 'center', fontSize: 12, marginTop: 6 }}>Counts when {opponents.join(' or ')} confirms, or after 24 h with no reply.</Muted>}
      </ScrollView>
      <PlayerPicker visible={picking !== null} exclude={slots.flatMap((p) => (p && 'id' in p ? [p.id] : []))}
        onClose={() => setPicking(null)}
        onPick={(p) => { setSlots((s) => s.map((x, i) => (i === picking ? p : x))); setSameFour(false); setPicking(null); }} />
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
