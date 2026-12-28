export type NotificationSettings = {
  reminderTime: string;
  channels: { email: boolean; whatsapp: boolean; staff: boolean };
  internal: { nueva: boolean; cancelada: boolean; paciente: boolean; resumen: boolean };
  confirmations: { pedir: boolean; whatsapp: boolean; pendiente: boolean };
  deadline: string;
};

export const DEFAULT_NOTIFICATION_SETTINGS: NotificationSettings = {
  reminderTime: '24',
  channels: { email: true, whatsapp: true, staff: false },
  internal: { nueva: true, cancelada: true, paciente: false, resumen: true },
  confirmations: { pedir: true, whatsapp: true, pendiente: true },
  deadline: '24',
};

export function validateNotificationSettings(value: NotificationSettings): string | null {
  const object = (item: unknown): item is Record<string, unknown> => !!item && typeof item === 'object' && !Array.isArray(item);
  if (!object(value) || Object.keys(value).sort().join(',') !== 'channels,confirmations,deadline,internal,reminderTime') return 'Las preferencias están incompletas.';
  for (const [key, keys] of [['channels', ['email', 'whatsapp', 'staff']], ['internal', ['nueva', 'cancelada', 'paciente', 'resumen']], ['confirmations', ['pedir', 'whatsapp', 'pendiente']]] as const) {
    const group: unknown = value[key];
    if (!object(group) || Object.keys(group).sort().join(',') !== [...keys].sort().join(',') || keys.some(item => typeof group[item] !== 'boolean')) return 'Revisa los canales y las reglas de notificación.';
  }
  if (!['48', '24', '4', '1'].includes(value.reminderTime) || !['48', '24', '12', '6'].includes(value.deadline)) return 'Selecciona un plazo válido.';
  if (!value.confirmations.pedir) return null;
  if (!value.channels.email && !value.channels.whatsapp) return 'Activa correo o WhatsApp para pedir confirmación.';
  if (value.confirmations.whatsapp && !value.channels.whatsapp) return 'Activa el canal WhatsApp o desactiva la confirmación por WhatsApp.';
  if (Number(value.deadline) > Number(value.reminderTime)) return 'El plazo para confirmar debe ser igual o posterior al envío del recordatorio.';
  return null;
}
