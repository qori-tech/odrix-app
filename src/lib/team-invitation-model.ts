export type TeamInvitation = { id: string; email: string; name: string; role_id: string; status: 'pending' | 'accepted' | 'revoked'; delivery: 'sending' | 'sent' | 'failed' | 'existing_account'; expires_at: string };
export function teamInvitationOutcome(delivery: TeamInvitation['delivery']) {
  if (delivery === 'sent') return { action: 'close' as const, message: 'Invitación enviada. El miembro tendrá acceso cuando la acepte.' };
  if (delivery === 'existing_account') return { action: 'link' as const, message: 'Esta cuenta ya está registrada. Confirma Vincular cuenta para darle acceso con el rol elegido. Su contraseña no cambia.' };
  return { action: 'retry' as const, message: delivery === 'sending' ? 'El envío sigue en proceso. Consulta las invitaciones antes de reintentar.' : 'No se pudo enviar el correo. Reintenta sin cambiar los datos o revoca la invitación pendiente.' };
}
export function invitationDeliveryLabel(value: TeamInvitation['delivery']) {
  return { sending: 'Envío en proceso', sent: 'Correo enviado', failed: 'No se pudo enviar', existing_account: 'Cuenta existente · usa Vincular cuenta' }[value];
}
export function invitationError(error: unknown) {
  const code = (error as { code?: string })?.code;
  if (['function_not_deployed', 'NOT_FOUND'].includes(code ?? '')) return 'Falta desplegar la función invite-team-member en Supabase.';
  if (code === 'configuration_required') return 'Configura APP_WEB_URL en los secretos de Edge Functions (por ejemplo, http://localhost:8081, sin barra final).';
  if (code === 'origin_denied') return 'La dirección de esta app no coincide con APP_WEB_URL en Supabase.';
  if (code === 'sign_in_required') return 'No se pudo verificar tu sesión. Inicia sesión de nuevo y revisa el despliegue de la función.';
  if (code === 'function_unreachable') return 'No se pudo contactar con invite-team-member. Comprueba que esté desplegada y que APP_WEB_URL coincida con la dirección de la app.';
  if (code === 'delivery_unconfirmed') return 'No se pudo confirmar el envío. Revisa las invitaciones pendientes antes de reintentar.';
  if (['PGRST202', 'PGRST205', '42P01'].includes(code ?? '')) return 'Falta activar la migración 025 de invitaciones en Supabase.';
  return code === '42501' ? 'Solo el propietario puede invitar miembros.' : code === '23505' ? 'Ya hay una invitación pendiente para este correo. Revísala antes de crear otra.' : code === 'P0025' ? 'Se alcanzó el límite diario de invitaciones.' : code === '40001' ? 'Los datos cambiaron. Cierra el formulario y vuelve a intentarlo.' : 'No se pudo completar la invitación. Revisa la conexión y la configuración de invitaciones en Supabase.';
}
