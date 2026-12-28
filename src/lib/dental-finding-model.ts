export type FindingState = 'Hallazgo' | 'Pendiente' | 'Realizado';
export type DentalFinding = { id: string; tooth: number; surfaces: string[]; condition: string; status: FindingState; notes: string; date: string; dentist: string };
export type FindingDraft = Omit<DentalFinding,'id'|'dentist'> & { requestKey: string };
export type StoredFinding = { id: string; clinic_id: string; patient_id: string; tooth: number; surfaces: string[]; condition: string; status: FindingState; notes: string; date: string; request_key: string; recorded_by: string | null; recorded_name: string; created_at: string };
export const DENTAL_CONDITIONS = ['Caries','Restauración','Corona','Endodoncia','Pieza ausente','Extracción','Bracket','Otro'];
export function validTooth(tooth: number) {
  const quadrant = Math.floor(tooth / 10), position = tooth % 10;
  return Number.isInteger(tooth) && ((quadrant >= 1 && quadrant <= 4 && position >= 1 && position <= 8) || (quadrant >= 5 && quadrant <= 8 && position >= 1 && position <= 5));
}
export function toothSurfaces(tooth: number) {
  return ['Pieza completa','Mesial','Distal','Vestibular',[1,2,5,6].includes(Math.floor(tooth / 10)) ? 'Palatina' : 'Lingual',tooth % 10 <= 3 ? 'Incisal' : 'Oclusal'];
}
export function validateFinding(finding: FindingDraft) {
  if (!validTooth(finding.tooth)) return 'Selecciona una pieza dental válida.';
  const parsed = new Date(`${finding.date}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(finding.date) || Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0,10) !== finding.date) return 'Introduce una fecha válida: AAAA-MM-DD.';
  const surfaces = finding.surfaces;
  if (!surfaces.length || new Set(surfaces).size !== surfaces.length || surfaces.some(surface => !toothSurfaces(finding.tooth).includes(surface)) || (surfaces.includes('Pieza completa') && surfaces.length !== 1)) return 'Revisa las superficies de la pieza seleccionada.';
  if (!DENTAL_CONDITIONS.includes(finding.condition) || !['Hallazgo','Pendiente','Realizado'].includes(finding.status)) return 'Revisa el tipo y estado del registro.';
  if (['Pieza ausente','Extracción'].includes(finding.condition) && (surfaces.length !== 1 || surfaces[0] !== 'Pieza completa')) return 'Ese registro corresponde a la pieza completa.';
  if (finding.notes.length > 4000) return 'Las observaciones admiten hasta 4000 caracteres.';
  if (finding.condition === 'Otro' && !finding.notes.trim()) return 'Describe el hallazgo en las observaciones.';
  return '';
}
export function findingPayload(clinicId: string, patientId: string, draft: FindingDraft) {
  return { p_clinic_id: clinicId, p_patient_id: patientId, p_tooth: draft.tooth, p_surfaces: [...draft.surfaces],
    p_condition: draft.condition, p_status: draft.status, p_notes: draft.notes.trim(), p_date: draft.date, p_request_key: draft.requestKey };
}
export function dentalError(error: unknown) {
  const code = (error as { code?: string })?.code;
  if (code === '42501') return 'No tienes acceso clínico al odontograma de este paciente.';
  if (['PGRST202','PGRST205','42P01'].includes(code ?? '')) return 'Falta activar la migración del odontograma en Supabase.';
  if (['22023','23514','22007','22008'].includes(code ?? '')) return 'Revisa la pieza, las superficies, la fecha y las observaciones.';
  return 'No se pudo completar la operación del odontograma. Revisa la conexión y vuelve a intentarlo.';
}
