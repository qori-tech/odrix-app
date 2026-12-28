import {useEffect,useRef,useState} from 'react';
import {downloadSessionPhoto} from '@/lib/session-photo-repository';
import {photoError,type SessionPhoto} from '@/lib/session-photo-model';
import {appColor} from './app-colors';

export function PrivateSessionPhoto({photo}:{photo:SessionPhoto}){
  const root=useRef<HTMLDivElement>(null);
  const [view,setView]=useState({visible:false,generation:0});const [attempt,setAttempt]=useState(0);
  const [snapshot,setSnapshot]=useState<{key:string;url:string;error:string}|null>(null);
  const key=`${photo.id}:${view.generation}:${attempt}`;const current=snapshot?.key===key?snapshot:null;
  useEffect(()=>{
    if(!root.current)return;
    if(typeof IntersectionObserver==='undefined'){void Promise.resolve().then(()=>setView(v=>({visible:true,generation:v.generation+1})));return;}
    const observer=new IntersectionObserver(([entry])=>setView(v=>v.visible===entry.isIntersecting?v:{visible:entry.isIntersecting,generation:v.generation+1}),{rootMargin:'150px'});
    observer.observe(root.current);return()=>observer.disconnect();
  },[photo.id]);
  useEffect(()=>{
    if(!view.visible)return;
    let active=true;let localUrl='';
    void downloadSessionPhoto(photo).then(blob=>{if(!active)return;localUrl=URL.createObjectURL(blob);setSnapshot({key,url:localUrl,error:''});})
      .catch(error=>{if(active)setSnapshot({key,url:'',error:photoError(error)});});
    return()=>{active=false;if(localUrl)URL.revokeObjectURL(localUrl);};
  },[key,view.visible,photo]);
  return <div ref={root} style={{minHeight:240,padding:10,background:appColor('#F8F9FC','surface'),borderRadius:10,font:'12px Inter, sans-serif',color:appColor('#71717A')}}>
    {view.visible&&current?.url?<><img src={current.url} alt={photo.original_name} style={{display:'block',width:'100%',height:180,objectFit:'contain'}}/><div style={{display:'flex',gap:16,flexWrap:'wrap'}}><a href={current.url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${photo.original_name}`} style={{color:appColor('#6D5DFB'),padding:'10px 0'}}>Abrir</a><a href={current.url} download={photo.original_name} aria-label={`Descargar ${photo.original_name}`} style={{color:appColor('#6D5DFB'),padding:'10px 0'}}>Descargar</a></div></>:current?.error?<><p role="alert">{current.error}</p><button type="button" onClick={()=>setAttempt(v=>v+1)}>Reintentar imagen</button></>:<p role="status">{view.visible?'Cargando fotografía privada…':'Fotografía privada'}</p>}
    <div>{photo.original_name}</div>
  </div>;
}
