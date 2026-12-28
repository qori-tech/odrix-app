import { useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import type { TeamMember } from './team-model';
import { appColor } from './app-colors';

export function RemoveMemberConfirmation({ member, onRemove, onBusyChange }: { member: TeamMember; onRemove: () => Promise<void>; onBusyChange: (busy: boolean) => void }) {
  const [confirming,setConfirming]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');const lock=useRef(false);
  const remove=async()=>{if(lock.current)return;lock.current=true;setBusy(true);onBusyChange(true);setError('');try{await onRemove();}catch(failure){setError(failure instanceof Error?failure.message:'No se pudo retirar el acceso.');}finally{lock.current=false;setBusy(false);onBusyChange(false);}};
  return <View style={{gap:12,paddingTop:16,borderTopWidth:1,borderColor:appColor('#E4E4E7','border')}}>
    {!confirming?<Pressable accessibilityRole="button" accessibilityLabel={`Retirar miembro ${member.name}`} onPress={()=>setConfirming(true)} style={{minHeight:40,justifyContent:'center'}}><Text style={{fontSize:12,fontWeight:'600',color:appColor('#BE123C','text')}}>Retirar miembro</Text></Pressable>:<>
      <Text style={{fontSize:14,fontWeight:'600',color:appColor('#18181B','text')}}>¿Retirar a {member.name} de la clínica?</Text>
      <Text style={{fontSize:12,lineHeight:19,color:appColor('#71717A','text')}}>Perderá el acceso. Su cuenta, las citas y el historial clínico se conservan. Revisa las próximas citas para reasignarlas.</Text>
      <View style={{flexDirection:'row',flexWrap:'wrap',gap:8}}><Pressable accessibilityRole="button" disabled={busy} onPress={()=>{setConfirming(false);setError('');}} style={{minHeight:40,padding:10}}><Text style={{color:appColor('#52525B','text')}}>Cancelar</Text></Pressable><Pressable accessibilityRole="button" accessibilityState={{busy,disabled:busy}} disabled={busy} onPress={()=>void remove()} style={{minHeight:40,padding:10,borderRadius:8,backgroundColor:appColor('#BE123C','surface'),opacity:busy?.5:1}}><Text style={{fontWeight:'600',fontSize:12,color:'#FFFFFF'}}>{busy?'Retirando…':'Confirmar retiro'}</Text></Pressable></View>
    </>}
    {!!error&&<Text accessibilityRole="alert" style={{fontSize:12,lineHeight:19,color:appColor('#BE123C','text')}}>{error}</Text>}
  </View>;
}
