import { getSupabase } from './supabase';
import { onboardingPayload, type OnboardingDraft } from './clinic-onboarding-model';

export type StoredClinic = {
  id: string; owner_id: string; name: string; phone: string;
  address: string; timezone: string; created_at: string;
  country_code?: string | null; default_currency?: string; owner_position?: string | null; onboarding_completed_at?: string | null;
};
export type StoredMembership = { clinic_id: string; user_id: string; role_id: string; created_at: string };
export type StoredRole = { id: string; clinic_id: string; name: string; permissions: string[] };

/** RLS determines visibility. No caller-supplied user/owner IDs are trusted here. */
export async function listMyClinics(): Promise<StoredClinic[]> {
  const { data, error } = await getSupabase().from('clinics').select('*').order('created_at');
  if (error) throw error;
  return data ?? [];
}

export async function createMyClinic(name: string, timezone: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('create_clinic', { clinic_name: name.trim(), clinic_timezone: timezone });
  if (error) throw error;
  if (typeof data !== 'string') throw new Error('No se pudo identificar la clínica creada.');
  return data;
}

export async function getClinicAccess(clinicId: string): Promise<{ roles: StoredRole[]; memberships: StoredMembership[] }> {
  const [roles, memberships] = await Promise.all([
    getSupabase().from('clinic_roles').select('id,clinic_id,name,permissions').eq('clinic_id', clinicId),
    getSupabase().from('clinic_memberships').select('clinic_id,user_id,role_id,created_at').eq('clinic_id', clinicId),
  ]);
  if (roles.error) throw roles.error;
  if (memberships.error) throw memberships.error;
  return { roles: roles.data ?? [], memberships: memberships.data ?? [] };
}

export async function completeClinicOnboarding(draft: OnboardingDraft, timezone: string): Promise<string> {
  const { data, error } = await getSupabase().rpc('complete_clinic_onboarding', onboardingPayload(draft, timezone));
  if (error) throw error;
  if (typeof data !== 'string') throw new Error('Clinic creation unavailable');
  return data;
}
