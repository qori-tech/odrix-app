import Ionicons from '@expo/vector-icons/Ionicons';
import { useEffect, useRef, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { initialProgress, phaseReferences, phases, togglePhase, type Progress } from '@/lib/ortho-phases';
import { useActiveClinic } from './clinic-access';
import { getSupabase } from '@/lib/supabase';
import { useNativeTheme } from './native-theme';
import { appColor } from './app-colors';

function summary({ current, done }: Progress) {
  return current === null ? '10 fases completadas' : `Fase actual ${current} de 10 · ${done.length} ${done.length === 1 ? 'completada' : 'completadas'}`;
}

type Saved = {revision:number; current_phase:number|null; completed:number[]};
type Props = {
  patientId: string; planId: string; patient: string; open: boolean; close: () => void; show: () => void;
};

export function OrthoPhases(props: Props) {
  const {clinic} = useActiveClinic();
  return <PhaseControl key={[clinic.id,props.patientId,props.planId].join(':')} clinicId={clinic.id} {...props}/>;
}

function PhaseControl({ clinicId, patientId, planId, patient, open, close, show }: Props & {clinicId:string}) {
  const [saved,setSaved] = useState<Saved|null>();
  const [failed,setFailed] = useState(false);
  const [attempt,retry] = useState(0);
  const [saving,setSaving] = useState(false);
  const [error,setError] = useState('');
  const [conflict,setConflict] = useState(false);
  const pending = useRef(false);
  useEffect(() => {
    let active = true;
    async function load() {
      const {data,error} = await getSupabase().from('ortho_progress')
        .select('revision,current_phase,completed').eq('clinic_id',clinicId)
        .eq('patient_id',patientId).eq('plan_id',planId)
        .order('revision',{ascending:false}).limit(1).maybeSingle();
      if (error) throw error;
      if (active) setSaved(data);
    }
    void load().catch(() => { if (active) setFailed(true); });
    return () => { active=false; };
  },[clinicId,patientId,planId,attempt]);
  const reload = () => {
    setSaved(undefined); setFailed(false); setConflict(false); setError(''); retry(n=>n+1);
  };
  const apply = async (value:Progress) => {
    if (saved === undefined || pending.current || conflict) return;
    pending.current=true; setSaving(true); setError('');
    try {
      const {data,error} = await getSupabase().rpc('save_ortho_progress',{
        p_clinic_id:clinicId,p_patient_id:patientId,p_plan_id:planId,
        p_current:value.current,p_completed:value.done,p_expected_revision:saved?.revision ?? 0,
      }).single<Saved>();
      if (error) throw error;
      setSaved(data);
      close();
    } catch (failure) {
      const code=(failure as {code?:string})?.code;
      setConflict(code==='40001');
      setError(code==='40001' ? 'El avance cambió. Recarga para revisar la última versión antes de guardar.'
        : code==='42501' ? 'Revisa tus permisos y el tratamiento seleccionado.' : 'No se pudo confirmar el guardado. Vuelve a intentarlo.');
    } finally { pending.current=false; setSaving(false); }
  };
  const { themeStyle: t, themeColor } = useNativeTheme();
  const progress = saved ? {current:saved.current_phase,done:saved.completed} : initialProgress;
  return <>
    <Pressable accessibilityRole="button" disabled={!failed && saved===undefined} onPress={failed ? reload : show} style={t([s.row, s.banner])}>
      <Ionicons name="layers-outline" size={20} color={themeColor(purple)} />
      <Text style={t([s.text, s.flex])}>{failed ? 'No se pudieron cargar las fases' : saved===undefined ? 'Cargando fases…' : saved ? summary(progress) : 'Fase sin registrar'}</Text>
      <Text style={t(s.activeText)}>{failed ? 'Reintentar' : 'Ver fases'}</Text>
    </Pressable>
    {open && saved!==undefined && <PhaseDialog patient={patient} initial={progress} saving={saving} error={error}
      reload={conflict ? reload : undefined} close={() => {
        if (pending.current) return;
        close(); setError(''); if (conflict) reload();
      }} apply={apply}/>}
  </>;
}

function PhaseDialog({ patient, initial, close, apply, saving, error, reload }: {
  saving:boolean; error:string; reload?:()=>void;
  patient:string; initial:Progress; close:()=>void; apply:(value:Progress)=>void;
}) {
  const {themeStyle:t,themeColor} = useNativeTheme();
  const [draft,setDraft] = useState(initial);
  const [phase,setPhase] = useState(initial.current ?? phases.length);
  const {width,fontScale} = useWindowDimensions();
  const compact = width < 500*Math.max(fontScale,1);
  const reference = phaseReferences[phase];
  const done = draft.done.includes(phase), current = draft.current===phase;
  const state = done ? 'Completada' : current ? 'Actual' : 'Pendiente';
  const locked = saving || !!reload;
  const step = (offset:number) => setPhase(n=>(n-1+offset+phases.length)%phases.length+1);
  return <Modal transparent visible animationType="fade" onRequestClose={close}>
    <View style={s.overlay}>
      <View accessibilityViewIsModal style={t(s.panel)}>
        <View style={t([s.header,compact && s.compact])}>
          <View style={s.row}>
            <View style={s.flex}>
              <Text numberOfLines={1} style={t(s.eyebrow)}>Ortodoncia · {patient}</Text>
              <Text accessibilityRole="header" style={t(s.title)}>Fases del tratamiento</Text>
            </View>
            {!compact && <View style={s.headerStats}>
              <Text style={t(s.status)}>{draft.done.length} de {phases.length} completadas</Text>
              <Text style={t(s.muted)}>{draft.current===null ? 'Tratamiento completado' : `Fase actual · ${draft.current}`}</Text>
            </View>}
            <Pressable accessibilityRole="button" accessibilityLabel="Cerrar sin guardar" disabled={saving}
              onPress={close} style={t([s.icon,s.close])}>
              <Ionicons name="close" size={20} color={themeColor(ink)}/>
            </Pressable>
          </View>
        </View>
        <ScrollView style={{flexShrink:1}} contentContainerStyle={[s.content,compact && s.compact]}>
          <View style={t(s.progress)}>
            <View style={s.progressTop}>
              <Text accessibilityLiveRegion="polite" style={t([s.status,s.activeText])}>
                Progreso general · {Math.round(draft.done.length*100/phases.length)}%
              </Text>
              <View style={s.legend}>
                <View style={s.row}><View style={s.greenDot}/><Text style={t(s.muted)}>Completada</Text></View>
                <Pressable accessibilityRole="button" disabled={draft.current===null}
                  accessibilityLabel={draft.current===null ? 'Todas las fases completadas' : `Ver fase actual ${draft.current}`}
                  onPress={() => {if(draft.current!==null)setPhase(draft.current);}} style={s.legendAction}>
                  <View style={s.dot}/><Text style={t(s.muted)}>Actual{compact && draft.current!==null ? ` · ${draft.current}` : ''}</Text>
                </Pressable>
              </View>
            </View>
            <View style={s.index}>
              {phases.map(n=>{
                const completed=draft.done.includes(n),active=draft.current===n,selected=phase===n;
                return <Pressable key={n} accessibilityRole="button" accessibilityState={{selected}}
                  accessibilityLabel={`Ver fase ${n}, ${completed?'completada':active?'actual':'pendiente'}`}
                  onPress={()=>setPhase(n)} style={({pressed})=>[s.slot,compact && s.mobileSlot,pressed && s.pressed]}>
                  <View style={t([s.number,completed && s.done,active && s.actual,selected && s.selected])}>
                    {completed ? <Ionicons name="checkmark" size={15} color={selected?'#FFFFFF':themeColor(green)}/>
                      : <Text style={t([s.status,active && s.activeText,selected && s.white])}>{n}</Text>}
                    {active && <View style={s.actualDot}/>}
                  </View>
                </Pressable>;
              })}
            </View>
          </View>
          <View style={s.details}>
            <View style={s.row}>
              <View style={[s.row,s.flex,s.phaseHeading]}>
                <Text accessibilityLiveRegion="polite" style={t(s.eyebrow)}>FASE {String(phase).padStart(2,'0')} DE {phases.length}</Text>
                <View style={t([s.pill,done && s.done,current && s.lavender])}>
                  <Ionicons name={done?'checkmark-circle-outline':current?'pulse-outline':'time-outline'} size={13}
                    color={themeColor(done?green:purple)}/>
                  <Text style={t([s.status,done && s.doneText,current && s.activeText])}>{state}</Text>
                </View>
              </View>
              <View style={s.row}>
                <Pressable accessibilityRole="button" accessibilityLabel="Fase anterior" onPress={()=>step(-1)}
                  style={({pressed})=>t([s.icon,s.arrow,pressed && s.pressed])}>
                  <Ionicons name="chevron-back" size={17} color={themeColor(purple)}/>
                </Pressable>
                <Pressable accessibilityRole="button" accessibilityLabel="Fase siguiente" onPress={()=>step(1)}
                  style={({pressed})=>t([s.icon,s.arrow,pressed && s.pressed])}>
                  <Ionicons name="chevron-forward" size={17} color={themeColor(purple)}/>
                </Pressable>
              </View>
            </View>
            <Text accessibilityRole="header" style={t(s.phaseTitle)}>{reference?.title}</Text>
            <Text style={t(s.material)}>{reference?.material}</Text>
          </View>
          <View style={s.facts}>
            {!!reference?.sizes && <View style={t(s.fact)}>
              <Text style={t(s.muted)}>Calibre del arco</Text>
              <Text style={t(s.value)}>{reference.sizes}</Text>
            </View>}
            <View style={t(s.fact)}>
              <Text style={t(s.muted)}>Duración de referencia</Text>
              <Text style={t(s.value)}>{reference?.duration}</Text>
            </View>
          </View>
          {!!reference?.application && <View style={t(s.note)}>
            <View style={s.row}>
              <View style={t(s.noteIcon)}>
                <Ionicons name="information-circle-outline" size={20} color={themeColor(purple)}/>
              </View>
              <View style={s.flex}>
                <Text style={t(s.noteHeading)}>Objetivo y aplicación</Text>
                <Text style={t(s.noteObjective)}>{reference.title}</Text>
              </View>
              <View style={t(s.noteTag)}>
                <Text style={t([s.status,s.activeText])}>Fase {String(phase).padStart(2,'0')}</Text>
              </View>
            </View>
            <Text style={t(s.noteBody)}>{reference.application}</Text>
            <View style={t(s.noteFooter)}>
              <Ionicons name="reader-outline" size={14} color={themeColor(muted)}/>
              <Text style={t([s.status,s.wrap])}>Referencia orientativa · El profesional define el avance.</Text>
            </View>
          </View>}
          <View style={s.controls}>
            <Pressable disabled={locked} accessibilityRole="checkbox" accessibilityState={{checked:done,disabled:locked}}
              aria-checked={done} accessibilityLabel={`Fase ${phase} completada`}
              onPress={()=>setDraft(prev=>togglePhase(prev,phase))}
              style={({pressed})=>t([s.check,locked && s.disabled,pressed && s.pressed])}>
              <Ionicons name={done?'checkmark-circle':'ellipse-outline'} size={18} color={themeColor(done?green:muted)}/>
              <Text style={t([s.material,s.wrap,done && s.doneText])}>{done?'Desmarcar fase':'Marcar como completada'}</Text>
            </Pressable>
            {!done && !current && <Pressable accessibilityRole="button" disabled={locked}
              onPress={()=>setDraft(prev=>({...prev,current:phase}))}
              style={({pressed})=>t([s.button,s.lavender,locked && s.disabled,pressed && s.pressed])}>
              <Text style={t([s.material,s.activeText])}>Establecer como actual</Text>
            </Pressable>}
          </View>
        </ScrollView>
        <View style={t(s.footer)}>
          {!!error && <Text accessibilityRole="alert" style={t([s.material,{color:appColor('#BE123C')}])}>{error}</Text>}
          <View style={s.actions}>
            <Pressable accessibilityRole="button" disabled={saving} onPress={close} style={s.button}>
              <Text style={t(s.material)}>Cancelar</Text>
            </Pressable>
            <Pressable accessibilityRole="button" disabled={saving} onPress={reload??(()=>apply(draft))}
              style={[s.button,s.violet,saving && s.disabled]}>
              <Text style={s.white}>{saving?'Guardando…':reload?'Recargar fases':'Guardar avance'}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </View>
  </Modal>;
}

const ink=appColor('#18181B'),purple=appColor('#5945D5'),green=appColor('#137540');
const muted=appColor('#717184'),border=appColor('#E8E8F0','border');
const soft=appColor('#F8F9FC','surface'),lavender=appColor('#F2EFFF','surface');
const s=StyleSheet.create({
  overlay:{flex:1,backgroundColor:'rgba(15,18,37,.48)',alignItems:'center',justifyContent:'center',padding:12},
  panel:{width:'100%',maxWidth:660,maxHeight:'92%',backgroundColor:appColor('#FFFFFF','surface'),borderRadius:22,overflow:'hidden'},
  header:{padding:22,paddingBottom:8},content:{padding:22,paddingTop:12,gap:24},compact:{padding:14},
  row:{flexDirection:'row',alignItems:'center',gap:7},flex:{flex:1,minWidth:0},wrap:{flexShrink:1},
  headerStats:{alignItems:'flex-end',gap:1},
  eyebrow:{fontFamily:'Inter',fontSize:11,lineHeight:17,color:purple},
  title:{fontFamily:'Inter',fontSize:21,lineHeight:28,fontWeight:'600',color:ink},
  phaseTitle:{fontFamily:'Inter',fontSize:22,lineHeight:29,fontWeight:'600',color:ink},
  material:{fontFamily:'Inter',fontSize:13,lineHeight:20,color:muted},
  text:{fontFamily:'Inter',fontSize:13,lineHeight:19,fontWeight:'600',color:ink},
  status:{fontFamily:'Inter',fontSize:11,lineHeight:17,color:muted},
  muted:{fontFamily:'Inter',fontSize:10,lineHeight:16,color:muted},
  icon:{width:44,height:44,borderRadius:22,alignItems:'center',justifyContent:'center'},
  close:{backgroundColor:soft,alignSelf:'flex-start'},
  progress:{padding:12,gap:9,backgroundColor:soft,borderWidth:1,borderColor:border,borderRadius:17},
  progressTop:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:6},
  legend:{flexDirection:'row',alignItems:'center',gap:12},
  legendAction:{flexDirection:'row',alignItems:'center',gap:5,minHeight:30,paddingHorizontal:4},
  greenDot:{width:7,height:7,borderRadius:4,backgroundColor:'#16985D'},
  dot:{width:7,height:7,borderRadius:4,backgroundColor:'#7968FA'},
  index:{flexDirection:'row',flexWrap:'wrap'},
  slot:{width:'10%',minWidth:44,minHeight:44,justifyContent:'center',paddingHorizontal:2,paddingBottom:3},
  mobileSlot:{width:'20%'},
  number:{minHeight:36,borderRadius:12,backgroundColor:appColor('#FFFFFF','surface'),borderWidth:1,borderColor:border,justifyContent:'center',alignItems:'center'},
  done:{backgroundColor:appColor('#E2F7EC','surface'),borderColor:appColor('#E2F7EC','border')},
  actual:{borderColor:'#9486FA',borderWidth:1.5},
  selected:{backgroundColor:'#604DE4',borderColor:'#604DE4'},
  actualDot:{position:'absolute',bottom:-6,width:5,height:5,borderRadius:3,backgroundColor:'#7968FA'},
  details:{gap:5},phaseHeading:{flexWrap:'wrap',gap:8},
  pill:{flexDirection:'row',alignItems:'center',gap:4,borderRadius:12,backgroundColor:soft,paddingHorizontal:8,paddingVertical:3},
  arrow:{borderWidth:1,borderColor:border},
  facts:{flexDirection:'row',flexWrap:'wrap',gap:14},
  fact:{flexGrow:1,flexBasis:180,gap:5,backgroundColor:soft,borderWidth:1,borderColor:border,borderRadius:17,padding:16},
  value:{fontFamily:'Inter',fontSize:15,lineHeight:22,fontWeight:'600',color:ink},
  note:{gap:12,padding:16,backgroundColor:lavender,borderRadius:16,borderWidth:1,
    borderColor:appColor('#D8D0FF','border'),borderLeftWidth:4,borderLeftColor:'#7968FA'},
  noteIcon:{width:34,height:34,borderRadius:10,backgroundColor:appColor('#E8E2FF','surface'),
    alignItems:'center',justifyContent:'center'},
  noteHeading:{fontFamily:'Inter',fontSize:13,lineHeight:19,fontWeight:'600',color:purple},
  noteObjective:{fontFamily:'Inter',fontSize:12,lineHeight:18,color:ink},
  noteTag:{paddingHorizontal:8,paddingVertical:4,borderRadius:8,backgroundColor:appColor('#FFFFFF','surface')},
  noteBody:{fontFamily:'Inter',fontSize:14,lineHeight:22,color:ink},
  noteFooter:{flexDirection:'row',alignItems:'center',gap:6,paddingTop:10,borderTopWidth:1,borderTopColor:appColor('#D8D0FF','border')},
  controls:{flexDirection:'row',justifyContent:'space-between',alignItems:'center',flexWrap:'wrap',gap:10},
  check:{flexDirection:'row',alignItems:'center',gap:8,minHeight:44,paddingHorizontal:12,borderWidth:1,borderColor:border,borderRadius:12,flexShrink:1},
  footer:{padding:14,borderTopWidth:1,borderTopColor:border,gap:8},
  actions:{flexDirection:'row',justifyContent:'flex-end',flexWrap:'wrap',gap:6},
  button:{minHeight:44,paddingHorizontal:14,borderRadius:12,justifyContent:'center'},
  banner:{backgroundColor:lavender,borderRadius:10,padding:12},
  lavender:{backgroundColor:lavender},violet:{backgroundColor:'#604DE4'},
  activeText:{color:purple},doneText:{color:green},
  pressed:{opacity:0.7},disabled:{opacity:0.5},
  white:{fontFamily:'Inter',fontSize:13,lineHeight:19,fontWeight:'600',color:'#FFFFFF'},
});

