import type {AppState,SemesterId} from '../types/schedule';
import {incidentAnchor,validateIncidentLedger,type Incident} from './weeklyIncidents';
import {validateReservations,type Reservation} from './roomReservations';

/** Capa excepcional (incidencias y reservas). Nunca modifica el horario ordinario. */
export type SemesterLedger={anchor:string;incidents:Incident[];reservations:Reservation[]};
export type WeeklyLedgers=Partial<Record<SemesterId,SemesterLedger>>;
export type LedgerStatus='empty'|'current'|'stale';
export const WEEKLY_FORMAT='educ-weekly-v1';
export const SEMESTERS:SemesterId[]=['S1','S2'];

/** Huella breve (cyrb53) para detectar cambios; no es una medida de seguridad. */
export function fingerprint(text:string){
 let a=0xdeadbeef,b=0x41c6ce57;
 for(let i=0;i<text.length;i++){const c=text.charCodeAt(i);a=Math.imul(a^c,2654435761);b=Math.imul(b^c,1597334677);}
 a=Math.imul(a^(a>>>16),2246822507)^Math.imul(b^(b>>>13),3266489909);
 b=Math.imul(b^(b>>>16),2246822507)^Math.imul(a^(a>>>13),3266489909);
 return (4294967296*(2097151&b)+(a>>>0)).toString(36)+'-'+text.length.toString(36);
}
export const semesterAnchor=(st:AppState,sem:SemesterId)=>fingerprint(incidentAnchor(st,sem));
export const emptyLedger=(st:AppState,sem:SemesterId):SemesterLedger=>({anchor:semesterAnchor(st,sem),incidents:[],reservations:[]});
export function ledgerStatus(st:AppState,sem:SemesterId,ledger:SemesterLedger|undefined):LedgerStatus{
 if(!ledger||(!ledger.incidents.length&&!ledger.reservations.length))return 'empty';
 return ledger.anchor===semesterAnchor(st,sem)?'current':'stale';
}
export function ledgerErrors(st:AppState,sem:SemesterId,incidents:Incident[],reservations:Reservation[]):string[]{
 const errors=incidents.length?validateIncidentLedger(st,sem,incidents):[];
 if(errors.length)return errors;
 return reservations.length?validateReservations(st,sem,reservations,incidents):[];
}
const isRecord=(x:unknown):x is Record<string,unknown>=>!!x&&typeof x==='object'&&!Array.isArray(x);
/** Comprobación de forma; la compatibilidad con el horario se evalúa aparte. */
export function parseLedgers(value:unknown):WeeklyLedgers{
 if(!isRecord(value))throw new Error('Registro semanal ilegible.');
 const out:WeeklyLedgers={};
 for(const [sem,entry] of Object.entries(value)){
  if(!SEMESTERS.includes(sem as SemesterId)||!isRecord(entry)||typeof entry.anchor!=='string'||!Array.isArray(entry.incidents)||!Array.isArray(entry.reservations)||entry.incidents.length>200||entry.reservations.length>200)throw new Error('Registro semanal con formato no válido.');
  for(const i of entry.incidents)if(!isRecord(i)||typeof i.id!=='string'||typeof i.sessionId!=='string'||typeof i.reason!=='string'||i.semester!==sem||!Number.isInteger(i.week)||!['cancel','replace','move','recover'].includes(i.kind as string))throw new Error('Incidencia con formato no válido.');
  for(const r of entry.reservations)if(!isRecord(r)||typeof r.id!=='string'||typeof r.title!=='string'||typeof r.roomId!=='string'||typeof r.day!=='string'||typeof r.slotId!=='string'||typeof r.kind!=='string'||r.semester!==sem||!Number.isInteger(r.startWeek)||!Number.isInteger(r.endWeek)||!Number.isInteger(r.attendees))throw new Error('Reserva con formato no válido.');
  out[sem as SemesterId]=entry as unknown as SemesterLedger;
 }
 return out;
}
export function encodeLedgers(ledgers:WeeklyLedgers){return JSON.stringify({format:WEEKLY_FORMAT,semesters:ledgers});}
export function decodeLedgers(raw:string|null):WeeklyLedgers{
 if(raw===null)return {};
 if(raw.length>2_000_000)throw new Error('Registro semanal demasiado grande.');
 const parsed=JSON.parse(raw);
 if(!isRecord(parsed)||parsed.format!==WEEKLY_FORMAT)throw new Error('Formato de registro semanal no reconocido.');
 return parseLedgers(parsed.semesters);
}
