import { NATIVE_AUTH_BASE, nativeAccountRedirect } from './native-account-link-model.ts';
export const RECOVERY_SENT = 'Si el correo corresponde a una cuenta, recibirás un enlace para restablecer tu contraseña.';

export function validateRecoveryEmail(email: string): string {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? '' : 'Introduce un correo electrónico válido.';
}

export function validateNewPassword(password: string, confirmation: string, current?: string): string {
  if (password.length < 8) return 'Usa una contraseña de al menos 8 caracteres.';
  if (password.length > 128) return 'Usa una contraseña de hasta 128 caracteres.';
  if (password !== confirmation) return 'Las contraseñas no coinciden.';
  if (current !== undefined && !current) return 'Introduce tu contraseña actual.';
  if (current !== undefined && password === current) return 'Elige una contraseña diferente a la actual.';
  return '';
}

/** Fixed callback path: never accept a return URL from query parameters. */
export function recoveryRedirect(base: string): string {
  if (base === NATIVE_AUTH_BASE) return nativeAccountRedirect('recovery');
  const url = new URL(base);
  if (url.username || url.password || (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1'].includes(url.hostname)))) {
    throw new Error('Configura una URL web segura para recuperar la contraseña.');
  }
  return `${url.origin}/restablecer-clave`;
}
