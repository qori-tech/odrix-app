import type { SessionPhoto } from '@/lib/session-photo-model';
import { NativePrivateAttachment } from './native-private-attachment';
export function PrivateSessionPhoto({photo}:{photo:SessionPhoto}) { return <NativePrivateAttachment record={photo} kind="photo"/>; }
