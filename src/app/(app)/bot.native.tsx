import { useRouter } from 'expo-router';
import { PageHeader } from '@/components/dashboard-header';
import { MobileBot } from '@/components/mobile-bot';
export default function NativeBotScreen() {
  const router = useRouter();
  return <MobileBot header={<PageHeader title="Chat" />} onNavigate={href => router.navigate(href)} />;
}
