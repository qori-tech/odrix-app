import type {ClinicSettings} from '../components/clinic-settings';
export const BRAND_BUCKET='nego-clinic-branding';
export const WEEK_DAYS=['Lunes','Martes','Miércoles','Jueves','Viernes','Sábado','Domingo'] as const;
export type StoredClinicSettings={id:string;name:string;phone:string;address:string;timezone:string;schedule:ClinicSettings['schedule'];duration:number;buffer:number;logo_path:string|null;cover_path:string|null;config_revision:number};
export function validateSettingsData(s:ClinicSettings){
 if(s.name.trim().length<3||s.name.trim().length>120||s.phone.trim().length>50||s.address.trim().length>500)return 'Revisa el nombre (3–120 caracteres), teléfono y dirección.';
 if(s.schedule.length!==7)return 'Configura los siete días de la semana.';
 const valid=(v:string,closing=false)=>/^([01]\d|2[0-3]):[0-5]\d$/.test(v)||(closing&&v==='24:00');
 for(let i=0;i<7;i++){const d=s.schedule[i];if(d.day!==WEEK_DAYS[i]||typeof d.open!=='boolean'||!valid(d.from)||!valid(d.to,true)||(d.open&&d.from>=d.to))return `Revisa el horario de ${WEEK_DAYS[i]}.`;}
 if(![15,30,45,60].includes(s.duration)||![0,5,10,15].includes(s.buffer))return 'Revisa la duración y el tiempo entre citas.';
 return '';
}
export function settingsPayload(clinicId:string,s:ClinicSettings,revision:number,logo:string|null,cover:string|null){return{p_clinic_id:clinicId,p_name:s.name.trim(),p_phone:s.phone.trim(),p_address:s.address.trim(),p_schedule:s.schedule.map(d=>({day:d.day,open:d.open,from:d.from,to:d.to})),p_duration:s.duration,p_buffer:s.buffer,p_logo:logo,p_cover:cover,p_expected_revision:revision};}
export function imageDataInfo(value:string){const match=/^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/]+={0,2})$/.exec(value);if(!match||match[2].length%4!==0)throw new Error('Selecciona una imagen PNG, JPG o WEBP válida.');const bytes=match[2].length/4*3-(match[2].endsWith('==')?2:match[2].endsWith('=')?1:0);if(bytes<1||bytes>5*1024*1024)throw new Error('Cada imagen admite hasta 5 MB.');return{mime:match[1],bytes,extension:match[1]==='image/jpeg'?'jpg':match[1].split('/')[1]};}
export function settingsError(error:unknown){const code=(error as{code?:string})?.code;if(code==='42501')return 'No tienes permiso para modificar la configuración de esta clínica.';if(code==='40001')return 'La configuración cambió. Descarta y recarga para editar la versión actual.';if(['PGRST202','PGRST205','42P01','42703'].includes(code??''))return 'Falta activar la migración de configuración en Supabase.';if(code==='22023'||code==='23514')return 'Revisa los datos, horarios y las imágenes de la clínica.';return 'No se pudo guardar o consultar la configuración. Revisa la conexión y reintenta.';}
