// Design tokens from the approved screens (canvas "Padel app – Tel Aviv screens").
export const colors = {
  bg: '#060A12',
  surface: '#0B1422',
  surfaceRaised: '#16263A',
  text: '#E8F6FF',
  body: '#C9D8E6',
  muted: '#8FA6BF',
  lime: '#D4FF3A', // your team, primary actions, wins
  onLime: '#0A0F06',
  cyan: '#4DF3FF', // opponents, links
  loss: '#FF9F5A',
  whatsapp: '#25D366',
  hairline: 'rgba(143,166,191,0.16)',
} as const;

export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  body: 'Inter_400Regular',
  bodyBold: 'Inter_600SemiBold',
  mono: 'JetBrainsMono_500Medium',
} as const;

export const radius = { card: 16, button: 12, pill: 999 } as const;
export const space = { screen: 20 } as const;
