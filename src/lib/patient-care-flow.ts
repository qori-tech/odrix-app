import type { TreatmentPlan } from './treatment-model.ts';

const normalize = (text: string) => text.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function sessionFields(title: string) {
  switch (normalize(title)) {
    case 'ortodoncia': return ['Arco y calibre', 'Brackets y elásticos'];
    case 'endodoncia': return ['Conductos tratados', 'Longitud de trabajo'];
    case 'limpieza dental': return ['Placa y cálculo', 'Estado de las encías'];
    default: return title ? ['Materiales utilizados', 'Técnica empleada'] : [];
  }
}

export function sessionNotes(notes: string, details: Record<string, string>) {
  const lines = Object.entries(details).filter(([, value]) => value.trim()).map(([label, value]) => label + ': ' + value.trim());
  return [notes.trim(), ...lines].filter(Boolean).join('\n');
}

type Visit = {patientId?: string; treatment: string; date: string; status: string; time: string};
export function planVisits(patientId: string, plan: TreatmentPlan, appointments: Visit[]) {
  return appointments.filter(visit => visit.patientId === patientId && visit.status !== 'cancelada'
    && visit.date >= plan.start && [normalize(plan.title), normalize('Control: ' + plan.title)].includes(normalize(visit.treatment)))
    .sort((a,b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
}

export function sessionDefaults(plan: TreatmentPlan | undefined, entries: {planId?: string; date: string}[], visits: Visit[], today: string) {
  const previous = entries.filter(entry => entry.planId === plan?.id);
  const attended = visits.find(v => v.date <= today && (v.date === today || v.status === 'completada')
    && !previous.some(entry => entry.date >= v.date));
  const initial = previous.length === 0;
  return {
    date: attended?.date ?? (initial && plan && plan.start <= today ? plan.start : today),
    area: plan?.area ?? '',
    kind: initial ? 'Registro inicial' as const : 'Control de evolución' as const,
  };
}

// A clinician's explicit selection wins, including a historical treatment.
// Never guess between several active plans or auto-select a closed plan.
export function sessionPlanChoice(plans: readonly TreatmentPlan[], preferredId?: string): string | null {
  if (preferredId && plans.some(plan => plan.id === preferredId)) return preferredId;
  const active = plans.filter(plan => plan.status === 'En curso');
  if (active.length === 1) return active[0].id;
  if (active.length > 1) return null;
  const planned = plans.filter(plan => plan.status === 'Planificado');
  if (planned.length === 1) return planned[0].id;
  return plans.length ? null : '';
}

export function recommendedCareStep(reviewed: boolean, plans: readonly TreatmentPlan[]): 'antecedentes' | 'tratamientos' | 'evolucion' {
  if (!reviewed) return 'antecedentes';
  return plans.some(plan => plan.status === 'En curso' || plan.status === 'Planificado') ? 'evolucion' : 'tratamientos';
}
