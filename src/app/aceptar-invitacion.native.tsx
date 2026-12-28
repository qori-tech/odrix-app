import { NativeAccountLinkGate } from '@/components/native-account-link-gate';
import AcceptInvitation from '@/components/accept-invitation-screen';
export default function NativeInvitation() {
  return <NativeAccountLinkGate flow="invite">{result => <AcceptInvitation invitationId={result.invitationId} skipVerification />}</NativeAccountLinkGate>;
}
