import type { AppState, AttendanceRecord, PeriodBlockRequirement, SessionKind, SharedAttendanceRecord } from '../types/schedule';
import { isAttendanceRecord, sharedAttendanceStale } from './attendance';
import { validateState } from './stateValidation';
import { validateScheduleIndependently } from './independentValidator';

// A narrow patch, never a full-state replacement. Null explicitly removes an item.
export type DocumentaryPatch = {
  academicYear: string;
  attendance?: {subjectId:string; kind:SessionKind; record:AttendanceRecord|null}[];
  shared?: {id:string; record:SharedAttendanceRecord|null}[];
  periods?: {subjectId:string; periodId:string; record:PeriodBlockRequirement|null}[];
};
const kinds=['normal','gran_grupo','desdoblado'];
function object(value:unknown, allowed:string[], required:string[]=allowed): Record<string,unknown> {
  if(!value||typeof value!=='object'||Array.isArray(value)||Object.keys(value).some(k=>!allowed.includes(k))||required.some(k=>!Object.prototype.hasOwnProperty.call(value,k)))throw new Error('Campos documentales incorrectos');
  return value as Record<string,unknown>;
}
function text(v:unknown):string {if(typeof v!=='string'||!v.trim())throw new Error('Identificador o texto vacío');return v;}
function list(v:unknown):unknown[]{if(!Array.isArray(v)||v.length>3000)throw new Error('Lista documental inválida o excesiva');return v;}
export function previewDocumentaryPatch(state:AppState, raw:unknown) {
  const root=object(raw,['academicYear','attendance','shared','periods'],['academicYear']);
  if(root.academicYear!==state.config.academicYear)throw new Error('Curso académico distinto');
  const next=structuredClone(state);const touched=new Set<string>();
  const counts={attendance:0,shared:0,periods:0,removed:0};
  function once(key:string[]){const k=JSON.stringify(key);if(touched.has(k))throw new Error('Operación documental duplicada');touched.add(k);}
  function subject(id:unknown){const sub=next.subjects.find(x=>x.id===text(id));if(!sub)throw new Error('Oferta inexistente');return sub;}
  for(const entry of list(root.attendance===undefined?[]:root.attendance)){
    const e=object(entry,['subjectId','kind','record']);const sub=subject(e.subjectId);const kind=text(e.kind) as SessionKind;
    if(!kinds.includes(kind))throw new Error('Modalidad inválida');once(['attendance',sub.id,kind]);
    const map={...sub.attendanceByKind};
    if(e.record===null){if(!map[kind])throw new Error('Registro individual inexistente');delete map[kind];counts.removed++;}
    else{object(e.record,['status','count','source'],['status','source']);if(!isAttendanceRecord(e.record))throw new Error('Matrícula individual inválida');map[kind]=structuredClone(e.record);}
    sub.attendanceByKind=map;counts.attendance++;
  }
  for(const entry of list(root.shared===undefined?[]:root.shared)){
    const e=object(entry,['id','record']);const id=text(e.id);once(['shared',id]);const records=next.sharedAttendance??[];const old=records.find(r=>r.id===id);
    if(e.record===null){if(!old)throw new Error('Registro conjunto inexistente');counts.removed++;}
    else{const r=object(e.record,['id','academicYear','semesterId','sharedOfferKey','kind','startWeek','endWeek','members','uniqueCount','source']);if(r.id!==id||r.academicYear!==root.academicYear)throw new Error('Identidad de matrícula conjunta incompatible');for(const m of list(r.members))object(m,['subjectId','courseId','count','attendanceSource']);if(sharedAttendanceStale(next,r as unknown as SharedAttendanceRecord))throw new Error('Recuento conjunto inválido o sin respaldo individual vigente');}
    next.sharedAttendance=[...records.filter(r=>r.id!==id),...(e.record===null?[]:[structuredClone(e.record) as SharedAttendanceRecord])];counts.shared++;
  }
  for(const entry of list(root.periods===undefined?[]:root.periods)){
    const e=object(entry,['subjectId','periodId','record']);const sub=subject(e.subjectId);const id=text(e.periodId);once(['period',sub.id,id]);const records=sub.periodBlockRequirements??[];
    if(e.record===null){if(!records.some(r=>r.periodId===id))throw new Error('Requisito de periodo inexistente');counts.removed++;}
    else{const r=object(e.record,['academicYear','courseId','semesterId','periodId','startWeek','endWeek','counts','source']);object(r.counts,kinds);const p=next.courses.find(c=>c.id===sub.courseId)?.semesters[sub.semesterId].weekPeriods?.find(p=>p.id===id);if(!p||r.academicYear!==root.academicYear||r.courseId!==sub.courseId||r.semesterId!==sub.semesterId||r.periodId!==id||r.startWeek!==p.startWeek||r.endWeek!==p.endWeek)throw new Error('Contexto de periodo incompatible');}
    sub.periodBlockRequirements=[...records.filter(r=>r.periodId!==id),...(e.record===null?[]:[structuredClone(e.record) as PeriodBlockRequirement])];counts.periods++;
  }
  if(!touched.size)throw new Error('No hay operaciones documentales');
  const check=validateState(next);if(!check.valid)throw new Error(check.error);
  return {candidate:next,counts,checks: (['S1','S2'] as const).map(s=>({semester:s,...validateScheduleIndependently(next,s)}))};
}
