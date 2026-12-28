export const phases = Array.from({ length: 10 }, (_, i) => i + 1);
export const phaseReferences: Partial<Record<number, { title: string; material: string; duration: string; sizes?: string; application?: string }>> = {
  1: {
    title: 'Alineación y nivelación',
    material: 'NiTi superelástico ultraligero',
    duration: '6 a 8 semanas',
  },
  2: {
    title: 'Alineación y nivelación',
    material: 'NiTi Thermo Plus · 27 °C',
    duration: '6 a 8 semanas',
    sizes: '0.012″ · 0.014″ · 0.016″',
    application: 'Según la referencia, se inicia en casos de apiñamiento moderado y puede omitirse en casos leves.',
  },
  3: {
    title: 'Alineación y nivelación',
    material: 'NiTi Thermo Plus · 27 °C',
    duration: '6 a 8 semanas',
    sizes: '0.014″ · 0.016″',
    application: 'Según la referencia, se inicia en casos de apiñamiento leve.',
  },
  4: {
    title: 'Alineación y nivelación',
    material: 'NiTi Thermo Plus · 27 °C',
    duration: '6 a 8 semanas',
    sizes: '0.016″',
    application: 'Según la referencia, esta fase cierra la etapa de arcos redondos.',
  },
  5: {
    title: 'Lectura de torque',
    material: 'NiTi Thermo Plus · 27 °C',
    duration: '6 a 8 semanas',
    sizes: '0.016″ × 0.016″',
    application: 'Según la referencia, se completa la alineación y se inicia la lectura de torque.',
  },
  6: {
    title: 'Lectura de torque',
    material: 'NiTi Thermo Plus · 27 °C',
    duration: '6 a 8 semanas',
    sizes: '0.016″ × 0.022″',
    application: 'Según la referencia, se completa la alineación con un aumento progresivo de la lectura de torque.',
  },
  7: {
    title: 'Lectura de torque',
    material: 'NiTi Thermo Plus · 27 °C',
    duration: '6 a 8 semanas',
    sizes: '0.017″ × 0.025″',
    application: 'Según la referencia, se completa la alineación con un aumento progresivo de la lectura de torque.',
  },
  8: {
    title: 'Lectura de torque',
    material: 'NiTi Thermo Plus · 27 °C',
    duration: '6 a 8 semanas',
    sizes: '0.021″ × 0.025″',
    application: 'Según la referencia, se completa la alineación con un aumento progresivo de la lectura de torque.',
  },
  9: {
    title: 'Cierre de espacios',
    material: 'CrNi · Acero inoxidable',
    duration: 'Según la respuesta al tratamiento',
    sizes: '0.019″ × 0.025″',
    application: 'La referencia indica distalizaciones, mesializaciones y torques localizados.',
  },
  10: {
    title: 'Lectura de torque',
    material: 'NiTi Thermo Plus · 27 °C',
    duration: '6 a 8 semanas',
    sizes: '0.017″ × 0.025″',
    application: 'Según la referencia, se completa la alineación con un aumento progresivo de la lectura de torque.',
  },
};
export type Progress = { current: number | null; done: number[] };
export const initialProgress: Progress = { current: 1, done: [] };

export function togglePhase(progress: Progress, phase: number): Progress {
  if (progress.done.includes(phase)) {
    return { current: progress.current ?? phase, done: progress.done.filter(n => n !== phase) };
  }
  const done = [...progress.done, phase];
  const remaining = phases.filter(n => !done.includes(n));
  const current = progress.current === phase
    ? remaining.find(n => n > phase) ?? remaining[0] ?? null
    : progress.current;
  return { current, done };
}
