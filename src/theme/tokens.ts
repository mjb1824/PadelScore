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
  track: 'rgba(143,166,191,0.2)', // behind progress bars
  outline: 'rgba(143,166,191,0.35)', // secondary buttons, unselected chips
  limeTint: 'rgba(212,255,58,0.08)', // your row, a picked answer
  limeOutline: 'rgba(212,255,58,0.45)',
  cyanTint: 'rgba(77,243,255,0.08)',
  lossTint: 'rgba(255,159,90,0.10)',
} as const;

export const fonts = {
  display: 'SpaceGrotesk_700Bold',
  body: 'Inter_400Regular',
  bodyBold: 'Inter_600SemiBold',
  mono: 'JetBrainsMono_500Medium',
} as const;

export const radius = { card: 16, button: 12, pill: 999 } as const;
export const space = { screen: 20 } as const;
