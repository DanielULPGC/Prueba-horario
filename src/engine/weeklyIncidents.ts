import type {AppState, ScheduledSession, SemesterId, DayId} from '../types/schedule';
import {sessionTeachingRange,sessionInTeachingWeek} from './academicCalendar';
import {physicalClass} from './sessionRelocation';
import {validateScheduleIndependently} from './independentValidator';
import {resolvePhysicalAttendance} from './attendance';
import {validateState} from './stateValidation';
export type Incident={id:string;semester:SemesterId;week:number;sessionId:string;kind:'cancel'|'replace'|'move'|'recover';reason:string;day?:DayId;slotId?:string;roomId?:string;teacherId?:string;recoveryWeek?:number};
export type IncidentResult={rows:ScheduledSession[];cancelled:ScheduledSession[];errors:string[];warnings:string[];affected:string[]};
const exact=(s:ScheduledSession)=>JSON.stringify(s);
const periodCodes=new Set(['PERIOD_REQUIREMENT_INVALID','PERIOD_REQUIREMENT_STALE','PERIOD_DOCUMENTED_COUNT']);
function findings(st:AppState,sem:SemesterId,week:number,rows:ScheduledSession[]){
 // Temporary projection for a single nominal week. Never persist this state.
 const courses=st.courses.map(c=>{const cfg=c.semesters[sem];return {...c,semesters:{...c.semesters,[sem]:{...cfg,weeksLabel:`SEMANA ${week}`,weekPeriods:cfg.weekPeriods?.map(p=>({...p,startWeek:week,endWeek:week}))}}};});
 return validateScheduleIndependently({...st,courses,sessions:rows},sem).violations.filter(v=>!periodCodes.has(v.code));
}
const findingKey=(v:{code:string;sessionIds:string[];detail:string})=>JSON.stringify([v.code,[...v.sessionIds].sort(),v.detail]);
export function incidentAnchor(st:AppState,sem:SemesterId){return JSON.stringify([st.config,st.courses,st.rooms,st.subjects,st.professors,st.sharedAttendance??[],st.sessions.filter(s=>s.semesterId===sem).map(exact)]);}
export function evaluateIncidents(st:AppState,sem:SemesterId,week:number,ledger:Incident[]):IncidentResult{
 const ordinary=st.sessions.filter(s=>s.semesterId===sem&&sessionInTeachingWeek(st,s,week));const result:IncidentResult={rows:ordinary,cancelled:[],errors:[],warnings:[],affected:[]};
 try{
 const v=validateState(st);if(!v.valid)throw Error(v.error);if(!Number.isInteger(week)||week<1||week>15||!['S1','S2'].includes(sem)||!Array.isArray(ledger)||ledger.length>200)throw Error('Semana, semestre o registro inválido.');
 const ids=new Set<string>(), touched=new Set<string>(), removed:ScheduledSession[]=[], updates=new Map<string,ScheduledSession>(), operation=new Map<string,string>();let rows=[...ordinary];
 const relevant=ledger.filter(i=>i.semester===sem&&(i.week===week||i.kind==='recover'&&i.recoveryWeek===week));
 for(const i of relevant){
 if(!i.id||ids.has(i.id)||typeof i.reason!=='string'||!i.reason.trim()||i.reason.length>500||!['cancel','replace','move','recover'].includes(i.kind))throw Error('Incidencia inválida o duplicada.');ids.add(i.id);
 const source=st.sessions.find(s=>s.id===i.sessionId&&s.semesterId===sem);if(!source||!sessionInTeachingWeek(st,source,i.week))throw Error('Sesión fuera del periodo lectivo de origen.');
 const family=physicalClass(st,source.id).filter(s=>sessionInTeachingWeek(st,s,i.week));if(!family.length||family.some(s=>s.locked))throw Error('Clase fijada o no evaluable.');
 if(i.kind==='recover'&&(!Number.isInteger(i.recoveryWeek)||i.recoveryWeek!<1||i.recoveryWeek!>15||i.recoveryWeek===i.week||family.some(s=>!sessionInTeachingWeek(st,s,i.recoveryWeek!))))throw Error('Recuperación: semana distinta dentro del periodo de todos los grupos.');
 const origin=i.week===week;const replacement=i.kind==='recover'&&!origin;
 for(const s of family){const k=s.id+':'+(replacement?'recovery':'ordinary');if(touched.has(k))throw Error('Dos incidencias sobre la misma clase y semana.');touched.add(k);result.affected.push(s.id);}
 if(i.kind==='cancel'||i.kind==='recover'&&origin){removed.push(...family);rows=rows.filter(s=>!family.some(f=>f.id===s.id));continue;}
 for(const s of family){
 let n={...s};const sub=st.subjects.find(x=>x.id===s.subjectId)!;const cfg=st.courses.find(c=>c.id===s.courseId)!.semesters[sem];const p=cfg.weekPeriods?.find(p=>p.id===s.periodId);
 if(i.kind==='replace'){if(!i.teacherId||!st.professors.some(t=>t.id===i.teacherId)||family.every(f=>f.professorId===i.teacherId))throw Error('Docente sustituto inexistente o sin cambio.');n.professorId=i.teacherId;}
 else {const slot=st.config.timeSlots.find(t=>t.id===i.slotId),old=st.config.timeSlots.find(t=>t.id===s.slotId),room=st.rooms.find(r=>r.id===i.roomId);if(!slot||!old||!room||!i.day||!st.config.activeDays.includes(i.day)||!(p?.days??cfg.days).includes(i.day)||!(p?.slotIds??cfg.slotIds??st.config.timeSlots.map(t=>t.id)).includes(slot.id)||Math.round((slot.endHour-slot.startHour)*60)!==Math.round((old.endHour-old.startHour)*60))throw Error('Destino o duración incompatible.');if(sub.requiredRoomType!==room.type&&sub.preferredRoomId!==room.id&&!(s.kind==='desdoblado'&&sub.desdobladoRoomId===room.id)||s.kind==='desdoblado'&&sub.desdobladoRoomId&&sub.desdobladoRoomId!==room.id)throw Error('Tipo de aula incompatible.');const parallel=(cfg.parallelRoomIds?.length??0)>1;if(parallel&&!cfg.parallelRoomIds!.includes(room.id))throw Error('Aula fuera de las columnas del grupo.');n={...n,day:i.day,slotId:slot.id,roomId:room.id,parallelRoomId:parallel?room.id:s.parallelRoomId};if(!replacement&&n.day===s.day&&n.slotId===s.slotId&&n.roomId===s.roomId)throw Error('No hay cambio de ubicación.');}
 if(replacement)n.id=`R21:${i.id}:${s.id}`;updates.set(n.id,n);operation.set(n.id,i.id);
 }
 const moved=[...updates.values()].filter(s=>family.some(f=>s.id===f.id||s.id===`R21:${i.id}:${f.id}`));
 if(i.kind!=='replace'){const a=resolvePhysicalAttendance(st,sem,source.sharedOfferKey,source.kind,week,family.map(s=>({course:st.courses.find(c=>c.id===s.courseId),subject:st.subjects.find(x=>x.id===s.subjectId)})));if(a.unknown||a.count>st.rooms.find(r=>r.id===i.roomId)!.capacity)throw Error('Aforo insuficiente o matrícula desconocida.');if(a.estimated)result.warnings.push('Aforo calculado con matrícula estimada.');}
 for(const n of moved){if(n.professorId){const t=st.professors.find(x=>x.id===n.professorId)!;if(!t.availability[`${n.day}__${n.slotId}`])result.warnings.push('Disponibilidad docente no declarada.');}else result.warnings.push('Sesión sin docente asignado.');}
 rows=rows.map(s=>updates.get(s.id)??s);if(replacement)rows.push(...moved);
 }
 // An unresolvable period can conceal a conflicting resource; fail closed for changes.
 const changed=[...updates.values()];for(const u of st.sessions.filter(s=>s.semesterId===sem&&!sessionTeachingRange(st,s)))if(changed.some(n=>n.day===u.day&&(n.roomId===u.roomId||n.courseId===u.courseId||!!n.professorId&&n.professorId===u.professorId)))throw Error('Existe un periodo incierto en un recurso afectado.');
 // Prevent a recovered or moved shared class from silently merging with a different physical class.
 for(const n of changed)if(n.sharedOfferKey&&rows.some(x=>x.id!==n.id&&x.sharedOfferKey===n.sharedOfferKey&&x.kind===n.kind&&x.day===n.day&&x.slotId===n.slotId&&operation.get(x.id)!==operation.get(n.id)))throw Error('Posible fusión con otra clase compartida.');
 if(new Set(rows.map(s=>s.id)).size!==rows.length)throw Error('Identificadores duplicados.');
 const previous=new Set(findings(st,sem,week,ordinary).map(findingKey));for(const f of findings(st,sem,week,rows))if(!previous.has(findingKey(f)))result.errors.push(`${f.code}: ${f.detail}`);
 if(!result.errors.length){result.rows=rows;result.cancelled=removed;}
 }catch(e){result.errors.push(e instanceof Error?e.message:String(e));}
 result.warnings=[...new Set(result.warnings)];return result;
}
export function validateIncidentLedger(st:AppState,sem:SemesterId,ledger:Incident[]){
 const ids=new Set<string>();const weeks=new Set<number>();if(!Array.isArray(ledger)||ledger.length>200)return ['Registro inválido o demasiado grande.'];
 for(const i of ledger){if(!i||typeof i.id!=='string'||!i.id.trim()||i.id.length>120||ids.has(i.id)||i.semester!==sem||!Number.isInteger(i.week)||i.week<1||i.week>15)return ['Identidad o semana de incidencia inválida.'];ids.add(i.id);weeks.add(i.week);if(i.kind==='recover'){if(!Number.isInteger(i.recoveryWeek)||i.recoveryWeek!<1||i.recoveryWeek!>15)return ['Semana de recuperación inválida.'];weeks.add(i.recoveryWeek!);}}
 return [...weeks].flatMap(w=>evaluateIncidents(st,sem,w,ledger).errors.map(e=>`Semana ${w}: ${e}`));
}
/** Bounded destination search for one weekly exception, preserving the original room. */
export function suggestIncidentDestinations(st:AppState,sem:SemesterId,ledger:Incident[],draft:Incident,limit=4,budget=18){
 const source=st.sessions.find(s=>s.id===draft.sessionId&&s.semesterId===sem);const options:Incident[]=[];let tested=0;
 if(!source||!['move','recover'].includes(draft.kind)||draft.semester!==sem||!draft.reason.trim())return {options,tested};
 const original=st.config.timeSlots.find(t=>t.id===source.slotId);if(!original)return {options,tested};
 const candidates=st.config.activeDays.flatMap(day=>st.config.timeSlots.filter(t=>Math.round((t.endHour-t.startHour)*60)===Math.round((original.endHour-original.startHour)*60)).map(t=>({day,slotId:t.id,roomId:source.roomId}))).sort((a,b)=>Number(b.day===source.day)-Number(a.day===source.day));
 for(const dest of candidates){if(tested>=Math.min(30,Math.max(0,budget))||options.length>=Math.min(8,Math.max(0,limit)))break;if(draft.kind==='move'&&dest.day===source.day&&dest.slotId===source.slotId)continue;tested++;const i={...draft,...dest};if(!validateIncidentLedger(st,sem,[...ledger,i]).length)options.push(i);}
 return {options,tested};
}
