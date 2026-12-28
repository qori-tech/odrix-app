import {Text} from 'react-native';
import type {StoredDocument} from '@/lib/patient-document-model';
export function PrivatePatientDocument({document}:{document:StoredDocument}){return <Text>Consulta {document.original_name} desde la versión web.</Text>;}
