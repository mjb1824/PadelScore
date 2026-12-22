import { useEffect, useState } from 'react';
import { Modal, Pressable, ScrollView, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as live from '@/data/live';
import { initialsOf, shortName } from '@/data/models';
import { samplePlayers } from '@/data/sampleViews';
import { useSession } from '@/lib/session';
import { colors, fonts, space } from '@/theme/tokens';
import { Avatar, Button, Display, Hairline, Label, Muted, Txt } from './kit';

type Found = { id: string; name: string; level: number; rd: number };

/** Pick a player on the app, or add someone who isn't (name, phone optional). */
export function PlayerPicker({ visible, exclude, onPick, onClose }: { visible: boolean; exclude: string[]; onPick: (p: live.Pick) => void; onClose: () => void }) {
  const top = useSafeAreaInsets().top;
  const { demo } = useSession();
  const [q, setQ] = useState('');
  const [found, setFound] = useState<Found[]>([]);
  const [guest, setGuest] = useState(false);
  const [gName, setGName] = useState('');
  const [gPhone, setGPhone] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [recent, setRecent] = useState<live.Pick[]>([]);

  useEffect(() => { if (visible) { setQ(''); setGuest(false); setGName(''); setGPhone(''); } }, [visible]);
  // The 8 people you play with most, as one-tap chips.
  useEffect(() => {
    if (!visible) return;
    if (demo) { setRecent(samplePlayers().slice(0, 8)); return; }
    live.recentPlayers().then(setRecent).catch(() => setRecent([]));
  }, [visible, demo]);
  const chips = recent.filter((p) => !('id' in p) || !exclude.includes(p.id));
  useEffect(() => {
    if (!visible) return;
    let stale = false;
    const t = setTimeout(async () => {
      try {
        const rows = demo ? samplePlayers().filter((p) => p.name.toLowerCase().includes(q.toLowerCase())) : await live.searchPlayers(q);
        if (!stale) { setFound(rows); setErr(null); }
      } catch (e) { if (!stale) setErr((e as Error).message); }
    }, 200);
    return () => { stale = true; clearTimeout(t); };
  }, [q, visible, demo]);

  const input = { height: 48, borderRadius: 12, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 14, fontFamily: fonts.body, fontSize: 15 } as const;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: top + 12, paddingHorizontal: space.screen }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' }}>
          <Display style={{ fontSize: 22 }}>{guest ? 'Not on the app' : 'Add a player'}</Display>
          <Pressable onPress={onClose} hitSlop={12}><Txt style={{ fontSize: 22 }}>✕</Txt></Pressable>
        </View>
        {guest ? (
          <View style={{ marginTop: 16, gap: 10 }}>
            <TextInput value={gName} onChangeText={setGName} placeholder="Name" placeholderTextColor={colors.muted} style={input} autoFocus />
            <TextInput value={gPhone} onChangeText={setGPhone} placeholder="Phone (optional)" placeholderTextColor={colors.muted} keyboardType="phone-pad" style={input} />
            <Muted style={{ fontSize: 12 }}>The match counts at half weight unless they join and claim it, from the link you send, before it's confirmed.</Muted>
            <Button title="Add" disabled={gName.trim().length < 2} onPress={() => onPick({ guestName: gName.trim(), guestPhone: gPhone.trim() || undefined })} />
            <Pressable onPress={() => setGuest(false)}><Txt style={{ color: colors.cyan }}>Search the app instead</Txt></Pressable>
          </View>
        ) : (
          <>
            <TextInput value={q} onChangeText={setQ} placeholder="Search by name" placeholderTextColor={colors.muted} autoFocus style={[input, { marginTop: 16 }]} />
            {q.trim() === '' && chips.length > 0 && (
              <View style={{ marginTop: 14 }}>
                <Label>You play with</Label>
                <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 }}>
                  {chips.map((p) => {
                    const name = 'id' in p ? p.name : p.guestName;
                    return (
                      <Pressable key={'id' in p ? p.id : `g:${name}`} onPress={() => onPick(p)}
                        style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingLeft: 4, paddingRight: 12, paddingVertical: 4, borderRadius: 999, borderWidth: 1, borderColor: colors.hairline }}>
                        <Avatar initials={initialsOf(name)} size={26} />
                        <Txt style={{ fontSize: 13 }}>{shortName(name)}</Txt>
                      </Pressable>
                    );
                  })}
                </View>
              </View>
            )}
            <Pressable onPress={() => setGuest(true)} style={{ paddingVertical: 14 }}>
              <Txt style={{ color: colors.cyan }}>+ Add someone who isn't on the app</Txt>
            </Pressable>
            <Label>On the app</Label>
            {err && <Txt style={{ color: colors.loss, marginTop: 8 }}>{err}</Txt>}
            <ScrollView style={{ marginTop: 6 }} keyboardShouldPersistTaps="handled">
              {found.filter((p) => !exclude.includes(p.id)).map((p) => (
                <View key={p.id}>
                  <Pressable onPress={() => onPick(p)} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 10 }}>
                    <Avatar initials={initialsOf(p.name)} />
                    <Txt style={{ flex: 1, fontFamily: fonts.bodyBold }}>{p.name}</Txt>
                    <Muted>{p.level.toFixed(2)}</Muted>
                  </Pressable>
                  <Hairline />
                </View>
              ))}
              {!err && found.length === 0 && <Muted style={{ marginTop: 8 }}>No one by that name yet.</Muted>}
            </ScrollView>
          </>
        )}
      </View>
    </Modal>
  );
}
