import { SERVICE_CURRENCIES, type ServiceCurrency } from '../components/service-model.ts';
export const POSITIONS = [
  { value: 'dentist', label: 'Odontólogo' },
  { value: 'administrator', label: 'Administrador' },
  { value: 'both', label: 'Ambos' },
] as const;
export const COUNTRIES = [
  ['AR','Argentina'],['BO','Bolivia'],['BR','Brasil'],['CL','Chile'],['CO','Colombia'],
  ['CR','Costa Rica'],['CU','Cuba'],['EC','Ecuador'],['SV','El Salvador'],['ES','España'],
  ['US','Estados Unidos'],['GT','Guatemala'],['HN','Honduras'],['MX','México'],
  ['NI','Nicaragua'],['PA','Panamá'],['PY','Paraguay'],['PE','Perú'],['PR','Puerto Rico'],
  ['DO','República Dominicana'],['UY','Uruguay'],['VE','Venezuela'],
] as const;
export const CURRENCY_LABELS: Record<ServiceCurrency,string> = {USD:'Dólares',VES:'Bolívares',BOB:'Bolivianos',EUR:'Euros'};
export type OnboardingDraft = { fullName:string; phone:string; position:typeof POSITIONS[number]['value']; clinicName:string; country:string; currency:ServiceCurrency };
const TIMEZONE_COUNTRIES: Record<string,string> = {
  'America/La_Paz':'BO','America/Caracas':'VE','America/Lima':'PE','America/Bogota':'CO',
  'America/Mexico_City':'MX','America/Santiago':'CL','America/Argentina/Buenos_Aires':'AR',
  'America/Buenos_Aires':'AR','America/Guayaquil':'EC','America/Sao_Paulo':'BR',
  'America/Montevideo':'UY','America/Asuncion':'PY','America/Costa_Rica':'CR',
  'America/Panama':'PA','America/Guatemala':'GT','America/Tegucigalpa':'HN',
  'America/El_Salvador':'SV','America/Managua':'NI','America/Havana':'CU',
  'America/Puerto_Rico':'PR','America/Santo_Domingo':'DO','Europe/Madrid':'ES',
  'Atlantic/Canary':'ES','America/New_York':'US','America/Chicago':'US',
  'America/Denver':'US','America/Los_Angeles':'US',
};
export function suggestedCurrency(country:string):ServiceCurrency { return country==='BO'?'BOB':country==='VE'?'VES':country==='ES'?'EUR':'USD'; }
export function suggestedCountry(timezone:string|null,locale:string):string {
  const fromTimezone=timezone?TIMEZONE_COUNTRIES[timezone]:undefined;
  if(fromTimezone)return fromTimezone;
  const region=locale.replace(/_/g,'-').split('-').find((part,index)=>index>0&&/^[A-Z]{2}$/i.test(part))?.toUpperCase();
  return COUNTRIES.some(([code])=>code===region)?region!:'';
}
export function clinicCurrency(value:unknown):ServiceCurrency { return (SERVICE_CURRENCIES as readonly unknown[]).includes(value)?value as ServiceCurrency:'USD'; }
export function validateOnboarding(draft:OnboardingDraft,step:1|2=2):string {
  const fullName=draft.fullName.trim().replace(/\s+/g,' ');
  if(fullName.length<3||fullName.length>120)return 'Escribe tu nombre completo (entre 3 y 120 caracteres).';
  const phone=draft.phone.trim();
  if(phone&&(phone.length>40||!/^[+\d ().-]+$/.test(phone)||phone.replace(/\D/g,'').length<7||phone.replace(/\D/g,'').length>15))return 'Revisa el teléfono: debe tener entre 7 y 15 dígitos.';
  if(!POSITIONS.some(item=>item.value===draft.position))return 'Selecciona tu cargo.';
  if(step===1)return '';
  if(draft.clinicName.trim().length<3||draft.clinicName.trim().length>120)return 'Escribe el nombre de tu clínica (entre 3 y 120 caracteres).';
  if(!COUNTRIES.some(([code])=>code===draft.country))return 'Selecciona el país de tu clínica.';
  if(!SERVICE_CURRENCIES.includes(draft.currency))return 'Selecciona una moneda de trabajo.';
  return '';
}
export function onboardingPayload(draft:OnboardingDraft,timezone:string) {
  const invalid=validateOnboarding(draft);if(invalid)throw new Error(invalid);
  if(!timezone.trim())throw new Error('No se pudo detectar la zona horaria.');
  return {p_full_name:draft.fullName.trim().replace(/\s+/g,' '),p_phone:draft.phone.trim(),p_position:draft.position,p_clinic_name:draft.clinicName.trim(),p_country:draft.country,p_currency:draft.currency,p_timezone:timezone};
}
export function onboardingError(error:unknown):string {
  const code=(error as {code?:string})?.code;
  if(code==='22023'&&(error as {message?:string})?.message==='Invalid configuration revision')return 'Falta aplicar la actualización 028 en Supabase para completar la creación de tu clínica.';
  if(['PGRST202','PGRST205','42P01','42703','42883'].includes(code??''))return 'Falta activar la actualización 027 de configuración inicial en Supabase.';
  if(code==='22023'||code==='23514')return 'Revisa tu nombre, teléfono y los datos de tu clínica.';
  if(code==='42501')return 'Tu sesión cambió. Inicia sesión de nuevo para crear tu clínica.';
  return 'No se pudo completar la configuración. Revisa la conexión y reintenta; tus datos no se duplicarán.';
}
