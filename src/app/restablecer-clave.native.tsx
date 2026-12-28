import { NativeAccountLinkGate } from '@/components/native-account-link-gate';
import { PasswordScreen } from '@/components/password-screen';
export default function ResetPassword() {
  return <NativeAccountLinkGate flow="recovery">{() => <PasswordScreen mode="reset" />}</NativeAccountLinkGate>;
}
