import { useRouter } from 'expo-router';
import { DeleteAccountScreen } from '@/features/profile/delete-account-screen';

export default function DeleteAccount() {
  const router = useRouter();
  return <DeleteAccountScreen onKeep={() => router.back()} />;
}
