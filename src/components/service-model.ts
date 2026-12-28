export const SERVICE_CURRENCIES = ['USD', 'VES', 'BOB', 'EUR'] as const;
export type ServiceCurrency = (typeof SERVICE_CURRENCIES)[number];
export const SERVICE_DURATIONS = [15, 30, 45, 60, 90, 120];
export type ClinicService = { id: string; name: string; description: string; priceCents: number; currency: ServiceCurrency; duration: number; active: boolean; revision?: number };
export type ServiceDraft = Omit<ClinicService, 'priceCents'> & { price: string };
export const normalizeServiceName = (value: string) => value.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/\s+/g, ' ').toLocaleLowerCase('es');
export function parseServicePrice(value: string): number | null {
  if (!/^\d{1,9}([.,]\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction = ''] = value.trim().replace(',', '.').split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
export const serviceMoney = (cents: number, currency: ServiceCurrency) => `${currency} ${new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100)}`;
export function validateService(draft: ServiceDraft, services: ClinicService[]) {
  if (draft.name.trim().replace(/\s+/g, ' ').length < 3 || draft.name.trim().replace(/\s+/g, ' ').length > 120) return 'Escribe un nombre de entre 3 y 120 caracteres.';
  if (draft.description.trim().length > 2000) return 'La descripción admite hasta 2000 caracteres.';
  if (services.some(service => service.id !== draft.id && normalizeServiceName(service.name) === normalizeServiceName(draft.name))) return 'Ya existe un servicio con este nombre. Puedes editarlo o reactivarlo.';
  if (parseServicePrice(draft.price) === null) return 'Introduce un precio válido, sin negativos y con un máximo de dos decimales.';
  if (!SERVICE_CURRENCIES.includes(draft.currency)) return 'Selecciona una moneda válida.';
  if (!SERVICE_DURATIONS.includes(draft.duration)) return 'Selecciona una duración válida.';
  return '';
}
