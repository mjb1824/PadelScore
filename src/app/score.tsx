import { router, useLocalSearchParams } from 'expo-router';
import { ComponentRef, useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, Switch, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as live from '@/data/live';
import { confirmMessage, openWhatsApp } from '@/data/links';
import { initialsOf, MatchView, Person, shortName, teamLabel } from '@/data/models';
import { players as samplePlayers } from '@/data/sample';
import { useSession } from '@/lib/session';
import { settleMatch, SlotNo, teamsOk } from '@/lib/settle';
import { entryDays, playedOn, swapPartners } from '@/lib/match';
import { checkMatch, checkSet, SetScore, setsText, typeDigit } from '@/lib/score';
import { colors, fonts, space } from '@/theme/tokens';
import { Avatar, Button, delta, Display, Hairline, Label, Muted, Txt } from '@/ui/kit';
import { goBack } from '@/ui/goBack';
import { ScoreLines } from '@/ui/ScoreLines';
import { PlayerPicker } from '@/ui/PlayerPicker';

type Cell = { set: number; side: 'a' | 'b' };
type Slot = live.Pick | null;
const nameOf = (p: live.Pick) => ('id' in p ? p.name : p.guestName);
const pickOf = (p: Person): live.Pick => (p.id ? { id: p.id, name: p.name, level: p.level ?? 0, rd: p.rd ?? 1 } : { guestName: p.name });
const prevCell = (c: Cell): Cell => (c.side === 'b' ? { set: c.set, side: 'a' } : { set: Math.max(0, c.set - 1), side: c.set === 0 ? 'a' : 'b' });
const nextCell = (c: Cell): Cell => (c.side === 'a' ? { set: c.set, side: 'b' } : { set: Math.min(2, c.set + 1), side: 'a' });
const sp = (id: string): live.Pick => ({ id, name: samplePlayers[id]!.name, level: samplePlayers[id]!.level, rd: samplePlayers[id]!.rd });

function Team({ slots, offset, color, title, onPick, locked }: { slots: Slot[]; offset: number; color: string; title: string; onPick: (i: number) => void; locked?: boolean }) {
  return (
    <View style={{ flex: 1, backgroundColor: colors.surface, borderLeftWidth: 3, borderLeftColor: color, borderRadius: 14, borderTopLeftRadius: 4, borderBottomLeftRadius: 4, padding: 12, gap: 8 }}>
      <Label color={color}>{title}</Label>
      {slots.map((p, i) => {
        const me = offset + i === 0;
        return (
          <Pressable key={i} disabled={me || locked} onPress={() => onPick(offset + i)} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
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
  // ?fix=<match id>: "Wrong score" / fix my team's version. Same four, locked; only the score changes.
  const { fix } = useLocalSearchParams<{ fix?: string }>();
  const [fixing, setFixing] = useState<MatchView | null>(null);
  const [dup, setDup] = useState<Awaited<ReturnType<typeof live.sameMatch>>>(null);
  const [sent, setSent] = useState<MatchView | null>(null);
  const [vals, setVals] = useState<string[][]>([['', ''], ['', ''], ['', '']]);
  const [cur, setCur] = useState<Cell>({ set: 0, side: 'a' });
  const [stb, setStb] = useState(true);
  const [friendly, setFriendly] = useState(false);
  const { demo } = useSession();
  const [slots, setSlots] = useState<Slot[]>([null, null, null, null]);
  const [club, setClub] = useState('');
  const [day, setDay] = useState(0);
  const [picking, setPicking] = useState<number | null>(null);
  const [sameFour, setSameFour] = useState(false);
  const [sending, setSending] = useState(false);
  const [sendErr, setSendErr] = useState<string | null>(null);

  useEffect(() => {
    if (fix && !demo) {
      live.loadMatch(fix).then((m) => {
        if (!m) return setSendErr('Match not found.');
        setFixing(m);
        setSlots([...m.us, ...m.them].map(pickOf));
        const start = m.versions?.mine ?? m.sets;
        setVals([0, 1, 2].map((i) => (start[i] ? [String(start[i]!.a), String(start[i]!.b)] : ['', ''])));
        setStb(start[2] ? !!start[2].superTiebreak : true);
        setCur({ set: 0, side: 'a' });
      }).catch((e) => setSendErr((e as Error).message));
      return;
    }
    if (demo) { setSlots([sp('me'), sp('yoni'), sp('amit'), sp('noa')]); setClub('Padel Israel TAU'); setSameFour(true); return; }
    (async () => {
      const [me, last] = await Promise.all([live.loadMe(), live.lastFour().catch(() => null)]);
      const meP: live.Pick = { id: me.id, name: me.name, level: me.level, rd: me.rd };
      if (last) { setSlots([meP, ...last.players.slice(1)]); setClub(last.club); setSameFour(true); }
      else setSlots([meP, null, null, null]);
    })().catch((e) => setSendErr((e as Error).message));
  }, [demo, fix]);

  const sets: SetScore[] = useMemo(() => vals.map((v, i) => ({ a: v[0] === '' ? NaN : +v[0], b: v[1] === '' ? NaN : +v[1], superTiebreak: i === 2 && stb })), [vals, stb]);
  const [set1, set2] = [checkSet(sets[0]!), checkSet(sets[1]!)];
  const needThird = set1.ok && set2.ok && set1.winner !== set2.winner;
  const used = needThird ? sets : sets.slice(0, 2);
  const checks = used.map((s) => (isNaN(s.a) || isNaN(s.b) ? null : checkSet(s)));
  const firstErr = checks.findIndex((c) => c && !c.ok);
  const badSet = checks[firstErr];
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
  // The Send button sits below the fold on most phones: bring it above the keypad once the score is complete.
  const scroll = useRef<ComponentRef<typeof ScrollView>>(null);
  useEffect(() => { if (ready) setTimeout(() => scroll.current?.scrollToEnd({ animated: true }), 50); }, [ready]);

  const playedAt = () => playedOn(day, new Date());
  const run = async (f: () => Promise<void>) => {
    setSending(true); setSendErr(null);
    try { await f(); } catch (e) { setSendErr((e as Error).message); } finally { setSending(false); }
  };
  const log = () => run(async () => {
    setDup(null);
    setSent(await live.logMatch({ playedAt: playedAt(), club, friendly, players: slots as [live.Pick, live.Pick, live.Pick, live.Pick], sets: used }));
  });
  const send = async () => {
    if (!ready) return;
    if (demo) return goBack();
    if (fixing) {
      return run(async () => {
        const r = await live.disputeMatch(fixing.id, used, fixing.myTeam ?? 1);
        if (r === 'agreed') router.replace({ pathname: '/result', params: { id: fixing.id } });
        else goBack();
      });
    }
    // Already entered (by the other team, or by me)? Offer to confirm it instead of counting it twice.
    await run(async () => {
      const ids = slots.map((p) => (p && 'id' in p ? p.id : null));
      const found = await live.sameMatch({ playedAt: playedAt().toISOString(), us: ids.slice(0, 2), them: ids.slice(2), sets: used });
      if (found) setDup(found); else await log();
    });
  };
  const confirmInstead = (m: MatchView) => run(async () => {
    await live.confirmMatch(m.id);
    router.replace({ pathname: '/result', params: { id: m.id } });
  });
  const mineIsRight = (m: MatchView) => run(async () => {
    await live.disputeMatch(m.id, used, m.myTeam ?? 1);
    goBack();
  });

  const press = (k: string) => {
    const n = vals.map((r) => [...r]);
    const i = cur.side === 'a' ? 0 : 1;
    if (k === 'del') {
      // The cursor jumps on after each score, so Delete in an empty box removes the one just typed.
      const at = n[cur.set]![i] === '' ? prevCell(cur) : cur;
      const j = at.side === 'a' ? 0 : 1;
      n[at.set]![j] = n[at.set]![j]!.slice(0, -1);
      setCur(at); setVals(n);
      return;
    }
    // One digit per box, except a 1 that could start 10, 11 or 12 (src/lib/score typeDigit).
    const type = (c: Cell, key: string): Cell => {
      const j = c.side === 'a' ? 0 : 1;
      const r = typeDigit(n[c.set]![j]!, n[c.set]![1 - j]!, key, c.set === 2 && stb);
      n[c.set]![j] = r.value;
      const next = r.move ? nextCell(c) : c;
      return r.carry && (next.set !== c.set || next.side !== c.side) ? type(next, r.carry) : next;
    };
    setCur(type(cur, k));
    setVals(n);
  };
  const swap = () => { setSlots((s) => swapPartners(s as [Slot, Slot, Slot, Slot])); setSameFour(false); };

  const box = (i: number, side: 'a' | 'b') => {
    const v = vals[i][side === 'a' ? 0 : 1];
    const s = sets[i]; const done = !isNaN(s.a) && !isNaN(s.b);
    const ok = done && checkSet(s).ok; const won = ok && (side === 'a' ? s.a > s.b : s.b > s.a);
    const focus = cur.set === i && cur.side === side;
    const color = side === 'a' ? colors.lime : colors.cyan;
    const bad = done && !ok;
    return (
      <Pressable key={side + i} onPress={() => setCur({ set: i, side })}
        style={{ flex: 1, height: 56, borderRadius: 12, alignItems: 'center', justifyContent: 'center', backgroundColor: bad ? colors.lossTint : colors.surface,
          borderWidth: 1.5, borderColor: bad ? colors.loss : focus ? colors.text : won ? color : colors.outline, opacity: i === 2 && !needThird ? 0.35 : 1 }}>
        <Txt style={{ fontFamily: fonts.display, fontSize: 28, lineHeight: 34, color: bad ? colors.loss : v ? color : colors.muted }}>{v}</Txt>
      </Pressable>
    );
  };

  const meId = slots[0] && 'id' in slots[0] ? slots[0].id : null;
  if (sent) {
    const names = sent.them.filter((p) => p.id).map((p) => p.short.split(' ')[0]).join(' or ');
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: top + 40, paddingHorizontal: space.screen }}>
        <Txt style={{ fontSize: 12, color: colors.lime }}>✓ Sent</Txt>
        <Display style={{ fontSize: 26, marginTop: 8 }}>Ask {names} to confirm</Display>
        <Muted style={{ marginTop: 6 }}>Send them the link on WhatsApp. One tap confirms it, and they can sign up on the way if they're not on the app yet. With no reply it counts after 24 h.</Muted>
        <View style={{ marginTop: 18 }}><ScoreLines top={teamLabel(sent.us, meId)} bottom={teamLabel(sent.them)} sets={sent.sets} /></View>
        <Button title="Send on WhatsApp" style={{ marginTop: 24, height: 52, backgroundColor: colors.whatsapp }} onPress={() => openWhatsApp(confirmMessage(sent))} />
        <Button title="Done" kind="secondary" style={{ marginTop: 10 }} onPress={goBack} />
      </View>
    );
  }
  if (dup) {
    const { dup: d, match: m } = dup;
    const by = m.byName === 'you' ? 'You' : m.byName;
    const canConfirm = m.status === 'pending' && m.waitingForMe;
    return (
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: top + 40, paddingHorizontal: space.screen }}>
        <Display style={{ fontSize: 24 }}>{by} already entered this match</Display>
        <Muted style={{ marginTop: 6 }}>{m.dateLabel}{m.club ? ` · ${m.club}` : ''}. Same four players, same teams.</Muted>
        <View style={{ marginTop: 18 }}><Label>{by === 'You' ? 'Your entry' : `${by}'s score`}</Label></View>
        <View style={{ marginTop: 6 }}><ScoreLines top={teamLabel(m.us, meId)} bottom={teamLabel(m.them)} sets={m.sets} /></View>
        {!d.sameScore && <Txt style={{ marginTop: 12 }}>You entered <Txt style={{ fontFamily: fonts.bodyBold }}>{setsText(used)}</Txt>.</Txt>}
        <Hairline style={{ marginTop: 18 }} />
        {m.status === 'confirmed' ? (
          <Muted style={{ marginTop: 12 }}>It's already confirmed and counted{d.sameScore ? '' : '. If the score is wrong, ask your crew admin'}.</Muted>
        ) : d.sameScore ? (
          canConfirm ? <Button title={sending ? '…' : 'Confirm it instead'} disabled={sending} style={{ marginTop: 14, height: 52 }} onPress={() => confirmInstead(m)} />
            : <Muted style={{ marginTop: 12 }}>{m.status === 'disputed' ? 'It\'s waiting for both teams to agree the score. Open it on Home.' : 'Your team has already confirmed it. Nothing more to do.'}</Muted>
        ) : (
          <>
            {canConfirm && <Button title={sending ? '…' : `${by}'s score is right`} disabled={sending} style={{ marginTop: 14 }} onPress={() => confirmInstead(m)} />}
            <Button title={sending ? '…' : 'My score is right'} kind={canConfirm ? 'secondary' : 'primary'} disabled={sending} style={{ marginTop: 10 }} onPress={() => mineIsRight(m)} />
            <Muted style={{ fontSize: 12, marginTop: 6 }}>{by === 'You' ? 'Your entry is replaced, as long as the other team hasn\'t answered yet.' : 'Nothing counts until both teams agree. Both see both scores.'}</Muted>
          </>
        )}
        {sendErr && <Txt style={{ color: colors.loss, marginTop: 12 }}>{sendErr}</Txt>}
        <Pressable onPress={log} disabled={sending} style={{ marginTop: 22 }}><Txt style={{ color: colors.cyan }}>No, this was another match: enter it</Txt></Pressable>
        <Pressable onPress={() => setDup(null)} style={{ marginTop: 14 }}><Muted>Back</Muted></Pressable>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView ref={scroll} contentContainerStyle={{ paddingTop: top + 12, paddingHorizontal: space.screen, paddingBottom: 20 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Display style={{ fontSize: 24 }}>{fix ? 'The right score' : 'Enter score'}</Display>
          <Pressable onPress={goBack} hitSlop={12}><Txt style={{ fontSize: 22 }}>✕</Txt></Pressable>
        </View>
        {fixing && (
          <Muted style={{ marginTop: 6 }}>
            {fixing.status === 'disputed' ? `Fix your team's score. Once both teams' scores match, the match counts.`
              : `${fixing.byName === 'you' ? 'Correct your entry' : `Enter the score as you remember it. If it's different from ${fixing.byName}'s, the match waits until you agree`}.`}
          </Muted>
        )}
        {!fix && <View style={{ marginTop: 8 }}>
          {/* The past week, scrolling sideways to the screen's edge. */}
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginHorizontal: -space.screen }} contentContainerStyle={{ gap: 8, paddingHorizontal: space.screen }}>
            {entryDays(new Date()).map(({ daysAgo, label }) => (
              <Pressable key={daysAgo} onPress={() => setDay(daysAgo)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: day === daysAgo ? colors.cyan : 'transparent', borderWidth: 1, borderColor: colors.hairline }}>
                <Txt style={{ fontSize: 12, color: day === daysAgo ? colors.bg : colors.text }}>{label}</Txt>
              </Pressable>
            ))}
          </ScrollView>
          <TextInput value={club} onChangeText={setClub} placeholder="Club (optional)" placeholderTextColor={colors.muted}
            style={{ height: 34, marginTop: 6, color: colors.text, fontFamily: fonts.body, fontSize: 13, borderBottomWidth: 1, borderBottomColor: colors.hairline }} />
        </View>}
        <View style={{ flexDirection: 'row', gap: 10, marginTop: 16 }}>
          <Team slots={slots.slice(0, 2)} offset={0} color={colors.lime} title="Your team" onPick={setPicking} locked={!!fix} />
          <Team slots={slots.slice(2)} offset={2} color={colors.cyan} title="Opponents" onPick={setPicking} locked={!!fix} />
        </View>
        {!fix && (
          <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 12, marginTop: 6 }}>
            <Muted style={{ fontSize: 12, flex: 1 }}>
              {full && !teamsValid ? 'Each team needs one player who is on the app, so someone can confirm.'
                : `${sameFour ? 'Same four as last time. ' : ''}Tap a player to change them, or add someone who isn't on the app.`}
            </Muted>
            {full && (
              <Pressable onPress={swap} hitSlop={8} accessibilityLabel="Swap partners">
                <Txt style={{ color: colors.cyan, fontSize: 13 }}>⇄ Swap partners</Txt>
              </Pressable>
            )}
          </View>
        )}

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
              <Pressable key={String(l)} onPress={() => setStb(v as boolean)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, backgroundColor: stb === v ? colors.cyan : 'transparent', borderWidth: 1, borderColor: colors.outline }}>
                <Txt style={{ fontSize: 12, color: stb === v ? colors.bg : colors.text }}>{String(l)}</Txt>
              </Pressable>
            ))}
          </View>
        )}
        {badSet && !badSet.ok && (
          <View style={{ marginTop: 14, padding: 12, borderRadius: 12, backgroundColor: colors.lossTint }}>
            <Txt style={{ color: colors.loss }}>{`Set ${firstErr + 1}: ${badSet.message}`}</Txt>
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
        {!fix && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 12 }}>
          <Txt>Friendly <Muted style={{ fontSize: 12 }}>· doesn't change levels</Muted></Txt>
          <Switch value={friendly} onValueChange={setFriendly} trackColor={{ true: colors.lime, false: colors.surfaceRaised }} />
        </View>}
        {sendErr && <Txt style={{ color: colors.loss, marginTop: 12 }}>{sendErr}</Txt>}
        <Button title={sending ? '…' : fix ? (match.ok ? 'Send the right score' : 'Enter the score') : !full ? 'Add all four players' : !teamsValid ? 'Each team needs a player on the app' : match.ok ? 'Send to opponents' : firstErr >= 0 ? `Fix set ${firstErr + 1} to send` : 'Enter the score'}
          disabled={!ready || sending} style={{ marginTop: 14, height: 52 }} onPress={send} />
        {ready && !fix && <Muted style={{ textAlign: 'center', fontSize: 12, marginTop: 6 }}>Counts when {opponents.join(' or ')} confirms, or after 24 h with no reply.</Muted>}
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
