import { NativeAccountLinkGate } from '@/components/native-account-link-gate';
import { EmailChangeScreen } from '@/components/email-change-screen';
export default function ConfirmEmail() {
  return <NativeAccountLinkGate flow="email_change">{() => <EmailChangeScreen confirmation />}</NativeAccountLinkGate>;
}
