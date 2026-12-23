// Which results this player has already seen on this device, so each new level is revealed once.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { firstSeen, isNewer, resultToReveal } from '@/lib/reveal';
import { MatchView } from './models';

const key = (playerId: string) => `padelscore.seen.${playerId}`;

/** The result to open when Home loads, or null. On a device with no record, starts one and reveals nothing. */
export async function nextReveal(playerId: string, confirmed: MatchView[]): Promise<MatchView | null> {
  try {
    const seen = await AsyncStorage.getItem(key(playerId));
    if (seen === null) await AsyncStorage.setItem(key(playerId), firstSeen(confirmed));
    return resultToReveal(confirmed, seen);
  } catch { return null; } // no storage: skip the reveal rather than repeat it on every visit
}

/** Records a result as seen. True if it was new. */
export async function markSeen(playerId: string, confirmedAt: string): Promise<boolean> {
  try {
    const seen = await AsyncStorage.getItem(key(playerId));
    if (!isNewer(confirmedAt, seen)) return false;
    await AsyncStorage.setItem(key(playerId), confirmedAt);
    return true;
  } catch { return false; }
}
