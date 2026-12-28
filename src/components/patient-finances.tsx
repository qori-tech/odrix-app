import { useNativeTheme } from '@/components/native-theme';
import { appColor } from '@/components/app-colors';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { ClinicalFormField as Field } from './clinical-form-field';
import type { TreatmentPlan } from './patient-clinical-sections';

type Currency = 'USD' | 'VES' | 'BOB' | 'EUR';
type BudgetItem = { id: string; description: string; quantity: number; unitCents: number };
type Payment = { id: string; cents: number; date: string; method: string; reference: string; note: string };
type Budget = { id: string; title: string; date: string; planId: string; currency: Currency; status: 'Borrador' | 'Aprobado' | 'Rechazado'; items: BudgetItem[]; payments: Payment[]; note: string };
type DraftItem = { id: string; description: string; quantity: string; unit: string };
type Draft = Omit<Budget, 'items'> & { items: DraftItem[] };
const uid = () => `${Date.now()}-${Math.random()}`;
const today = () => new Date().toLocaleDateString('en-CA', { timeZone: 'America/Caracas' });
const validDate = (value: string) => { const date = new Date(`${value}T12:00:00Z`); return /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(date.getTime()) && date.toISOString().slice(0,10) === value; };
// Store money in integer minor units to keep balances exact.
export function parseMoney(value: string): number | null {
  if (!/^\d{1,9}([.,]\d{1,2})?$/.test(value.trim())) return null;
  const [whole, fraction = ''] = value.trim().replace(',', '.').split('.');
  return Number(whole) * 100 + Number(fraction.padEnd(2, '0'));
}
const total = (budget: Budget) => budget.items.reduce((sum, item) => sum + item.quantity * item.unitCents, 0);
const paid = (budget: Budget) => budget.payments.reduce((sum, item) => sum + item.cents, 0);
const money = (cents: number, currency: Currency) => `${currency} ${new Intl.NumberFormat('es-VE', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(cents / 100)}`;
const newItem = (): DraftItem => ({ id: uid(), description: '', quantity: '1', unit: '' });

export function usePatientFinances() {
  const [records, setRecords] = useState<Record<string, Budget[]>>({});
  return { records, save: (patient: string, budget: Budget) => setRecords(current => { const list = current[patient] ?? []; return { ...current, [patient]: list.some(item => item.id === budget.id) ? list.map(item => item.id === budget.id ? budget : item) : [budget, ...list] }; }) };
}

export function PatientFinances({ name, plans, store }: { name: string; plans: TreatmentPlan[]; store: ReturnType<typeof usePatientFinances> }) {
  const { themeStyle } = useNativeTheme();
  const budgets = store.records[name] ?? [];
  const [draft, setDraft] = useState<Draft | null>(null);
  const [paymentBudget, setPaymentBudget] = useState<string | null>(null);
  const [amount, setAmount] = useState(''); const [paymentDate, setPaymentDate] = useState(today);
  const [method, setMethod] = useState('Efectivo'); const [reference, setReference] = useState(''); const [paymentNote, setPaymentNote] = useState('');
  const [error, setError] = useState(''); const [paymentError, setPaymentError] = useState('');
  const [filter, setFilter] = useState('Todos');
  const updateItem = (id: string, key: keyof DraftItem, value: string) => { setDraft(current => current ? { ...current, items: current.items.map(item => item.id === id ? { ...item, [key]: value } : item) } : null); setError(''); };
  const closePayment = () => { setPaymentBudget(null); setAmount(''); setPaymentDate(today()); setMethod('Efectivo'); setReference(''); setPaymentNote(''); setPaymentError(''); };
  const saveBudget = () => {
    if (!draft) return;
    if (!draft.title.trim() || !validDate(draft.date)) { setError('Completa el título y una fecha válida.'); return; }
    const items: BudgetItem[] = [];
    for (const item of draft.items) {
      const cents = parseMoney(item.unit);
      if (!item.description.trim() || !/^\d{1,3}$/.test(item.quantity) || Number(item.quantity) < 1 || cents === null || cents <= 0) { setError('Cada concepto necesita descripción, cantidad entera de 1 a 999 y precio mayor que cero (máximo dos decimales).'); return; }
      items.push({ id: item.id, description: item.description.trim(), quantity: Number(item.quantity), unitCents: cents });
    }
    if (!items.length) { setError('Añade al menos un concepto.'); return; }
    store.save(name, { ...draft, title: draft.title.trim(), items }); setDraft(null); setError('');
  };
  const draftTotal = draft?.items.reduce((sum, item) => sum + (parseMoney(item.unit) ?? 0) * (/^\d{1,3}$/.test(item.quantity) ? Number(item.quantity) : 0), 0) ?? 0;
  const shown = budgets.filter(budget => filter === 'Todos' || (filter === 'Con saldo' ? budget.status === 'Aprobado' && total(budget) > paid(budget) : budget.status === filter));
  return <View style={themeStyle(s.section)}>
    <View style={themeStyle(s.heading)}><View style={themeStyle({ flex: 1, minWidth: 200, gap: 6 })}><Text style={themeStyle(s.title)}>Presupuestos y pagos</Text><Text style={themeStyle(s.muted)}>Registro de abonos y saldos; no realiza cobros.</Text></View><Button label="Nuevo presupuesto" onPress={() => { setDraft({ id: uid(), title: '', date: today(), planId: '', currency: 'USD', status: 'Borrador', items: [newItem()], payments: [], note: '' }); setError(''); closePayment(); }} /></View>
    {draft && <View style={themeStyle(s.box)}>
      <Text style={themeStyle(s.title)}>{budgets.some(b => b.id === draft.id) ? 'Editar presupuesto' : 'Nuevo presupuesto'}</Text>
      <View style={themeStyle(s.grid)}><Field grid label="Título del presupuesto *" value={draft.title} onChangeText={title => setDraft({ ...draft, title })} placeholder="Ej. tratamiento de ortodoncia" /><Field grid label="Fecha *" value={draft.date} onChangeText={date => setDraft({ ...draft, date })} inputType="date" placeholder="AAAA-MM-DD" /></View>
      <Text style={themeStyle(s.label)}>Tratamiento asociado</Text><View style={themeStyle(s.choices)}><Choice label="General" selected={!draft.planId} onPress={() => setDraft({ ...draft, planId: '' })} />{plans.map(plan => <Choice key={plan.id} label={plan.title} selected={draft.planId === plan.id} onPress={() => setDraft({ ...draft, planId: plan.id })} />)}</View>
      <Text style={themeStyle(s.label)}>Moneda</Text><View style={themeStyle(s.choices)}>{(['USD', 'VES', 'BOB', 'EUR'] as Currency[]).map(currency => <Choice key={currency} label={currency} selected={draft.currency === currency} onPress={() => setDraft({ ...draft, currency })} />)}</View><Text style={themeStyle(s.caption)}>Abonos en la misma moneda, sin conversión.</Text>
      <Text style={themeStyle(s.title)}>Detalle de costos</Text>
      {draft.items.map((item, index) => <View key={item.id} style={themeStyle(s.itemForm)}><View style={themeStyle(s.heading)}><Text style={themeStyle(s.label)}>Concepto {index + 1}</Text>{draft.items.length > 1 && <Button secondary label={`Quitar concepto ${index + 1}`} onPress={() => setDraft({ ...draft, items: draft.items.filter(row => row.id !== item.id) })} />}</View><Field label={`Descripción ${index + 1} *`} value={item.description} onChangeText={value => updateItem(item.id, 'description', value)} placeholder="Procedimiento o material presupuestado" /><View style={themeStyle(s.grid)}><Field grid label={`Cantidad ${index + 1} *`} value={item.quantity} onChangeText={value => updateItem(item.id, 'quantity', value)} keyboardType="number-pad" inputMode="numeric" placeholder="1" /><Field grid label={`Precio unitario ${index + 1} (${draft.currency}) *`} value={item.unit} onChangeText={value => updateItem(item.id, 'unit', value)} keyboardType="decimal-pad" inputMode="decimal" placeholder="0,00" /></View></View>)}
      <View style={themeStyle(s.heading)}><Button secondary label="Añadir concepto" onPress={() => setDraft({ ...draft, items: [...draft.items, newItem()] })} /><Text style={themeStyle(s.total)}>Total: {money(draftTotal, draft.currency)}</Text></View>
      <Field label="Observaciones del presupuesto" value={draft.note} onChangeText={note => setDraft({ ...draft, note })} placeholder="Alcance y condiciones acordadas" multiline />
      <Text style={themeStyle(s.label)}>Estado del presupuesto</Text><View style={themeStyle(s.choices)}>{(['Borrador', 'Aprobado', 'Rechazado'] as const).map(status => <Choice key={status} label={status} selected={draft.status === status} onPress={() => setDraft({ ...draft, status })} />)}</View>
      {!!error && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={themeStyle(s.error)}>{error}</Text>}<View style={themeStyle(s.actions)}><Button secondary label="Cancelar" onPress={() => { setDraft(null); setError(''); }} /><Button label="Guardar presupuesto" onPress={saveBudget} /></View>
    </View>}
    <View style={themeStyle(s.choices)}>{['Todos', 'Borrador', 'Aprobado', 'Con saldo', 'Rechazado'].map(value => <Choice key={value} label={value} selected={filter === value} onPress={() => setFilter(value)} />)}</View>
    {shown.length === 0 && <View style={themeStyle(s.empty)}><Text style={themeStyle(s.muted)}>No hay presupuestos en esta vista.</Text></View>}
    {shown.map(budget => {
      const cost = total(budget); const received = paid(budget); const balance = cost - received;
      return <View key={budget.id} style={themeStyle(s.box)}>
        <View style={themeStyle(s.heading)}><Text style={themeStyle(s.title)}>{budget.title}</Text><Text style={themeStyle(s.badge)}>{budget.status}</Text></View><Text style={themeStyle(s.caption)}>{budget.date}{budget.planId ? ` · ${plans.find(plan => plan.id === budget.planId)?.title ?? 'Tratamiento asociado'}` : ''}</Text>
        {budget.items.map(item => <View key={item.id} style={themeStyle(s.lineItem)}><View style={themeStyle({ flex: 1, gap: 3 })}><Text style={themeStyle(s.text)}>{item.description}</Text><Text style={themeStyle(s.caption)}>{item.quantity} × {money(item.unitCents, budget.currency)}</Text></View><Text style={themeStyle(s.text)}>{money(item.unitCents * item.quantity, budget.currency)}</Text></View>)}
        <View style={themeStyle(s.balanceRow)}><Amount label="Total" value={money(cost, budget.currency)} /><Amount label="Abonado" value={money(received, budget.currency)} /><Amount label={budget.status === 'Aprobado' ? 'Saldo pendiente' : 'Por aprobar'} value={money(balance, budget.currency)} /></View>
        {!!budget.note && <Text style={themeStyle(s.muted)}>{budget.note}</Text>}
        <View style={themeStyle(s.actions)}>{budget.payments.length === 0 && <Button secondary label="Editar presupuesto" onPress={() => { closePayment(); setError(''); setDraft({ ...budget, items: budget.items.map(item => ({ id: item.id, description: item.description, quantity: String(item.quantity), unit: (item.unitCents / 100).toFixed(2) })) }); }} />}{budget.status === 'Aprobado' && balance > 0 && <Button label="Registrar abono" onPress={() => { closePayment(); setDraft(null); setPaymentBudget(budget.id); }} />}{budget.status === 'Aprobado' && balance === 0 && <Text style={themeStyle(s.paid)}>Presupuesto pagado</Text>}</View>
        {paymentBudget === budget.id && <View style={themeStyle(s.paymentForm)}><Text style={themeStyle(s.title)}>Nuevo abono · {budget.currency}</Text><View style={themeStyle(s.grid)}><Field grid label={`Importe (${budget.currency}) *`} value={amount} onChangeText={setAmount} keyboardType="decimal-pad" inputMode="decimal" placeholder="0,00" /><Field grid label="Fecha del abono *" value={paymentDate} onChangeText={setPaymentDate} maxDate={today()} inputType="date" placeholder="AAAA-MM-DD" /></View><Text style={themeStyle(s.label)}>Método de pago</Text><View style={themeStyle(s.choices)}>{['Efectivo', 'Transferencia', 'Tarjeta', 'Otro'].map(value => <Choice key={value} label={value} selected={method === value} onPress={() => setMethod(value)} />)}</View><Field label="Referencia (opcional)" value={reference} onChangeText={setReference} placeholder="Número de referencia o comprobante" /><Field label="Observaciones del abono" value={paymentNote} onChangeText={setPaymentNote} placeholder="Detalles del pago registrado" multiline />{!!paymentError && <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={themeStyle(s.error)}>{paymentError}</Text>}<View style={themeStyle(s.actions)}><Button secondary label="Cancelar abono" onPress={closePayment} /><Button label="Guardar abono" onPress={() => { const cents = parseMoney(amount); if (cents === null || cents <= 0) { setPaymentError('Introduce un importe mayor que cero, con máximo dos decimales.'); return; } if (cents > balance) { setPaymentError('El abono no puede superar el saldo pendiente.'); return; } if (!validDate(paymentDate) || paymentDate > today()) { setPaymentError('Introduce una fecha válida que no sea futura.'); return; } store.save(name, { ...budget, payments: [...budget.payments, { id: uid(), cents, date: paymentDate, method, reference: reference.trim(), note: paymentNote.trim() }] }); closePayment(); }} /></View></View>}
        {budget.payments.length > 0 && <View style={themeStyle(s.paymentHistory)}><Text style={themeStyle(s.title)}>Historial de abonos</Text>{budget.payments.map(payment => <View key={payment.id} style={themeStyle(s.paymentRow)}><View style={themeStyle({ flex: 1, gap: 4 })}><Text style={themeStyle(s.text)}>{payment.date} · {payment.method}</Text>{!!payment.reference && <Text style={themeStyle(s.caption)}>Referencia: {payment.reference}</Text>}{!!payment.note && <Text style={themeStyle(s.muted)}>{payment.note}</Text>}</View><Text style={themeStyle(s.paymentAmount)}>{money(payment.cents, budget.currency)}</Text></View>)}<Text style={themeStyle(s.caption)}>Importes y moneda bloqueados al registrar abonos.</Text></View>}
      </View>;
    })}
  </View>;
}
function Amount({ label, value }: { label: string; value: string }) {
  const { themeStyle } = useNativeTheme(); return <View style={themeStyle({ flex: 1, minWidth: 140, gap: 6 })}><Text style={themeStyle(s.caption)}>{label}</Text><Text style={themeStyle(s.total)}>{value}</Text></View>; }
function Choice({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const { themeStyle } = useNativeTheme(); return <Pressable accessibilityRole="button" accessibilityState={{ selected }} onPress={onPress} style={themeStyle([s.choice, selected && s.selected])}><Text style={themeStyle([s.text, selected && { color: appColor('#6D5DFB', 'text') }])}>{label}</Text></Pressable>; }
function Button({ label, secondary, onPress }: { label: string; secondary?: boolean; onPress: () => void }) {
  const { themeStyle } = useNativeTheme(); return <Pressable accessibilityRole="button" onPress={onPress} style={themeStyle(({ pressed }) => [s.button, secondary && s.secondary, pressed && { opacity: 0.75 }])}><Text style={themeStyle([s.buttonText, secondary && { color: appColor('#52525B', 'text') }])}>{label}</Text></Pressable>; }
const s = StyleSheet.create({
  section: { gap: 20 }, heading: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 12 }, title: { fontFamily: 'Inter', fontSize: 14, fontWeight: '600', color: appColor('#18181B', 'text') }, muted: { fontFamily: 'Inter', fontSize: 12, lineHeight: 19, color: appColor('#71717A', 'text') }, text: { fontFamily: 'Inter', fontSize: 12, lineHeight: 20, color: appColor('#52525B', 'text') }, caption: { fontFamily: 'Inter', fontSize: 10, lineHeight: 17, color: appColor('#71717A', 'text') }, label: { fontFamily: 'Inter', fontSize: 11, color: appColor('#71717A', 'text') },
  box: { borderWidth: 1, borderColor: appColor('#E4E4E7', 'border'), borderRadius: 12, padding: 18, gap: 16 }, grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 18 }, choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 }, choice: { minHeight: 38, borderRadius: 8, paddingHorizontal: 12, backgroundColor: appColor('#F4F4F7', 'surface'), justifyContent: 'center' }, selected: { backgroundColor: appColor('#EEECFF', 'surface'), borderWidth: 1, borderColor: appColor('#B7ACFC', 'border') }, button: { minHeight: 40, borderRadius: 8, paddingHorizontal: 14, justifyContent: 'center', backgroundColor: appColor('#6D5DFB', 'surface') }, secondary: { backgroundColor: appColor('#F3F2F8', 'surface') }, buttonText: { fontFamily: 'Inter', fontSize: 12, fontWeight: '500', color: appColor('#FFFFFF', 'text') }, actions: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'flex-end', alignItems: 'center', gap: 8 }, itemForm: { backgroundColor: appColor('#F8F9FC', 'surface'), borderRadius: 10, padding: 14, gap: 12 }, total: { fontFamily: 'Inter', fontSize: 16, fontWeight: '600', color: appColor('#18181B', 'text') }, error: { fontFamily: 'Inter', fontSize: 12, color: appColor('#BE3948', 'text'), lineHeight: 19 }, empty: { backgroundColor: appColor('#F8F9FC', 'surface'), borderRadius: 12, padding: 24 }, badge: { fontFamily: 'Inter', fontSize: 11, color: appColor('#6D5DFB', 'text'), backgroundColor: appColor('#EEECFF', 'surface'), paddingHorizontal: 10, paddingVertical: 5, borderRadius: 6 }, lineItem: { flexDirection: 'row', gap: 12, paddingBottom: 12, borderBottomWidth: 1, borderColor: appColor('#F0F0F3', 'border') }, balanceRow: { flexDirection: 'row', flexWrap: 'wrap', backgroundColor: appColor('#F8F9FC', 'surface'), borderRadius: 10, padding: 16, gap: 20 }, paymentForm: { borderWidth: 1, borderColor: appColor('#DCD7FE', 'border'), padding: 16, borderRadius: 10, gap: 14 }, paymentHistory: { gap: 12 }, paymentRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, borderBottomWidth: 1, borderColor: appColor('#F0F0F3', 'border'), paddingBottom: 12 }, paymentAmount: { fontFamily: 'Inter', fontSize: 13, fontWeight: '600', color: appColor('#15803D', 'text') }, paid: { fontFamily: 'Inter', fontSize: 12, color: appColor('#15803D', 'text') },
});
