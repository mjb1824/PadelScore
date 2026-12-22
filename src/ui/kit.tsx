import { ReactNode } from 'react';
import { Pressable, StyleProp, Text as RNText, TextStyle, View, ViewStyle } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, fonts, radius, space } from '@/theme/tokens';

type TP = { children: ReactNode; style?: StyleProp<TextStyle>; numberOfLines?: number };
export const Txt = ({ children, style, numberOfLines }: TP) => (
  <RNText numberOfLines={numberOfLines} style={[{ color: colors.text, fontFamily: fonts.body, fontSize: 14, lineHeight: 20 }, style]}>{children}</RNText>
);
export const Muted = ({ children, style }: TP) => <Txt style={[{ color: colors.muted, fontSize: 13 }, style]}>{children}</Txt>;
export const Display = ({ children, style }: TP) => (
  <RNText style={[{ color: colors.text, fontFamily: fonts.display, fontSize: 20 }, style]}>{children}</RNText>
);
export const Label = ({ children, color = colors.muted }: { children: ReactNode; color?: string }) => (
  <RNText style={{ fontFamily: fonts.mono, fontSize: 10, letterSpacing: 1.5, color }}>{String(children).toUpperCase()}</RNText>
);

/** PADEL SCORE // IL */
export const Logo = ({ size = 18, style }: { size?: number; style?: StyleProp<TextStyle> }) => (
  <Txt style={[{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 1.3, letterSpacing: 0.5 }, style]}>PADEL SCORE <Txt style={{ fontFamily: fonts.display, fontSize: size, lineHeight: size * 1.3, color: colors.cyan }}>//</Txt> IL</Txt>
);

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 30, marginBottom: 8, paddingHorizontal: space.screen }}>
      <Display>{title}</Display>
      {action ? <Pressable onPress={onAction} hitSlop={10}><Txt style={{ color: colors.cyan }}>{action}</Txt></Pressable> : null}
    </View>
  );
}

export const Hairline = ({ style }: { style?: StyleProp<ViewStyle> }) => (
  <View style={[{ height: 1, backgroundColor: colors.hairline }, style]} />
);

export function Button({ title, onPress, kind = 'primary', disabled, style }: {
  title: string; onPress?: () => void; kind?: 'primary' | 'secondary'; disabled?: boolean; style?: StyleProp<ViewStyle>;
}) {
  const primary = kind === 'primary';
  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [{
        height: 48, borderRadius: radius.button, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18,
        backgroundColor: disabled ? colors.surface : primary ? colors.lime : 'transparent',
        borderWidth: primary ? 0 : 1, borderColor: colors.outline, opacity: pressed ? 0.8 : 1,
      }, style]}
    >
      <Txt style={{ fontFamily: fonts.bodyBold, fontSize: 15, color: disabled ? colors.muted : primary ? colors.onLime : colors.text }}>{title}</Txt>
    </Pressable>
  );
}

export const Card = ({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) => (
  <View style={[{ backgroundColor: colors.surface, borderRadius: radius.card, padding: 16, marginHorizontal: space.screen }, style]}>{children}</View>
);

export function Avatar({ initials, color = colors.muted, size = 34 }: { initials: string; color?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: size / 2, borderWidth: 1.5, borderColor: color, alignItems: 'center', justifyContent: 'center' }}>
      <Txt style={{ fontFamily: fonts.bodyBold, fontSize: size * 0.32 }}>{initials}</Txt>
    </View>
  );
}

export const delta = (d: number) => `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(2)}`;

/** A screen before its data arrives: "Loading…", or what went wrong and a way to try again. */
export function Waiting({ error, onRetry }: { error: string | null; onRetry: () => void }) {
  const top = useSafeAreaInsets().top;
  return (
    <View style={{ flex: 1, backgroundColor: colors.bg, paddingTop: top + 40, paddingHorizontal: space.screen }}>
      {error ? <><Txt style={{ color: colors.loss }}>{error}</Txt><Button title="Try again" kind="secondary" onPress={onRetry} style={{ marginTop: 12 }} /></> : <Muted>Loading…</Muted>}
    </View>
  );
}
