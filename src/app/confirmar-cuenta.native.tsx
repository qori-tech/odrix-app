import { Redirect } from 'expo-router';
import { NativeAccountLinkGate } from '@/components/native-account-link-gate';
export default function ConfirmAccount() {
  return <NativeAccountLinkGate flow="signup">{() => <Redirect href="/dashboard" />}</NativeAccountLinkGate>;
}
