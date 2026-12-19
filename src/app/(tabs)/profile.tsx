import { players } from '@/data/sample';
import { ProfileView } from '@/ui/ProfileView';
export default function Profile() { return <ProfileView p={players.me} own />; }
