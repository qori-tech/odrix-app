import { getSupabase } from './supabase';
import { parseTeamMetrics } from './team-metrics-model';

export async function getClinicTeamMetrics(clinicId: string) {
  const { data, error } = await getSupabase().rpc('get_clinic_team_metrics', { p_clinic_id: clinicId });
  if (error) throw error;
  return parseTeamMetrics(data, clinicId);
}
