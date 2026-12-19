import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, ScrollView, Share, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as live from '@/data/live';
import { crew as sampleCrew } from '@/data/sample';
import { SAMPLE_ME, sampleCrews } from '@/data/sampleViews';
import { dateLabel } from '@/data/models';
import { useLoad } from '@/data/useLoad';
import { disputeStage } from '@/lib/dispute';
import { SetScore, setsText } from '@/lib/score';
import { colors, fonts, space } from '@/theme/tokens';
import { Avatar, Button, Display, Hairline, Label, Muted, SectionTitle, Txt } from '@/ui/kit';

async function load() {
  const [meId, crews, decisions] = await Promise.all([live.myId(), live.loadCrews(), live.disputesToDecide().catch(() => [])]);
  return { meId, crews, decisions };
}

/** A dispute 48 h old in a crew I run: both scores, one tap picks the right one. */
function Decide({ d, onDone }: { d: live.Decision; onDone: () => void }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const pick = async (team: 1 | 2) => {
    setBusy(true); setErr(null);
    try { await live.adminPickScore(d.id, team); onDone(); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  const row = (team: 1 | 2, sets: SetScore[] | null) => sets && (
    <Pressable key={team} disabled={busy} onPress={() => pick(team)} style={{ paddingVertical: 12 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
        <Muted>{team === 1 ? d.team1 : d.team2} say</Muted>
        <Txt style={{ fontFamily: fonts.bodyBold }}>{setsText(sets)}</Txt>
      </View>
      <Txt style={{ color: colors.cyan, fontSize: 13, marginTop: 2 }}>{busy ? '…' : 'This is right'}</Txt>
    </Pressable>
  );
  return (
    <View style={{ paddingHorizontal: space.screen, marginBottom: 12 }}>
      <Txt style={{ fontFamily: fonts.bodyBold }}>{d.team1} vs {d.team2}</Txt>
      <Muted style={{ fontSize: 12 }}>{dateLabel(d.playedAt)}{d.club ? ` · ${d.club}` : ''} · the teams didn't agree in 48 h</Muted>
      {row(1, d.v1)}
      <Hairline />
      {row(2, d.v2)}
      {err && <Txt style={{ color: colors.loss }}>{err}</Txt>}
    </View>
  );
}

function StartOrJoin({ onDone, first }: { onDone: (crewId: string) => void; first: boolean }) {
  const [name, setName] = useState('');
  const [club, setClub] = useState('');
  const [code, setCode] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const input = { height: 48, borderRadius: 12, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 15, marginTop: 8 } as const;
  const run = async (f: () => Promise<string>) => {
    setBusy(true); setErr(null);
    try { onDone(await f()); setName(''); setClub(''); setCode(''); } catch (e) { setErr((e as Error).message); } finally { setBusy(false); }
  };
  return (
    <View style={{ paddingHorizontal: space.screen }}>
      <SectionTitle title={first ? 'Join your crew' : 'Join another crew'} />
      <View style={{ paddingHorizontal: 0 }}>
        <TextInput value={code} onChangeText={setCode} placeholder="Invite code" placeholderTextColor={colors.muted} autoCapitalize="none" style={input} />
        <Button title="Join" kind="secondary" disabled={busy || code.trim().length < 4} onPress={() => run(() => live.joinCrew(code))} style={{ marginTop: 8 }} />
      </View>
      <View style={{ marginTop: 26 }}><Display>Start a crew</Display></View>
      <Muted style={{ fontSize: 12, marginTop: 2 }}>The people you play with every week. You get a code to share in your WhatsApp group.</Muted>
      <TextInput value={name} onChangeText={setName} placeholder="Crew name, e.g. Tuesday Night Crew" placeholderTextColor={colors.muted} style={input} />
      <TextInput value={club} onChangeText={setClub} placeholder="Home club (optional)" placeholderTextColor={colors.muted} style={input} />
      <Button title="Start crew" disabled={busy || name.trim().length < 2} onPress={() => run(() => live.createCrew(name, club))} style={{ marginTop: 8 }} />
      {err && <Txt style={{ color: colors.loss, marginTop: 10 }}>{err}</Txt>}
    </View>
  );
}

export default function Crew() {
  const top = useSafeAreaInsets().top;
  const { data, error, reload, demo } = useLoad(load, () => ({ meId: SAMPLE_ME, crews: sampleCrews(), decisions: [] as live.Decision[] }));
  const [pick, setPick] = useState<string | null>(null);

  if (!data) return <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: top + 40, paddingHorizontal: space.screen }}>{error ? <Txt style={{ color: colors.loss }}>{error}</Txt> : <Muted>Loading…</Muted>}</View>;
  const { meId, crews } = data;
  const decisions = data.decisions.filter((d) => disputeStage(d.disputedAt, new Date()).adminCanPick);
  const crew = crews.find((c) => c.id === pick) ?? crews[0];
  const invite = () => crew && Share.share({ message: `Join ${crew.name} on Padel Score // IL. Sign up, open Crew and enter the code ${crew.inviteCode}` }).catch(() => {});

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 12, paddingBottom: 40 }}>
      {!crew ? (
        <>
          <View style={{ paddingHorizontal: space.screen }}>
            <Label color={colors.cyan}>Crew</Label>
            <Display style={{ fontSize: 26, marginTop: 2 }}>No crew yet</Display>
            <Muted style={{ marginTop: 4 }}>A crew gets a monthly ranking from the matches you play together.</Muted>
          </View>
          <StartOrJoin first onDone={async (id) => { setPick(id); await reload(); }} />
        </>
      ) : (
        <>
          <View style={{ paddingHorizontal: space.screen }}>
            <Label color={colors.cyan}>Crew</Label>
            <Display style={{ fontSize: 26, marginTop: 2 }}>{crew.name}</Display>
            <Muted style={{ marginTop: 4 }}>{[`${crew.members} player${crew.members === 1 ? '' : 's'}`, crew.club, demo ? `${sampleCrew.streakWeeks}-week streak` : null].filter(Boolean).join(' · ')}</Muted>
            {crews.length > 1 && (
              <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 10 }}>
                {crews.map((c) => (
                  <Pressable key={c.id} onPress={() => setPick(c.id)} style={{ paddingHorizontal: 12, paddingVertical: 6, borderRadius: 999, borderWidth: 1, borderColor: c.id === crew.id ? colors.cyan : colors.hairline }}>
                    <Txt style={{ fontSize: 12, color: c.id === crew.id ? colors.cyan : colors.text }}>{c.name}</Txt>
                  </Pressable>
                ))}
              </View>
            )}
          </View>

          {decisions.length > 0 && (
            <>
              <SectionTitle title="Pick the right score" />
              <Muted style={{ paddingHorizontal: space.screen, fontSize: 12, marginBottom: 10 }}>You run this crew. These players couldn't agree, so nothing counts until you pick.</Muted>
              {decisions.map((d) => <Decide key={d.id} d={d} onDone={reload} />)}
            </>
          )}
          <SectionTitle title={`${crew.month} ranking`} />
          <View style={{ flexDirection: 'row', paddingHorizontal: space.screen, marginBottom: 8 }}>
            <Muted style={{ fontSize: 12 }}>{crew.daysLeft} days left · </Muted>
            <Pressable onPress={() => router.push('/points')}><Txt style={{ fontSize: 12, color: colors.cyan }}>How points work</Txt></Pressable>
          </View>
          {crew.ranking.length === 0 && <Muted style={{ paddingHorizontal: space.screen, marginTop: 4 }}>No one has 3 matches yet this month.</Muted>}
          {crew.ranking.map((r, i) => {
            const me = r.id === meId;
            return (
              <Pressable key={r.id} onPress={() => (me ? router.push('/profile') : router.push({ pathname: '/player/[id]', params: { id: r.id } }))}
                style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10, paddingHorizontal: space.screen,
                  backgroundColor: me ? 'rgba(212,255,58,0.06)' : 'transparent', borderLeftWidth: me ? 3 : 0, borderLeftColor: colors.lime }}>
                <View style={{ width: 22, alignItems: 'center' }}>
                  <Txt style={{ fontFamily: fonts.display, fontSize: 18, color: me ? colors.lime : colors.text }}>{i + 1}</Txt>
                  {r.move ? <Txt style={{ fontSize: 10, color: r.move > 0 ? colors.lime : colors.loss }}>{r.move > 0 ? '▲' : '▼'}{Math.abs(r.move)}</Txt> : null}
                </View>
                <Avatar initials={r.initials} color={me ? colors.lime : colors.hairline} />
                <View style={{ flex: 1 }}>
                  <Txt style={{ fontFamily: fonts.bodyBold }}>{me ? 'You' : r.name}</Txt>
                  <Muted style={{ fontSize: 12 }}>Level {r.level.toFixed(2)} · {r.matches} match{r.matches === 1 ? '' : 'es'}</Muted>
                </View>
                <Txt style={{ fontFamily: fonts.display, fontSize: 20, color: me ? colors.lime : colors.text }}>{r.points}</Txt>
              </Pressable>
            );
          })}

          {crew.notYet.length > 0 && (
            <View style={{ paddingHorizontal: space.screen, marginTop: 18 }}>
              <Label>Not ranked yet</Label>
              {crew.notYet.map((r) => {
                const me = r.id === meId;
                return (
                  <Pressable key={r.id} onPress={() => (me ? router.push('/profile') : router.push({ pathname: '/player/[id]', params: { id: r.id } }))}
                    style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 8 }}>
                    <Avatar initials={r.initials} color={me ? colors.lime : colors.hairline} />
                    <Txt style={{ flex: 1, fontFamily: fonts.bodyBold, color: me ? colors.lime : colors.text }}>{me ? 'You' : r.name}</Txt>
                    <Muted style={{ fontSize: 12 }}>{r.matches} of 3 matches</Muted>
                  </Pressable>
                );
              })}
            </View>
          )}

          <View style={{ marginHorizontal: space.screen, marginTop: 24 }}>
            <Hairline />
            <View style={{ paddingVertical: 16 }}>
              <Txt style={{ fontFamily: fonts.bodyBold }}>Grow the crew</Txt>
              <Muted style={{ fontSize: 12 }}>Friends sign up, open Crew and enter the code <Txt style={{ fontFamily: fonts.mono, fontSize: 12, color: colors.text }}>{crew.inviteCode}</Txt></Muted>
              <Button title="Share to WhatsApp" style={{ marginTop: 12, backgroundColor: colors.whatsapp }} onPress={invite} />
            </View>
            <Hairline />
          </View>
          {!demo && <StartOrJoin first={false} onDone={async (id) => { setPick(id); await reload(); }} />}
        </>
      )}
    </ScrollView>
  );
}
