import '@/global.css';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider } from '@/components/auth-provider';

export default function WebLayout() {
  return (
    <AuthProvider>
      <Stack screenOptions={{ headerShown: false, animation: 'none' }} />
      <StatusBar style="light" />
    </AuthProvider>
  );
}
