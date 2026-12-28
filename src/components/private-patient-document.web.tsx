import {useEffect,useRef,useState} from 'react';
import {downloadPatientDocument} from '@/lib/patient-document-repository';
import {documentError,type StoredDocument} from '@/lib/patient-document-model';
import {appColor} from './app-colors';
export function PrivatePatientDocument({document}:{document:StoredDocument}){
  const [url,setUrl]=useState('');const [busy,setBusy]=useState(false);const [error,setError]=useState('');
  const active=useRef(true);const local=useRef('');const lock=useRef(false);
  useEffect(()=>{active.current=true;return()=>{active.current=false;if(local.current)URL.revokeObjectURL(local.current);};},[]);
  const load=async()=>{if(lock.current)return;lock.current=true;setBusy(true);setError('');
    try{const blob=await downloadPatientDocument(document);if(active.current){const next=URL.createObjectURL(blob);if(local.current)URL.revokeObjectURL(local.current);local.current=next;setUrl(next);}}
    catch(failure){if(active.current)setError(documentError(failure));}
    finally{lock.current=false;if(active.current)setBusy(false);}
  };
  return <div style={{font:'12px Inter, sans-serif',color:appColor('#52525B')}}>
    {!url&&<button type="button" disabled={busy} onClick={()=>void load()} aria-label={`Consultar ${document.original_name}`} style={{minHeight:40,border:0,borderRadius:8,padding:'0 14px',font:'500 12px Inter, sans-serif',background:appColor('#F3F2F8'),color:appColor('#6D5DFB'),cursor:'pointer'}}>{busy?'Consultando archivo…':'Consultar archivo'}</button>}
    {!!error&&<p role="alert">{error}</p>}
    {!!url&&<>{document.mime.startsWith('image/')&&<img src={url} alt={document.note||document.original_name} style={{display:'block',width:'100%',height:180,objectFit:'contain',marginBottom:8}}/>}<div style={{display:'flex',gap:20,flexWrap:'wrap'}}><a href={url} target="_blank" rel="noopener noreferrer" aria-label={`Abrir ${document.original_name}`} style={{padding:'12px 0',color:appColor('#6D5DFB')}}>Abrir archivo</a><a href={url} download={document.original_name} aria-label={`Descargar ${document.original_name}`} style={{padding:'12px 0',color:appColor('#6D5DFB')}}>Descargar</a><button type="button" onClick={()=>{if(local.current)URL.revokeObjectURL(local.current);local.current='';setUrl('');}} style={{border:0,background:'transparent',font:'12px Inter, sans-serif',color:appColor('#71717A'),cursor:'pointer'}}>Cerrar archivo</button></div></>}
  </div>;
}
