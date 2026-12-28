import type { DashboardExportRow } from './dashboard-export';
export async function exportDashboard(rows: DashboardExportRow[]) {
  const quote = (value: string) => `"${value.replaceAll('"', '""')}"`;
  const exportedAt = new Date().toISOString();
  const date=exportedAt.slice(0,10);
  const csv = [['Exportado (UTC)', 'Indicador', 'Valor', 'Origen'], ...rows.map(row => [exportedAt, row.label, row.value, 'Supabase'])].map(row => row.map(quote).join(';')).join('\r\n');
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
  const link = document.createElement('a'); link.href = url; link.download = `resumen-clinica-${date}.csv`;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
