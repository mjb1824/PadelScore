import * as Linking from 'expo-linking';
import { router } from 'expo-router';
import { Platform } from 'react-native';
import { useState } from 'react';
import { Pressable, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSession } from '@/lib/session';
import { supabase } from '@/lib/supabase';
import { colors, fonts, space } from '@/theme/tokens';
import { Button, Muted, Txt } from '@/ui/kit';

// v1 interim sign-in by email. Supabase's default email has a sign-in link only; once custom SMTP is set up,
// the template adds {{ .Token }} and the 6-digit code box below works too. WhatsApp verification comes later.
const redirectTo = Platform.OS === 'web' && typeof window !== 'undefined' ? window.location.origin : Linking.createURL('/');
export default function SignIn() {
  const top = useSafeAreaInsets().top;
  const { setDemo } = useSession();
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const send = async () => {
    setBusy(true); setErr(null);
    const { error } = await supabase.auth.signInWithOtp({ email: email.trim(), options: { shouldCreateUser: true, emailRedirectTo: redirectTo } });
    setBusy(false); if (error) setErr(error.message); else setSent(true);
  };
  const verify = async () => {
    setBusy(true); setErr(null);
    const { error } = await supabase.auth.verifyOtp({ email: email.trim(), token: code.trim(), type: 'email' });
    setBusy(false); if (error) setErr(error.message); else router.replace('/');
  };
  const input = { height: 52, borderRadius: 12, backgroundColor: colors.surface, color: colors.text, paddingHorizontal: 16, fontFamily: fonts.body, fontSize: 16, marginTop: 12 } as const;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: top + 60, paddingHorizontal: space.screen }}>
      <Txt style={{ fontFamily: fonts.display, fontSize: 30, letterSpacing: 0.5 }}>PADEL SCORE <Txt style={{ fontFamily: fonts.display, fontSize: 30, color: colors.cyan }}>//</Txt> IL</Txt>
      <Txt style={{ color: colors.body, marginTop: 8, fontSize: 15 }}>Your level, your scores and your crew's ranking.</Txt>
      {!sent ? (
        <>
          <TextInput value={email} onChangeText={setEmail} placeholder="Email" placeholderTextColor={colors.muted} autoCapitalize="none" keyboardType="email-address" style={[input, { marginTop: 40 }]} />
          <Button title={busy ? 'Sending…' : 'Send me a code'} disabled={busy || !email.includes('@')} onPress={send} style={{ marginTop: 12, height: 52 }} />
        </>
      ) : (
        <>
          <Txt style={{ marginTop: 40, fontSize: 16, fontFamily: fonts.bodyBold }}>Check your email</Txt>
          <Muted style={{ marginTop: 4 }}>We sent a sign-in link to {email}. Open it on this device. If the email has a 6-digit code instead, enter it here.</Muted>
          <TextInput value={code} onChangeText={setCode} placeholder="123456" placeholderTextColor={colors.muted} keyboardType="number-pad" maxLength={6} style={[input, { letterSpacing: 8, fontFamily: fonts.display, fontSize: 22 }]} />
          <Button title={busy ? 'Checking…' : 'Sign in with code'} disabled={busy || code.length < 6} onPress={verify} style={{ marginTop: 12, height: 52 }} />
          <Pressable onPress={() => setSent(false)}><Muted style={{ marginTop: 12 }}>Use a different email</Muted></Pressable>
        </>
      )}
      {err && <Txt style={{ color: colors.loss, marginTop: 12 }}>{err}</Txt>}
      <Pressable onPress={() => { setDemo(true); router.replace('/'); }} style={{ marginTop: 32 }}>
        <Txt style={{ color: colors.cyan }}>Look around with sample data</Txt>
      </Pressable>
    </View>
  );
}
