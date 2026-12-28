import Ionicons from '@expo/vector-icons/Ionicons';
import { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { appColor } from './app-colors';
import { useNativeTheme } from './native-theme';
import { useClinicStore } from './clinic-store';
import { OrthoPhases } from './ortho-phases';
import type { BoardPatient } from './patient-board';

const dateLabel = (date: string) => date.split('-').reverse().join('/');
const accent = appColor('#5945D5');

export function PatientSummaryButton({patient, disabled = false}: {patient: BoardPatient; disabled?: boolean}) {
  const [open, setOpen] = useState(false);
  const {themeStyle:t, themeColor} = useNativeTheme();
  if (!patient.id) return null;
  return <>
    <Pressable accessibilityRole="button" accessibilityLabel={`Ver planilla de ${patient.name}`}
      disabled={disabled} onPress={() => setOpen(true)}
      style={t(({hovered,pressed}) => [s.icon,s.trigger,(hovered || pressed) && s.highlight])}>
      <Ionicons name="clipboard-outline" size={20} color={themeColor(accent)}/>
    </Pressable>
    {open && <PatientSummary patient={patient} id={patient.id} close={() => setOpen(false)}/>}
  </>;
}

function PatientSummary({patient,id,close}: {patient:BoardPatient; id:string; close:()=>void}) {
  const {themeStyle:t,themeColor} = useNativeTheme();
  const {canClinical,entries,sessionsLoading,sessionsError,treatmentPlans,treatmentsLoading,treatmentsError} = useClinicStore();
  const [phasePlan,setPhasePlan] = useState<string | null>(null);
  if (!canClinical) return null;
  const plans = treatmentPlans[id] ?? [];
  const active = plans.filter(plan => plan.status === 'En curso');
  const shown = active.length ? active : plans.filter(plan => plan.status === 'Planificado');
  const last = entries[id]?.[0];
  const lastPlan = plans.find(plan => plan.id === last?.planId);
  return <Modal visible transparent animationType="fade" onRequestClose={close}>
    <View style={s.overlay}>
      <View accessibilityViewIsModal style={t(s.panel)}>
        <View style={t(s.header)}>
          <View style={s.flex}>
            <Text style={t(s.eyebrow)}>PLANILLA DEL PACIENTE</Text>
            <Text accessibilityRole="header" style={t(s.name)}>{patient.name}</Text>
            <Text style={t(s.muted)}>{[patient.dentist,patient.profile?.phone].filter(Boolean).join(' · ')}</Text>
          </View>
          <Pressable accessibilityLabel="Cerrar planilla" accessibilityRole="button" onPress={close} style={s.icon}>
            <Ionicons name="close" size={22} color={themeColor(appColor('#52525B'))}/>
          </Pressable>
        </View>
        <ScrollView contentContainerStyle={s.body}>
          <View style={t(s.visit)}>
            <Ionicons name="calendar-outline" size={21} color={themeColor(accent)}/>
            <View style={s.flex}>
              <Text style={t(s.muted)}>Próxima cita</Text>
              <Text style={t(s.heading)}>{patient.nextVisit}</Text>
            </View>
          </View>
          {treatmentsLoading || treatmentsError ? <Text style={t(s.muted)}>{treatmentsError || 'Consultando tratamientos…'}</Text>
            : shown.length ? shown.map(plan => <View key={plan.id} style={t(s.block)}>
              <View style={s.row}>
                <Text style={t([s.heading,s.flex])}>{plan.title}</Text>
                <Text style={t(s.eyebrow)}>{plan.status}</Text>
              </View>
              <Text style={t(s.muted)}>Inicio · {dateLabel(plan.start)}{plan.area ? ' · ' + plan.area : ''}</Text>
              {plan.title.trim().toLowerCase() === 'ortodoncia' &&
                <OrthoPhases patientId={id} planId={plan.id} patient={patient.name}
                  open={phasePlan === plan.id} show={() => setPhasePlan(plan.id)} close={() => setPhasePlan(null)}/>}
            </View>) : <Text style={t(s.muted)}>Sin tratamientos en curso o planificados.</Text>}
          <View style={t(s.block)}>
            <View style={s.row}>
              <Ionicons name="time-outline" size={19} color={themeColor(accent)}/>
              <Text style={t([s.heading,s.flex])}>Última sesión</Text>
              {last && <Text style={t(s.muted)}>{dateLabel(last.date)}</Text>}
            </View>
            {sessionsLoading || sessionsError ? <Text style={t(s.muted)}>{sessionsError || 'Consultando sesiones…'}</Text>
              : !last ? <Text style={t(s.muted)}>Aún no hay sesiones registradas.</Text> : <>
                <Text style={t(s.muted)}>{[last.planId ? lastPlan?.title : 'Atención general',last.kind,last.dentist].filter(Boolean).join(' · ')}</Text>
                <Text selectable style={t(s.heading)}>{last.procedure}</Text>
                {!!last.area && <Text style={t(s.muted)}>Zona · {last.area}</Text>}
                <Text selectable style={t(s.text)}>{last.notes}</Text>
                {!!last.followUp && <View style={t(s.follow)}>
                  <Text style={t(s.eyebrow)}>Próximos pasos</Text>
                  <Text selectable style={t(s.text)}>{last.followUp}</Text>
                </View>}
              </>}
          </View>
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

const s = StyleSheet.create({
  icon:{width:44,height:44,alignItems:'center',justifyContent:'center',borderRadius:12},
  trigger:{backgroundColor:appColor('#F4F2FF','surface')},
  highlight:{backgroundColor:appColor('#E4DEFF','surface')},
  overlay:{flex:1,padding:14,alignItems:'center',justifyContent:'center',backgroundColor:'rgba(15,18,37,.46)'},
  panel:{width:'100%',maxWidth:560,maxHeight:'90%',borderRadius:20,overflow:'hidden',backgroundColor:appColor('#FFFFFF','surface')},
  header:{flexDirection:'row',alignItems:'flex-start',padding:20,gap:12,borderBottomWidth:1,borderColor:appColor('#E4E4E7','border')},
  flex:{flex:1,minWidth:0,gap:4},body:{padding:18,gap:14},row:{flexDirection:'row',alignItems:'center',gap:8},
  visit:{flexDirection:'row',alignItems:'center',padding:14,gap:12,borderRadius:12,backgroundColor:appColor('#F2EFFF','surface')},
  block:{padding:14,borderWidth:1,borderColor:appColor('#E4E4E7','border'),borderRadius:12,gap:9},
  follow:{borderTopWidth:1,borderColor:appColor('#E4E4E7','border'),paddingTop:12,gap:5},
  eyebrow:{fontFamily:'Inter',fontWeight:'600',fontSize:12,color:accent},
  name:{fontFamily:'Inter',fontWeight:'600',fontSize:21,color:appColor('#18181B')},
  heading:{fontFamily:'Inter',fontWeight:'600',fontSize:14,lineHeight:20,color:appColor('#18181B')},
  text:{fontFamily:'Inter',fontSize:13,lineHeight:20,color:appColor('#393949')},
  muted:{fontFamily:'Inter',fontSize:12,lineHeight:18,color:appColor('#686879')},
});
