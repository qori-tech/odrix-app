export function validateAuthForm(mode: 'signin' | 'signup', email: string, password: string, confirmation = ''): string {
  if (!email.trim() || !password) return 'Completa tu correo y contraseña para continuar.';
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) return 'Introduce un correo electrónico válido.';
  if (mode === 'signup' && password.length < 8) return 'Usa una contraseña de al menos 8 caracteres.';
  if (mode === 'signup' && password !== confirmation) return 'Las contraseñas no coinciden.';
  return '';
}
export function authErrorMessage(error: unknown): string {
  const value = error && typeof error === 'object' ? error as { code?: string; status?: number; name?: string } : {};
  if (value.code === 'account_link_build_required') return 'Este enlace necesita la app de Odrix instalada. No puede regresar a Expo Go.';
  if (value.code === 'account_link_account_choice') return 'Hay otra sesión abierta. Cierra esa sesión para continuar con la cuenta de este enlace.';
  if (value.code === 'account_link_invalid') return 'El enlace no es válido, ha vencido o no corresponde a esta operación. Solicita uno nuevo.';
  if (value.code === 'account_link_busy') return 'Ya se está verificando un enlace. Espera a que termine.';
  if (value.code === 'google_provider_disabled' || value.code === 'provider_disabled') return 'Google todavía no está habilitado. Por ahora, entra con tu correo y contraseña.';
  if (value.code === 'google_settings_unavailable' || value.name === 'AbortError') return 'No se pudo comprobar el acceso con Google. Revisa la conexión y vuelve a intentarlo.';
  if (value.code === 'google_callback_invalid') return 'No se pudo preparar el acceso con Google. Revisa su configuración en Supabase.';
  if (value.code === 'google_native_build_required') return 'Para usar Google necesitas instalar la app de Odrix. Este acceso no funciona dentro de Expo Go.';
  if (value.code === 'google_auth_cancelled') return 'Cancelaste el acceso con Google. Puedes volver a intentarlo.';
  if (value.code === 'google_native_session_missing') return 'No se pudo verificar el acceso con Google. Vuelve a intentarlo.';
  if (value.code === 'google_auth_in_progress') return 'Ya hay un acceso con Google en curso. Espera a que termine.';
  if (value.code === 'email_exists' || value.code === 'email_conflict_identity_not_deletable') return 'No se puede utilizar ese correo. Prueba con otro.';
  if (value.code === 'email_change_missing') return 'Ya no hay un cambio pendiente. Revisa el estado de tu correo.';
  if (value.code === 'session_not_found' || value.code === 'session_expired') return 'Tu sesión cambió o venció. Inicia sesión de nuevo.';
  if (value.code === 'same_password') return 'Elige una contraseña diferente a la anterior.';
  if (value.code === 'reauthentication_needed') return 'Confirma tu identidad con el código que puedes solicitar abajo.';
  if (value.code === 'reauthentication_not_valid') return 'El código no es válido o ha vencido. Solicita otro e inténtalo de nuevo.';
  if (value.code === 'otp_expired' || value.code === 'flow_state_expired' || value.code === 'flow_state_not_found' || value.code === 'bad_code_verifier') return 'El enlace venció o no corresponde a este navegador. Solicita uno nuevo.';
  if (value.code === 'invalid_credentials') return 'Correo o contraseña incorrectos.';
  if (value.code === 'email_not_confirmed') return 'Confirma tu correo antes de iniciar sesión.';
  if (value.code === 'email_address_not_authorized') return 'Supabase no permite enviar a este correo con el servicio actual. El administrador debe configurar SMTP.';
  if (value.code === 'over_email_send_rate_limit') return 'Se alcanzó el límite de correos de Supabase. Espera antes de reenviar o contacta al administrador.';
  if (value.code === 'signup_disabled') return 'El registro está deshabilitado. Contacta al administrador de la clínica.';
  if (value.code === 'user_already_exists') return 'Esta cuenta ya está registrada. Inicia sesión con tu correo.';
  if (value.code === 'weak_password') return 'La contraseña no cumple los requisitos de seguridad. Usa una más larga y evita contraseñas comunes.';
  if (value.code === 'email_address_invalid') return 'Introduce un correo electrónico válido.';
  if (value.status === 429 || value.code?.includes('rate_limit')) return 'Demasiados intentos. Espera unos minutos y vuelve a intentarlo.';
  if (value.name === 'AuthRetryableFetchError' || value.name === 'TypeError') return 'No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.';
  return 'No se pudo completar la solicitud. Inténtalo de nuevo.';
}
