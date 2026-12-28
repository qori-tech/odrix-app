import type {SessionPhoto} from './session-photo-model.ts';

type Patient={id?:string;name:string};
type Session={id:string;date:string;planId?:string;procedure:string};
type Plan={id:string;title:string};
export type ClinicGalleryItem={photo:SessionPhoto;patientId:string;patientName:string;planKey:string;planTitle:string;date:string|null;procedure:string};
export type GalleryOption={id:string;label:string;count:number};

export function clinicGalleryItems(clinicId:string,photos:readonly SessionPhoto[],patients:readonly Patient[],sessions:Record<string,Session[]>,plans:Record<string,Plan[]>):ClinicGalleryItem[] {
  const people=new Map(patients.filter(p=>p.id).map(p=>[p.id!,p]));
  const sessionIndex=new Map<string,Session>();
  const planIndex=new Map<string,Plan>();
  for(const [patientId,rows] of Object.entries(sessions))for(const row of rows)sessionIndex.set(`${patientId}:${row.id}`,row);
  for(const [patientId,rows] of Object.entries(plans))for(const row of rows)planIndex.set(`${patientId}:${row.id}`,row);
  return photos.flatMap(photo=>{
    const patient=people.get(photo.patient_id);
    if(photo.clinic_id!==clinicId||photo.state!=='ready'||!patient)return [];
    const session=sessionIndex.get(`${photo.patient_id}:${photo.session_id}`);
    const plan=session?.planId?planIndex.get(`${photo.patient_id}:${session.planId}`):undefined;
    return [{photo,patientId:photo.patient_id,patientName:patient.name,
      planKey:!session?'unlinked':session.planId?`plan:${session.planId}`:'general',
      planTitle:!session?'Sesión no disponible':session.planId?(plan?.title??'Tratamiento no disponible'):'Atención general',
      date:session?.date??null,procedure:session?.procedure??''}];
  });
}
export function galleryOptions(items:readonly ClinicGalleryItem[],patientId='all') {
  const patients=new Map<string,GalleryOption>();
  const treatments=new Map<string,GalleryOption>();
  for(const item of items){
    const patient=patients.get(item.patientId);
    patients.set(item.patientId,{id:item.patientId,label:item.patientName,count:(patient?.count??0)+1});
    if(patientId!=='all'&&item.patientId!==patientId)continue;
    const plan=treatments.get(item.planKey);
    const label=patientId==='all'&&item.planKey.startsWith('plan:')?`${item.planTitle} · ${item.patientName}`:item.planTitle;
    treatments.set(item.planKey,{id:item.planKey,label,count:(plan?.count??0)+1});
  }
  const alphabetic=(a:GalleryOption,b:GalleryOption)=>a.label.localeCompare(b.label,'es',{sensitivity:'base'});
  return {patients:[...patients.values()].sort(alphabetic),treatments:[...treatments.values()].sort(alphabetic)};
}
export function filterGallery(items:readonly ClinicGalleryItem[],patientId:string,planKey:string,newest=true) {
  return items.filter(item=>(patientId==='all'||item.patientId===patientId)&&(planKey==='all'||item.planKey===planKey))
    .sort((a,b)=>((a.date??a.photo.created_at.slice(0,10)).localeCompare(b.date??b.photo.created_at.slice(0,10))||a.photo.created_at.localeCompare(b.photo.created_at)||a.photo.id.localeCompare(b.photo.id))*(newest?-1:1));
}
