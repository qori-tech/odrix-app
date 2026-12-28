import { Redirect } from 'expo-router';
import { AuthLoading, useAuth } from '@/components/auth-provider';
export default function ConfirmAccount() {
  const { loading, session } = useAuth();
  if (loading) return <AuthLoading />;
  return <Redirect href={session ? '/dashboard' : '/'} />;
}
