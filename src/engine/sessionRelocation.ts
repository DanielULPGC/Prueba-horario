import {sessionTeachingRange} from './academicCalendar';
import type {AppState, DayId, ScheduledSession} from '../types/schedule';
import {validateState} from './stateValidation';
import {validateScheduleIndependently} from './independentValidator';
import {detectConflicts} from './conflictDetector';
import {resolvePhysicalAttendance} from './attendance';

export type Destination={day:DayId;slotId:string;roomId:string};
export type Relocation={base:AppState; destination:Destination; ids:string[]; sessions:ScheduledSession[]; reasons:string[]; attendance:number|null; estimated:boolean};
const duration=(t:{startHour:number;endHour:number})=>Math.round((t.endHour-t.startHour)*60);
function weeks(state:AppState,s:ScheduledSession):[number,number] {const r=sessionTeachingRange(state,s);if(!r)throw Error('Periodo lectivo no identificable.');return r;}
const overlap=(a:[number,number],b:[number,number])=>a[0]<=b[1]&&b[0]<=a[1];
function sameTime(state:AppState,a:ScheduledSession,b:ScheduledSession){const x=state.config.timeSlots.find(t=>t.id===a.slotId),y=state.config.timeSlots.find(t=>t.id===b.slotId);return !!x&&!!y&&a.day===b.day&&x.startHour===y.startHour&&x.endHour===y.endHour;}
/** Connected physical class, including transitive partial week overlaps. */
export function physicalClass(state:AppState,id:string):ScheduledSession[]{
 const s=state.sessions.find(s=>s.id===id);if(!s)throw Error('Sesión inexistente.');weeks(state,s);
 if(!s.sharedOfferKey)return [s];
 const family=state.sessions.filter(x=>x.semesterId===s.semesterId&&x.sharedOfferKey===s.sharedOfferKey&&x.kind===s.kind&&x.roomId===s.roomId&&sameTime(state,x,s));
 const group=[s];for(let i=0;i<group.length;i++)for(const x of family)if(!group.includes(x)&&overlap(weeks(state,x),weeks(state,group[i])))group.push(x);
 // Refuse ambiguous shared relationships rather than silently splitting them.
 for(const a of group){if(state.subjects.find(x=>x.id===a.subjectId)?.sharedOfferKey!==a.sharedOfferKey)throw Error('Vínculo de oferta incoherente.');
 for(const b of state.sessions)if(!group.includes(b)&&b.semesterId===a.semesterId&&b.sharedOfferKey===a.sharedOfferKey&&b.kind===a.kind&&sameTime(state,a,b)&&overlap(weeks(state,a),weeks(state,b)))throw Error('Clase compartida con aulas distintas: revisar vínculo.');}
 return group;
}
function checks(state:AppState,semester:ScheduledSession['semesterId']){
 const v=validateScheduleIndependently(state,semester).violations.map(x=>({code:x.code,ids:x.sessionIds,detail:x.detail}));
 const d=detectConflicts(state,semester).filter(x=>x.severity==='error'||x.type==='room_capacity_exceeded'||x.type==='professor_overload').map(x=>({code:x.type,ids:x.sessionIds,detail:x.detail}));return [...v,...d];
}
const key=(x:{code:string;ids:string[];detail:string})=>JSON.stringify([x.code,[...x.ids].sort(),x.detail]);
export function prepareRelocation(state:AppState,id:string,destination:Destination,swapId?:string):Relocation{
 const result:Relocation={base:state,destination,ids:[],sessions:state.sessions,reasons:[],attendance:null,estimated:false};
 try{
 const valid=validateState(state);if(!valid.valid)throw Error(valid.error);
 const source=physicalClass(state,id),anchor=source[0],target=swapId?physicalClass(state,swapId):[];
 if(!swapId&&source.every(x=>x.day===destination.day&&x.slotId===destination.slotId&&x.roomId===destination.roomId))throw Error('Selecciona una posición diferente.');
 if(target.some(x=>source.includes(x)))throw Error('No se puede intercambiar una clase consigo misma.');
 if(target.length&&target[0].semesterId!==anchor.semesterId)throw Error('Semestres distintos.');
 if(target.length&&(target[0].day!==destination.day||target[0].slotId!==destination.slotId||target[0].roomId!==destination.roomId))throw Error('El intercambio debe usar la posición exacta de la otra clase.');
 const moves=[{rows:source,to:destination},...(target.length?[{rows:target,to:{day:anchor.day,slotId:anchor.slotId,roomId:anchor.roomId}}]:[])];
 const ids=new Set(moves.flatMap(m=>m.rows.map(x=>x.id)));result.ids=[...ids];
 const updated=new Map<string,ScheduledSession>();
 for(const m of moves){
 const room=state.rooms.find(r=>r.id===m.to.roomId),slot=state.config.timeSlots.find(t=>t.id===m.to.slotId);if(!room||!slot)throw Error('Aula o franja inexistente.');
 for(const row of m.rows){
 if(row.locked)throw Error('La clase contiene una sesión fijada.');
 const original=state.config.timeSlots.find(t=>t.id===row.slotId)!;if(duration(original)!==duration(slot))throw Error('La duración lectiva debe conservarse.');
 const sub=state.subjects.find(s=>s.id===row.subjectId)!;const sem=state.courses.find(c=>c.id===row.courseId)!.semesters[row.semesterId];const p=sem.weekPeriods?.find(p=>p.id===row.periodId);
 if(!state.config.activeDays.includes(m.to.day)||!(p?.days??sem.days).includes(m.to.day)||!(p?.slotIds??sem.slotIds??state.config.timeSlots.map(t=>t.id)).includes(slot.id))throw Error('Día o franja no autorizados para todos los grupos.');
 if(sub.requiredRoomType!==room.type&&sub.preferredRoomId!==room.id&&!(row.kind==='desdoblado'&&sub.desdobladoRoomId===room.id))throw Error('Tipo de aula incompatible.');
 if(row.kind==='desdoblado'&&sub.desdobladoRoomId&&sub.desdobladoRoomId!==room.id)throw Error('El desdoblamiento tiene un aula específica.');
 const parallel=(sem.parallelRoomIds?.length??0)>1;if(parallel&&!sem.parallelRoomIds!.includes(room.id))throw Error('Aula fuera de las columnas paralelas del grupo.');
 updated.set(row.id,{...row,day:m.to.day,slotId:slot.id,roomId:room.id,parallelRoomId:parallel?room.id:row.parallelRoomId});
 }
 for(let w=1;w<=15;w++){
 const active=m.rows.filter(s=>{const [a,b]=weeks(state,s);return a<=w&&w<=b;});if(!active.length)continue;
 const a=resolvePhysicalAttendance(state,anchor.semesterId,active[0].sharedOfferKey,active[0].kind,w,active.map(s=>({course:state.courses.find(c=>c.id===s.courseId),subject:state.subjects.find(x=>x.id===s.subjectId)})));
 if(m.rows===source){result.attendance=Math.max(result.attendance??0,a.count);result.estimated ||= a.estimated;}
 if(a.unknown)throw Error('Matrícula desconocida en la clase.');
 if(a.count>room.capacity)throw Error(`Aforo insuficiente: ${a.count} estudiantes para ${room.capacity} plazas (semana ${w}).`);
 }
 }
 const sessions=state.sessions.map(s=>updated.get(s.id)??s);const candidate={...state,sessions};
 for(const m of moves)for(const row of m.rows){const moved=updated.get(row.id)!;if(!moved.sharedOfferKey)continue;
 for(const other of sessions)if(!m.rows.some(x=>x.id===other.id)&&other.semesterId===moved.semesterId&&other.sharedOfferKey===moved.sharedOfferKey&&other.kind===moved.kind&&sameTime(candidate,moved,other)&&overlap(weeks(candidate,moved),weeks(candidate,other)))throw Error('El cambio fusionaría o desincronizaría clases compartidas distintas.');}
 const check=validateState(candidate);if(!check.valid)throw Error(check.error);
 const previous=new Set(checks(state,anchor.semesterId).map(key));
 const violations=checks(candidate,anchor.semesterId).filter(x=>x.ids.some(id=>ids.has(id))||!previous.has(key(x)));
 result.reasons=[...new Set(violations.map(x=>`${x.code}: ${x.detail}`))];
 if(!result.reasons.length)result.sessions=sessions;
 }catch(e){result.reasons=[e instanceof Error?e.message:String(e)];}
 return result;
}
export function relocationCanApply(p:Relocation,current:AppState){return p.base===current&&p.reasons.length===0&&p.sessions!==current.sessions&&p.ids.length>0;}
/** Bounded synchronous search. Prioritize unchanged time, then same room, then other combinations. */
export function suggestRelocations(state:AppState,id:string,limit=8,budget=60){
 const s=state.sessions.find(x=>x.id===id);if(!s)return {options:[],tested:0,truncated:false};
 const slots=state.config.timeSlots.filter(t=>duration(t)===duration(state.config.timeSlots.find(x=>x.id===s.slotId)!));
 const rooms=[...state.rooms].sort((a,b)=>Number(b.id===s.roomId)-Number(a.id===s.roomId)||b.capacity-a.capacity);
 const candidates=state.config.activeDays.flatMap(day=>slots.flatMap(t=>rooms.map(r=>({day,slotId:t.id,roomId:r.id})))).filter(x=>x.day!==s.day||x.slotId!==s.slotId||x.roomId!==s.roomId);
 const rank=(x:Destination)=>x.day===s.day&&x.slotId===s.slotId?0:x.roomId===s.roomId?1:2;candidates.sort((a,b)=>rank(a)-rank(b));
 const options:Relocation[]=[];let tested=0;
 for(const d of candidates){if(tested>=budget||options.length>=limit)break;tested++;const p=prepareRelocation(state,id,d);if(relocationCanApply(p,state))options.push(p);}
 return {options,tested,truncated:tested<candidates.length};
}
