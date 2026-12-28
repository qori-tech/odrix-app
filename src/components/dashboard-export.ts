import { Share } from 'react-native';
export type DashboardExportRow = { label: string; value: string };
export async function exportDashboard(rows: DashboardExportRow[]) {
  await Share.share({ title: 'Resumen de la clínica', message: `Dashboard · Datos de Supabase\n${rows.map(row => `${row.label}: ${row.value}`).join('\n')}` });
}
