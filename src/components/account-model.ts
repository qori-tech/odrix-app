import type { User } from '@supabase/supabase-js';

export type AccountProfile = { memberId: string; name: string; email: string; phone: string; photo?: string; theme: 'light' | 'dark' | 'system'; notifications: Record<'citas' | 'agenda' | 'pacientes' | 'equipo', boolean> };
// A private account photo must never be reused for another team member.
export function accountPhotoForMember(profile: Pick<AccountProfile, 'memberId' | 'photo'>, memberId: string) {
  return memberId && profile.memberId === memberId ? profile.photo : undefined;
}
export const DEFAULT_ACCOUNT_PROFILE: AccountProfile = { memberId: '', name: 'Mi cuenta', email: '', phone: '', theme: 'light', notifications: { citas: true, agenda: true, pacientes: false, equipo: true } };
export function accountProfileForUser(user: Pick<User, 'id' | 'email' | 'phone' | 'user_metadata'>): AccountProfile {
  const metadataName = user.user_metadata?.full_name ?? user.user_metadata?.name;
  const name = typeof metadataName === 'string' && metadataName.trim() ? metadataName.trim() : user.email?.split('@')[0] || 'Mi cuenta';
  return { ...DEFAULT_ACCOUNT_PROFILE, memberId: user.id, name, email: user.email ?? '', phone: user.phone ?? '', notifications: { ...DEFAULT_ACCOUNT_PROFILE.notifications } };
}
export function accountInitials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return parts.length ? `${parts[0][0]}${parts.length > 1 ? parts[parts.length - 1][0] : ''}`.toLocaleUpperCase('es') : 'U';
}
export function validateAccount(profile: AccountProfile) {
  if (profile.name.trim().length < 3) return 'Escribe tu nombre completo.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profile.email.trim())) return 'Introduce un correo electrónico válido.';
  if (profile.phone.trim() && (!/^[+\d\s().-]+$/.test(profile.phone.trim()) || profile.phone.replace(/\D/g, '').length < 7 || profile.phone.replace(/\D/g, '').length > 15)) return 'Revisa el teléfono: debe tener entre 7 y 15 dígitos.';
  return '';
}

