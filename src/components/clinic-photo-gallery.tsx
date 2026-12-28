import Ionicons from '@expo/vector-icons/Ionicons';
import {useEffect,useState} from 'react';
import {Modal,Platform,Pressable,ScrollView,StyleSheet,Text,TextInput,View} from 'react-native';
import {clinicGalleryItems,filterGallery,galleryOptions,type ClinicGalleryItem,type GalleryOption} from '@/lib/clinic-photo-gallery-model';
import {listClinicSessionPhotos} from '@/lib/session-photo-repository';
import {photoError,type SessionPhoto} from '@/lib/session-photo-model';
import {useActiveClinic} from './clinic-access';
import {useClinicStore} from './clinic-store';
import {useNativeTheme} from './native-theme';
import {appColor} from './app-colors';
import {ClinicalEmptyState,ClinicalRefreshButton} from './clinical-section-ui';
import {PrivateSessionPhoto} from './private-session-photo';

export function ClinicPhotoGallery() {
  const {clinic}=useActiveClinic();
  const store=useClinicStore();
  const {themeStyle}=useNativeTheme();
  const [attempt,setAttempt]=useState(0);
  const [snapshot,setSnapshot]=useState<{key:string;rows:SessionPhoto[];error:string}|null>(null);
  const key=`${clinic.id}:${attempt}`;
  const current=snapshot?.key===key?snapshot:null;
  useEffect(()=>{
    let active=true;
    if(store.canClinical)void listClinicSessionPhotos(clinic.id)
      .then(rows=>{if(active)setSnapshot({key,rows,error:''});})
      .catch(failure=>{if(active)setSnapshot({key,rows:[],error:photoError(failure)});});
    return()=>{active=false;};
  },[clinic.id,key,store.canClinical]);
  if(!store.canClinical)return <Text style={themeStyle(s.muted)}>Tu rol no tiene acceso a las fotografías clínicas.</Text>;
  const loading=!current||store.patientsLoading||store.sessionsLoading||store.treatmentsLoading;
  const error=current?.error||store.patientsError||store.sessionsError||store.treatmentsError;
  const refresh=()=>{setAttempt(value=>value+1);store.reloadPatients();store.reloadSessions();store.reloadTreatments();};
  const items=clinicGalleryItems(clinic.id,current?.rows??[],store.patients,store.entries,store.treatmentPlans);
  return <View style={themeStyle(s.section)}>
    <View style={themeStyle(s.heading)}><View style={s.headingCopy}><Text accessibilityRole="header" style={themeStyle(s.title)}>Galería de la clínica</Text><Text style={themeStyle(s.muted)}>Fotos de las sesiones de todos los pacientes, por tratamiento.</Text></View><ClinicalRefreshButton accessibilityLabel="Actualizar galería de la clínica" loading={loading} onPress={refresh}/></View>
    {!!error&&<Text accessibilityRole="alert" style={themeStyle(s.error)}>{error}</Text>}
    {loading?<Text accessibilityLiveRegion="polite" style={themeStyle(s.muted)}>Cargando fotografías y tratamientos…</Text>:!error&&<ClinicPhotoGalleryContent items={items}/>}
  </View>;
}

export function ClinicPhotoGalleryContent({items}:{items:ClinicGalleryItem[]}) {
  const {themeStyle,themeColor}=useNativeTheme();
  const [patientId,setPatientId]=useState('all');
  const [treatment,setTreatment]=useState('all');
  const [newest,setNewest]=useState(true);
  const [limit,setLimit]=useState(24);
  const options=galleryOptions(items,patientId);
  const visible=filterGallery(items,patientId,treatment,newest);
  const photosForPatient=items.filter(item=>patientId==='all'||item.patientId===patientId).length;
  return <View style={themeStyle(s.section)}>
    <View style={themeStyle(s.filters)}>
      <GalleryFilter label="Paciente" value={patientId} options={[{id:'all',label:'Todos los pacientes con fotos',count:items.length},...options.patients]} onChange={id=>{setPatientId(id);setTreatment('all');setLimit(24);}}/>
      <GalleryFilter label="Tratamiento" value={treatment} options={[{id:'all',label:'Todos los tratamientos',count:photosForPatient},...options.treatments]} onChange={id=>{setTreatment(id);setLimit(24);}}/>
    </View>
    <View style={themeStyle(s.heading)}><Text accessibilityLiveRegion="polite" style={themeStyle(s.muted)}>{visible.length} {visible.length===1?'fotografía':'fotografías'} · {new Set(visible.map(item=>item.patientId)).size} {new Set(visible.map(item=>item.patientId)).size===1?'paciente':'pacientes'}</Text><View style={s.tools}>{(patientId!=='all'||treatment!=='all')&&<Pressable accessibilityRole="button" onPress={()=>{setPatientId('all');setTreatment('all');setLimit(24);}} style={s.tool}><Text style={themeStyle(s.link)}>Limpiar filtros</Text></Pressable>}<Pressable accessibilityRole="button" accessibilityLabel={newest?'Ordenar desde el inicio':'Ordenar por más recientes'} onPress={()=>{setNewest(value=>!value);setLimit(24);}} style={s.tool}><Ionicons name="swap-vertical-outline" size={15} color={themeColor(appColor('#71717A','text'))}/><Text style={themeStyle(s.muted)}>{newest?'Más recientes':'Desde el inicio'}</Text></Pressable></View></View>
    {!visible.length&&<ClinicalEmptyState compact icon="images-outline" title={items.length?'Sin fotografías con estos filtros':'Aún no hay fotografías registradas'} description={items.length?'Prueba otro paciente o tratamiento.':'Añade fotos a las sesiones de tus pacientes para verlas aquí.'}/>}
    <View style={themeStyle(s.grid)}>{visible.slice(0,limit).map(item=><View key={item.photo.id} style={themeStyle(s.card)}>
      <View style={s.cardHeading}><View style={themeStyle(s.patientMark)}><Ionicons name="person-outline" size={17} color={themeColor(appColor('#6D5DFB','text'))}/></View><View style={s.headingCopy}><Text style={themeStyle(s.patientName)}>{item.patientName}</Text><Text style={themeStyle(s.treatmentName)}>{item.planTitle}</Text></View></View>
      <View style={s.dateRow}><Ionicons name="calendar-outline" size={14} color={themeColor(appColor('#71717A','text'))}/><Text style={themeStyle(s.muted)}>{item.date?new Date(`${item.date}T12:00:00Z`).toLocaleDateString('es',{timeZone:'UTC',day:'numeric',month:'short',year:'numeric'}):'Fecha de sesión no disponible'}</Text></View>
      {!!item.procedure&&<Text numberOfLines={2} style={themeStyle(s.muted)}>{item.procedure}</Text>}
      <PrivateSessionPhoto photo={item.photo}/>
    </View>)}</View>
    {visible.length>limit&&<Pressable accessibilityRole="button" onPress={()=>setLimit(value=>value+24)} style={themeStyle(s.more)}><Text style={themeStyle(s.link)}>Mostrar más fotografías ({visible.length-limit})</Text></Pressable>}
  </View>;
}

function GalleryFilter({label,value,options,onChange}:{label:string;value:string;options:GalleryOption[];onChange:(id:string)=>void}) {
  const {themeStyle,themeColor}=useNativeTheme();
  const [open,setOpen]=useState(false),[query,setQuery]=useState('');
  const normalize=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es');
  const visible=options.filter(option=>normalize(option.label).includes(normalize(query.trim())));
  return <View style={s.filter}>
    <Text style={themeStyle(s.label)}>{label}</Text><Pressable accessibilityRole="button" accessibilityLabel={`Filtrar por ${label.toLocaleLowerCase('es')}`} accessibilityState={{expanded:open}} onPress={()=>{setQuery('');setOpen(true);}} style={themeStyle(s.select)}><Text style={themeStyle(s.selectText)}>{options.find(option=>option.id===value)?.label??'Selección sin fotografías'}</Text><Ionicons name="chevron-down" size={16} color={themeColor(appColor('#71717A','text'))}/></Pressable>
    <Modal visible={open} transparent animationType="fade" onRequestClose={()=>setOpen(false)}><View style={s.overlay}><View accessibilityViewIsModal style={themeStyle(s.dialog)}><View style={s.heading}><Text accessibilityRole="header" style={themeStyle(s.title)}>Filtrar por {label.toLocaleLowerCase('es')}</Text><Pressable accessibilityRole="button" accessibilityLabel="Cerrar filtro" onPress={()=>setOpen(false)} style={s.close}><Ionicons name="close" size={22} color={themeColor(appColor('#71717A','text'))}/></Pressable></View><TextInput accessibilityLabel={`Buscar ${label.toLocaleLowerCase('es')}`} placeholder={`Buscar ${label.toLocaleLowerCase('es')}…`} placeholderTextColor={themeColor(appColor('#92929F','text'))} value={query} onChangeText={setQuery} style={themeStyle(s.search)}/><ScrollView keyboardShouldPersistTaps="handled">{visible.map(option=><Pressable key={option.id} accessibilityRole="radio" accessibilityState={{checked:value===option.id}} aria-checked={value===option.id} onPress={()=>{onChange(option.id);setOpen(false);}} style={themeStyle([s.option,value===option.id&&s.selected])}><Text style={themeStyle(s.selectText)}>{option.label}</Text><Text style={themeStyle(s.muted)}>{option.count}</Text>{value===option.id&&<Ionicons name="checkmark" size={17} color={themeColor(appColor('#6D5DFB','text'))}/>}</Pressable>)}{!visible.length&&<Text style={themeStyle(s.muted)}>Sin coincidencias.</Text>}</ScrollView></View></View></Modal>
  </View>;
}

const s=StyleSheet.create({
  section:{gap:16},heading:{flexDirection:'row',flexWrap:'wrap',alignItems:'center',justifyContent:'space-between',gap:12},headingCopy:{flex:1,minWidth:0,gap:4},title:{fontFamily:'Inter',fontSize:16,lineHeight:23,fontWeight:'600',color:appColor('#18181B','text')},muted:{fontFamily:'Inter',fontSize:12,lineHeight:18,color:appColor('#71717A','text')},error:{fontFamily:'Inter',fontSize:12,lineHeight:19,color:appColor('#BE123C','text')},filters:{flexDirection:'row',flexWrap:'wrap',gap:16},filter:{flexBasis:240,flexGrow:1,minWidth:0,gap:7},label:{fontFamily:'Inter',fontSize:12,fontWeight:'500',color:appColor('#52525B','text')},select:{minHeight:48,flexDirection:'row',alignItems:'center',gap:10,paddingHorizontal:12,paddingVertical:10,borderWidth:1,borderColor:appColor('#D4D4D8','border'),borderRadius:10,backgroundColor:appColor('#FFFFFF','surface')},selectText:{flex:1,fontFamily:'Inter',fontSize:12,lineHeight:18,color:appColor('#18181B','text')},tools:{flexDirection:'row',flexWrap:'wrap',gap:12},tool:{minHeight:44,flexDirection:'row',alignItems:'center',gap:6},link:{fontFamily:'Inter',fontSize:12,fontWeight:'500',color:appColor('#6D5DFB','text')},grid:{flexDirection:'row',flexWrap:'wrap',gap:16},card:{flexBasis:Platform.OS==='web'?260:'100%',flexGrow:1,maxWidth:440,gap:10,padding:12,borderWidth:1,borderColor:appColor('#E4E4E7','border'),borderRadius:14,backgroundColor:appColor('#FFFFFF','surface')},cardHeading:{flexDirection:'row',alignItems:'center',gap:9},patientMark:{width:34,height:34,borderRadius:10,backgroundColor:appColor('#EEECFF','surface'),alignItems:'center',justifyContent:'center'},patientName:{fontFamily:'Inter',fontSize:13,lineHeight:19,fontWeight:'600',color:appColor('#18181B','text')},treatmentName:{fontFamily:'Inter',fontSize:12,lineHeight:18,color:appColor('#6D5DFB','text')},dateRow:{flexDirection:'row',alignItems:'center',gap:6},more:{minHeight:44,alignItems:'center',justifyContent:'center',borderWidth:1,borderColor:appColor('#D4D4D8','border'),borderRadius:10},overlay:{flex:1,alignItems:'center',justifyContent:'center',padding:20,backgroundColor:'rgba(0,0,0,.4)'},dialog:{width:'100%',maxWidth:480,maxHeight:'80%',gap:14,padding:16,borderRadius:18,backgroundColor:appColor('#FFFFFF','surface')},close:{width:44,height:44,alignItems:'center',justifyContent:'center'},search:{minHeight:44,paddingHorizontal:12,paddingVertical:10,borderWidth:1,borderColor:appColor('#D4D4D8','border'),borderRadius:9,fontFamily:'Inter',fontSize:13,color:appColor('#18181B','text')},option:{minHeight:48,flexDirection:'row',alignItems:'center',gap:12,padding:10,borderRadius:9},selected:{backgroundColor:appColor('#EEECFF','surface')},
});
