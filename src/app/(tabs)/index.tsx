import { router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as live from '@/data/live';
import { MatchView, teamLabel } from '@/data/models';
import { SAMPLE_ME, sampleChart, sampleCrews, sampleMatches, sampleProfile } from '@/data/sampleViews';
import { confirmMessage, openWhatsApp } from '@/data/links';
import { markSeen, nextReveal } from '@/data/seenResults';
import { useLoad } from '@/data/useLoad';
import { disputeStage } from '@/lib/dispute';
import { SetScore, setsText } from '@/lib/score';
import { setHomeDot } from '@/lib/session';
import { MIN_MATCHES_TO_RANK } from '@/lib/points';
import { LEVELS, levelName } from '@/lib/levels';
import { colors, fonts, space } from '@/theme/tokens';
import { Avatar, Button, Card, delta, Hairline, Label, Logo, Muted, SectionTitle, Txt, Waiting } from '@/ui/kit';
import { LevelChart } from '@/ui/LevelChart';
import { ScoreLines } from '@/ui/ScoreLines';

/** Both scores side by side, and what happens next. Nothing counts until the teams agree. */
function DisputeBlock({ m, now, busy, onAgree, onFix }: { m: MatchView; now: Date; busy: boolean; onAgree: () => void; onFix: () => void }) {
  const v = m.versions;
  const stage = m.disputedAt ? disputeStage(m.disputedAt, now) : null;
  if (!v?.theirs) {
    // A match put on hold before scores could be corrected: either team can now say what it was.
    return (
      <>
        <Muted style={{ marginTop: 10 }}>On hold: someone said the score is wrong. Enter the right score so the match can count.</Muted>
        <Button title="Enter the right score" kind="secondary" style={{ marginTop: 12 }} onPress={onFix} />
      </>
    );
  }
  const line = (label: string, sets: SetScore[] | null) => (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 }}>
      <Muted>{label}</Muted><Txt style={{ fontFamily: fonts.bodyBold }}>{sets ? setsText(sets) : '–'}</Txt>
    </View>
  );
  return (
    <>
      <Txt style={{ marginTop: 10, color: colors.loss }}>The scores don't match. Nothing counts until you agree.</Txt>
      <View style={{ marginTop: 6 }}>
        {line('Your team', v.mine)}
        <Hairline />
        {line(v.theirName, v.theirs)}
      </View>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        <Button title={busy ? '…' : 'Theirs is right'} disabled={busy} style={{ flex: 1 }} onPress={onAgree} />
        <Button title="Fix ours" kind="secondary" disabled={busy} style={{ flex: 1 }} onPress={onFix} />
      </View>
      {stage && (
        <Muted style={{ fontSize: 12, marginTop: 10 }}>
          {stage.adminCanPick ? 'Your crew admin can now pick the right score.'
            : `${stage.reminders > 0 ? 'Reminder: still not agreed. ' : ''}If you can't agree, your crew admin picks the score in ${stage.hoursToAdmin} h.`}
        </Muted>
      )}
      {m.shareCode && (
        <Pressable onPress={() => openWhatsApp(confirmMessage(m))} hitSlop={8} style={{ marginTop: 8 }}>
          <Txt style={{ color: colors.cyan, fontSize: 13 }}>Message them on WhatsApp</Txt>
        </Pressable>
      )}
    </>
  );
}

async function loadHome() {
  const id = await live.myId();
  const all = () => Promise.all([live.loadProfile(id), live.loadChart(id), live.loadMyMatches(50), live.loadCrews()]);
  let loaded = await all();
  // A match that's confirmed or past its 24 h gets counted here, then the new levels are read. Usually there's none.
  if (loaded[2].pending.some((m) => m.readyToSettle)) { await live.settleMine(); loaded = await all(); }
  const [me, chart, matches, crews] = loaded;
  if (!me) throw new Error('Finish setting up your profile first.');
  const forMe = (m: MatchView) => m.waitingForMe || m.status === 'disputed';
  setHomeDot(matches.pending.filter(forMe).length);
  // What needs me first, then what waits for others.
  const pending = [...matches.pending.filter(forMe), ...matches.pending.filter((m) => !forMe(m))];
  const reveal = await nextReveal(id, matches.recent);
  return { me, chart, pending, recent: matches.recent.slice(0, 5), crews, reveal };
}
const sampleHome = () => ({ me: sampleProfile(SAMPLE_ME), chart: sampleChart(), ...sampleMatches(), crews: sampleCrews(), reveal: null });

export default function Home() {
  const top = useSafeAreaInsets().top;
  const { data, error, reload, demo } = useLoad(loadHome, sampleHome);
  const [busy, setBusy] = useState<string | null>(null);
  const [actionErr, setActionErr] = useState<string | null>(null);

  // A match was confirmed since the last visit: open its result first, so the new level is seen there and not here.
  const [opened, setOpened] = useState<string | null>(null);
  const reveal = data?.reveal ?? null;
  const myId = data?.me.id;
  useFocusEffect(useCallback(() => {
    if (!reveal?.confirmedAt || !myId || opened === reveal.id) return;
    // Already seen when I confirmed it myself: that opened the result.
    markSeen(myId, reveal.confirmedAt).then((isNew) => {
      setOpened(reveal.id);
      if (isNew) router.push({ pathname: '/result', params: { id: reveal.id } });
    });
  }, [reveal, myId, opened]));

  if (!data || (reveal && opened !== reveal.id)) return <Waiting error={error} onRetry={reload} />;
  const { me, chart, pending, recent, crews } = data;
  const meId = demo ? SAMPLE_ME : me.id;
  const last = recent[0];
  const lastDelta = last?.levelAfter != null && last.levelBefore != null ? last.levelAfter - last.levelBefore : null;
  const next = LEVELS.find((l) => l.min > me.level);
  const band = LEVELS.filter((l) => l.min <= me.level).pop()!;

  const crew = crews[0];
  const myRank = crew ? crew.ranking.findIndex((r) => r.id === meId) : -1;
  const missing = (n: number) => MIN_MATCHES_TO_RANK - n;
  const above = myRank > 0 ? crew!.ranking[myRank - 1] : undefined;
  const waiting = crew && myRank < 0 ? crew.notYet.find((r) => r.id === meId) : undefined;

  const act = async (m: MatchView, what: 'confirm' | 'agree') => {
    setActionErr(null);
    if (demo) return router.push('/result');
    setBusy(m.id);
    try {
      if (what === 'confirm') await live.confirmMatch(m.id); else await live.agreeScore(m.id);
      router.push({ pathname: '/result', params: { id: m.id } });
      await reload();
    } catch (e) { setActionErr((e as Error).message); } finally { setBusy(null); }
  };
  const fixScore = (m: MatchView) => (demo ? undefined : router.push({ pathname: '/score', params: { fix: m.id } }));
  const now = new Date();

  return (
    <ScrollView style={{ backgroundColor: colors.bg }} contentContainerStyle={{ paddingTop: top + 12, paddingBottom: 40 }}>
      <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: space.screen }}>
        <Logo size={22} />
        {demo && <Label color={colors.cyan}>Sample data</Label>}
      </View>

      <View style={{ paddingHorizontal: space.screen, marginTop: 18 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Avatar initials={me.initials} color={colors.lime} size={32} />
          <Txt style={{ color: colors.body }}>Hi {me.name.split(' ')[0]}</Txt>
        </View>
        <View style={{ marginTop: 14 }}><Label>Your level</Label></View>
        <Pressable onPress={() => router.push('/levels')} style={{ flexDirection: 'row', alignItems: 'baseline', gap: 10 }}>
          <Txt style={{ fontFamily: fonts.display, fontSize: 56, lineHeight: 62, color: colors.lime }}>{me.level.toFixed(2)}</Txt>
          {lastDelta != null && Math.abs(lastDelta) >= 0.005 && (
            <Txt style={{ color: lastDelta > 0 ? colors.lime : colors.loss, fontSize: 15 }}>{lastDelta > 0 ? '▲' : '▼'} {Math.abs(lastDelta).toFixed(2)}</Txt>
          )}
        </Pressable>
        <Txt style={{ fontFamily: fonts.bodyBold }}>{levelName(me.level)}</Txt>
      </View>

      <View style={{ paddingHorizontal: space.screen, marginTop: 22 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Label>Last 5 matches</Label>
          <Pressable onPress={() => router.push('/levels')}><Txt style={{ color: colors.cyan, fontSize: 13 }}>How levels work</Txt></Pressable>
        </View>
        {chart.length > 1 ? <LevelChart points={chart} /> : (
          <Muted style={{ marginTop: 10, marginBottom: 6 }}>Your level line starts with your first confirmed match.</Muted>
        )}
        {next && (
          <>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginTop: 6 }}>
              <Muted style={{ fontSize: 12 }}>Next: <Txt style={{ fontSize: 12 }}>{next.name}</Txt> at {next.min.toFixed(1)}</Muted>
              <Muted style={{ fontSize: 12 }}>{(next.min - me.level).toFixed(2)} to go</Muted>
            </View>
            <View style={{ height: 3, borderRadius: 2, backgroundColor: colors.hairline, marginTop: 6 }}>
              <View style={{ width: `${Math.min(100, Math.max(0, ((me.level - band.min) / (next.min - band.min)) * 100))}%`, height: 3, borderRadius: 2, backgroundColor: colors.lime }} />
            </View>
          </>
        )}
      </View>

      <View style={{ paddingHorizontal: space.screen, marginTop: 24 }}>
        <Button title="+ Enter a score" onPress={() => router.push('/score')} style={{ height: 52 }} />
      </View>

      {pending.length > 0 && <SectionTitle title={pending.some((m) => m.waitingForMe || m.status === 'disputed') ? 'Waiting for you' : 'Waiting to be confirmed'} />}
      {actionErr && <Txt style={{ color: colors.loss, paddingHorizontal: space.screen, marginBottom: 8 }}>{actionErr}</Txt>}
      {pending.map((m) => (
        <Card key={m.id} style={{ marginBottom: 10 }}>
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Muted style={{ fontSize: 12 }}>{m.dateLabel} · by {m.byName}</Muted>
            {m.status === 'pending' && m.autoInHours != null && <Muted style={{ fontSize: 12 }}>Auto in {m.autoInHours} h</Muted>}
          </View>
          <View style={{ marginTop: 10 }}><ScoreLines top={teamLabel(m.us, meId)} bottom={teamLabel(m.them, meId)} sets={m.sets} size={18} /></View>
          {m.status === 'disputed' ? (
            <DisputeBlock m={m} now={now} busy={busy === m.id} onAgree={() => act(m, 'agree')} onFix={() => fixScore(m)} />
          ) : (
            <>
              {m.kind === 'friendly' && <Muted style={{ marginTop: 10 }}>Friendly: levels stay the same.</Muted>}
              {m.waitingForMe ? (
                <View style={{ flexDirection: 'row', gap: 10, marginTop: 14 }}>
                  <Button title={busy === m.id ? '…' : 'Confirm'} disabled={busy === m.id} style={{ flex: 1 }} onPress={() => act(m, 'confirm')} />
                  <Button title="Wrong score" kind="secondary" disabled={busy === m.id} style={{ flex: 1 }} onPress={() => fixScore(m)} />
                </View>
              ) : (
                <View style={{ marginTop: 8, gap: 10 }}>
                  <Muted style={{ fontSize: 12 }}>Waiting for {m.them.filter((p) => p.id).map((p) => p.short).join(' or ')} to confirm.</Muted>
                  <View style={{ flexDirection: 'row', gap: 20 }}>
                    {!demo && m.shareCode && <Pressable onPress={() => openWhatsApp(confirmMessage(m, { reminder: true }))} hitSlop={8}><Txt style={{ color: colors.cyan, fontSize: 13 }}>Nudge on WhatsApp</Txt></Pressable>}
                    {m.canCorrect && <Pressable onPress={() => fixScore(m)} hitSlop={8}><Txt style={{ color: colors.cyan, fontSize: 13 }}>Fix the score</Txt></Pressable>}
                  </View>
                </View>
              )}
            </>
          )}
        </Card>
      ))}

      <SectionTitle title="Recent games" />
      <View style={{ paddingHorizontal: space.screen }}>
        {recent.length === 0 && <Muted>No confirmed matches yet. Enter your first score above.</Muted>}
        {recent.map((m) => {
          const d = m.levelAfter != null && m.levelBefore != null ? m.levelAfter - m.levelBefore : null;
          return (
            <View key={m.id}>
              <Hairline />
              <View style={{ paddingVertical: 14 }}>
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 4 }}>
                  <Muted style={{ fontSize: 12 }}>{[m.dateLabel, m.club].filter(Boolean).join(' · ')}{m.kind === 'friendly' ? ' · Friendly' : ''}</Muted>
                  <Txt style={{ fontSize: 12, fontFamily: fonts.bodyBold, color: m.won ? colors.lime : colors.loss }}>{m.won ? 'Won' : 'Lost'}{d != null && m.kind !== 'friendly' ? ` ${delta(d)}` : ''}</Txt>
                </View>
                <ScoreLines top={teamLabel(m.us, meId)} bottom={teamLabel(m.them, meId)} sets={m.sets} />
              </View>
            </View>
          );
        })}
      </View>

      {crew ? (
        <>
          <SectionTitle title={crew.name} action="Open" onAction={() => router.push('/crew')} />
          <View style={{ marginHorizontal: space.screen }}>
            <Hairline />
            <View style={{ flexDirection: 'row', paddingVertical: 14 }}>
              {[
                [myRank >= 0 ? `#${myRank + 1}` : '–', crew.month],
                [String(myRank >= 0 ? crew.ranking[myRank]!.points : waiting?.points ?? 0), 'points'],
                waiting ? [String(missing(waiting.matches)), `more match${missing(waiting.matches) === 1 ? '' : 'es'} to be ranked`]
                  : above ? [String(Math.round((above.points - crew.ranking[myRank]!.points) * 10) / 10), `behind ${above.name.split(' ')[0]} (#${myRank})`] : [myRank === 0 ? 'Top' : '–', myRank === 0 ? 'of the crew' : ''],
              ].map(([v, l], i) => (
                <View key={i} style={{ flex: 1 }}>
                  <Txt style={{ fontFamily: fonts.display, fontSize: 20, color: i === 2 ? colors.lime : colors.text }}>{v}</Txt>
                  <Muted style={{ fontSize: 12 }}>{l}</Muted>
                </View>
              ))}
            </View>
            <Hairline />
          </View>
        </>
      ) : (
        <>
          <SectionTitle title="Your crew" action="Open" onAction={() => router.push('/crew')} />
          <Muted style={{ paddingHorizontal: space.screen }}>Start a crew or join one with a code to get a monthly ranking.</Muted>
        </>
      )}
    </ScrollView>
  );
}
