// Links shared in WhatsApp: /c/<share code> confirms a match, /j/<invite code> joins a crew.
import { Linking, Platform } from 'react-native';
import { setsText } from '@/lib/score';
import { MatchView, Person } from './models';

/** The web app's address: this page's origin on the web, EXPO_PUBLIC_APP_URL in the phone apps. */
export function appUrl(): string {
  if (Platform.OS === 'web' && typeof window !== 'undefined') return window.location.origin;
  return (process.env.EXPO_PUBLIC_APP_URL ?? '').replace(/\/$/, '');
}
export const confirmLink = (code: string) => `${appUrl()}/c/${code}`;

const first = (p: Person) => p.name.split(' ')[0];
const names = (t: [Person, Person]) => t.map(first).join(' & ');

/** "Marco & Yoni 6-4 6-3 Amit & Noa. Tap to confirm: <link>" */
export function confirmMessage(m: MatchView, opts: { reminder?: boolean } = {}): string {
  const score = `${names(m.us)} ${setsText(m.sets)} ${names(m.them)}`;
  if (m.status === 'disputed') {
    return `Our padel match (${m.dateLabel}) is on hold until we agree the score. Mine: ${setsText(m.versions?.mine ?? m.sets)}. Tap to agree or fix it: ${confirmLink(m.shareCode ?? '')}`;
  }
  return `${opts.reminder ? 'Reminder: ' : ''}${score} (${m.dateLabel}). Tap to confirm the score: ${confirmLink(m.shareCode ?? '')}`;
}

/** Opens WhatsApp with the message ready; the person picks the chat. */
export function openWhatsApp(text: string) {
  Linking.openURL(`https://wa.me/?text=${encodeURIComponent(text)}`).catch(() => {});
}

export const joinLink = (code: string) => `${appUrl()}/j/${code}`;
export const inviteMessage = (crew: { name: string; inviteCode: string }) =>
  `Join ${crew.name} on Padel Score // IL. Tap to join: ${joinLink(crew.inviteCode)}`;
