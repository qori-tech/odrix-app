import type { BoardPatient } from '@/components/patient-board';
export const DEMO_PATIENTS: BoardPatient[] = [
  { name: 'María López', initials: 'ML', treatment: 'Limpieza dental', lastVisit: '12 ago 2026', nextVisit: '3 sep · 09:00', dentist: 'Carla Aguirre', dentistInitials: 'CA', status: 'tratamiento' },
  { name: 'Juan Pérez', initials: 'JP', treatment: 'Control ortodoncia', lastVisit: '20 ago 2026', nextVisit: '5 sep · 10:00', dentist: 'Carla Aguirre', dentistInitials: 'CA', status: 'tratamiento' },
  { name: 'Diego Ruiz', initials: 'DR', treatment: 'Revisión general', lastVisit: '25 ago 2026', nextVisit: '8 sep · 12:00', dentist: 'Luis Medina', dentistInitials: 'LM', status: 'tratamiento' },
  { name: 'Elena Ruiz', initials: 'ER', treatment: 'Blanqueamiento', lastVisit: '18 ago 2026', nextVisit: '15 sep · 15:00', dentist: 'Luis Medina', dentistInitials: 'LM', status: 'tratamiento' },
  { name: 'Ana Rodríguez', initials: 'AR', treatment: 'Extracción', lastVisit: '02 ago 2026', nextVisit: 'Sin confirmar', dentist: 'Carla Aguirre', dentistInitials: 'CA', status: 'pendiente' },
  { name: 'Carla Núñez', initials: 'CN', treatment: 'Seguimiento', lastVisit: '30 jul 2026', nextVisit: 'Sin confirmar', dentist: 'Luis Medina', dentistInitials: 'LM', status: 'pendiente' },
  { name: 'Martín Salas', initials: 'MS', treatment: 'Extracción', lastVisit: '11 ago 2026', nextVisit: 'Sin confirmar', dentist: 'Ana Torres', dentistInitials: 'AT', status: 'pendiente' },
  { name: 'Sofía Castro', initials: 'SC', treatment: 'Blanqueamiento', lastVisit: '28 ago 2026', nextVisit: '—', dentist: 'Ana Torres', dentistInitials: 'AT', status: 'concluido' },
  { name: 'Pablo Vega', initials: 'PV', treatment: 'Implante', lastVisit: '21 ago 2026', nextVisit: '—', dentist: 'Luis Medina', dentistInitials: 'LM', status: 'concluido' },
  { name: 'Lucía Ortiz', initials: 'LO', treatment: 'Limpieza dental', lastVisit: '12 ago 2026', nextVisit: '—', dentist: 'Carla Aguirre', dentistInitials: 'CA', status: 'concluido' },
];
