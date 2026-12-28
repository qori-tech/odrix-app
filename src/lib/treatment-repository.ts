import { getSupabase } from './supabase';
import { treatmentPayload, type StoredPlan } from './treatment-model';

export async function listTreatmentPlans(clinicId: string): Promise<StoredPlan[]> {
  const rows: StoredPlan[]=[];
  for (let start=0; ; start+=500) {
    const { data,error }=await getSupabase().rpc('get_treatment_plans',{ p_clinic_id: clinicId }).order('created_at',{ ascending: false }).order('id').range(start,start+499);
    if (error) throw error;
    rows.push(...(data??[]));
    if (!data || data.length<500) break;
  }
  return rows;
}
export async function saveTreatmentPlan(payload: ReturnType<typeof treatmentPayload>): Promise<StoredPlan> {
  const { data,error }=await getSupabase().rpc('save_treatment_plan',payload).single<StoredPlan>();
  if (error) throw error;
  return data;
}
