import { router } from 'expo-router';

/** Back, or Home when there's nothing to go back to: a screen opened from a WhatsApp link, or after a page refresh. */
export function goBack() {
  if (router.canGoBack()) router.back(); else router.replace('/');
}
