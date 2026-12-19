import { useLocalSearchParams } from 'expo-router';
import { players } from '@/data/sample';
import { ProfileView } from '@/ui/ProfileView';
export default function Player() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return <ProfileView p={players[id] ?? players.amit} />;
}
