export function calendarDate(year:number,month:number,day:number) {
  return `${year}-${String(month+1).padStart(2,'0')}-${String(day).padStart(2,'0')}`;
}
export function parseCalendarDate(value:string) {
  if(!/^\d{4}-\d{2}-\d{2}$/.test(value))return null;
  const [year,month,day]=value.split('-').map(Number);
  const date=new Date(Date.UTC(year,month-1,day));
  return date.getUTCFullYear()===year&&date.getUTCMonth()===month-1&&date.getUTCDate()===day?{year,month:month-1,day}:null;
}
export function calendarCells(year:number,month:number) {
  const offset=(new Date(Date.UTC(year,month,1)).getUTCDay()+6)%7;
  const days=new Date(Date.UTC(year,month+1,0)).getUTCDate();
  return Array.from({length:Math.ceil((offset+days)/7)*7},(_,index)=>index>=offset&&index<offset+days?index-offset+1:null);
}
export function displayCalendarDate(value:string) {
  return parseCalendarDate(value)?value.split('-').reverse().join('/'):value;
}
export function calendarDateAllowed(value:string,min?:string,max?:string) {
  return !!parseCalendarDate(value)&&(!min||value>=min)&&(!max||value<=max);
}
