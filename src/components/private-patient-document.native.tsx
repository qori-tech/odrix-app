import type { StoredDocument } from '@/lib/patient-document-model';
import { NativePrivateAttachment } from './native-private-attachment';
export function PrivatePatientDocument({document}:{document:StoredDocument}) { return <NativePrivateAttachment record={document} kind="document"/>; }
