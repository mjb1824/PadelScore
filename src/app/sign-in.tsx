import { router } from 'expo-router';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors, fonts, space } from '@/theme/tokens';
import { Button, Muted, Txt } from '@/ui/kit';

// v1 sign-in: email + password, no emails sent ("Confirm email" is off in Supabase).
// Later: email code once a sender is set up, then WhatsApp verification.
export default function SignIn() {
  const top = useSafeAreaInsets().top;
  const { setDemo } = useSession();
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const ok = email.includes('@') && password.length >= 8;

  const go = async () => {
    setBusy(true); setErr(null);
    const creds = { email: email.trim(), password };
    const { error } = mode === 'up' ? await supabase.auth.signUp(creds) : await supabase.auth.signInWithPassword(creds);
    setBusy(false);
    if (error) setErr(error.message); else router.replace('/');
  };
  const input = { height: 52, borderRadius: 12, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 16, fontFamily: fonts.body, fontSize: 16, marginTop: 12 } as const;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: top + 60, paddingHorizontal: space.screen }}>
      <Txt style={{ fontFamily: fonts.display, fontSize: 30, letterSpacing: 0.5 }}>PADEL SCORE <Txt style={{ fontFamily: fonts.display, fontSize: 30, color: colors.cyan }}>//</Txt> IL</Txt>
      <Txt style={{ color: colors.body, marginTop: 8, fontSize: 15 }}>Your level, your scores and your crew's ranking.</Txt>
      <TextInput value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={colors.muted} autoCapitalize="none" autoComplete="email" keyboardType="email-address" style={[input, { marginTop: 40 }]} />
      <TextInput value={password} onChangeText={setPassword} placeholder={mode === 'up' ? 'Password (8+ characters)' : 'Password'} placeholderTextColor={colors.muted} secureTextEntry autoComplete={mode === 'up' ? 'new-password' : 'current-password'} onSubmitEditing={() => ok && go()} style={input} />
      <Button title={busy ? '…' : mode === 'up' ? 'Create account' : 'Sign in'} disabled={busy || !ok} onPress={go} style={{ marginTop: 12, height: 52 }} />
      {err && <Txt style={{ color: colors.loss, marginTop: 12 }}>{err}</Txt>}
      <Pressable onPress={() => { setMode(mode === 'in' ? 'up' : 'in'); setErr(null); }} style={{ marginTop: 16 }}>
        <Muted>{mode === 'in' ? 'New here? ' : 'Have an account? '}<Txt style={{ color: colors.cyan }}>{mode === 'in' ? 'Create an account' : 'Sign in'}</Txt></Muted>
      </Pressable>
      <Pressable onPress={() => { setDemo(true); router.replace('/'); }} style={{ marginTop: 32 }}>
        <Txt style={{ color: colors.cyan }}>Look around with sample data</Txt>
      </Pressable>
    </View>
  );
}
