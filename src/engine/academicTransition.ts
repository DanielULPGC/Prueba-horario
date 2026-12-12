import type {AppState, SemesterId, ScheduledSession} from '../types/schedule';
import {validateState} from './stateValidation';
import {semesterScopeErrors} from './semesterScope';
import {validateScheduleIndependently} from './independentValidator';
import {detectConflicts} from './conflictDetector';
import {physicalClass} from './sessionRelocation';
import {sessionTeachingRange} from './academicCalendar';
import {resolveAttendance} from './attendance';

// Common admission boundary for the fixed-catalogue standalone rehearsal.
// Compare against the trusted preceding state (edit) or embedded initial
// proposal (portable file). Existing defects are not a certificate of validity.
function canonical(x:unknown):unknown {
 if(Array.isArray(x))return x.map(canonical);
 if(x!==null&&typeof x==='object'){const o=x as Record<string,unknown>;return Object.fromEntries(Object.keys(o).sort().map(k=>[k,canonical(o[k])]));}
 return x;
}
const same=(a:unknown,b:unknown)=>JSON.stringify(canonical(a))===JSON.stringify(canonical(b));
const omit=(o:object,fields:string[])=>Object.fromEntries(Object.entries(o).filter(([k])=>!fields.includes(k)));
const position=(s:ScheduledSession)=>[s.day,s.slotId,s.roomId,s.parallelRoomId??''];
const teacher=(s:{professorId?:string})=>s.professorId??'';
function academicFindings(st:AppState,sem:SemesterId){
 const rows=new Map(st.sessions.map(s=>[s.id,s]));
 const result:{key:string;message:string}[]=[];
 const add=(code:string,ids:string[],detail:string)=>{
  const ordered=[...ids].sort();
  // The same finding on relocated rows is not grandfathered merely by ID.
  const loc=ordered.map(id=>{const s=rows.get(id);return s?position(s):null;});
  result.push({key:JSON.stringify([code,ordered,detail,loc]),message:`${code}: ${detail}${ordered.length?' ('+ordered.join(', ')+')':''}`});
 };
 for(const v of validateScheduleIndependently(st,sem,{distinguishOccurrences:true}).violations)add(v.code,v.sessionIds,v.detail);
 for(const v of detectConflicts(st,sem))if(v.severity==='error'||['room_capacity_exceeded','professor_overload','professor_subject_mismatch'].includes(v.type))add(v.type,v.sessionIds,v.detail);
 const subs=new Map(st.subjects.map(s=>[s.id,s]));
 for(const s of st.sessions.filter(s=>s.semesterId===sem))if(teacher(s)!==teacher(subs.get(s.subjectId)!))add('ENCARGO_INCOHERENTE',[s.id],`Docente de sesión distinto de la oferta ${s.subjectId}.`);
 const shared=new Map<string,typeof st.subjects>();
 for(const o of st.subjects.filter(o=>o.semesterId===sem&&o.sharedOfferKey)){const k=o.sharedOfferKey!;shared.set(k,[...(shared.get(k)??[]),o]);}
 for(const [k,offers] of shared)if(new Set(offers.map(teacher)).size>1){const ids=st.sessions.filter(s=>offers.some(o=>o.id===s.subjectId)).map(s=>s.id);add('ENCARGO_COMPARTIDO_INCOHERENTE',ids,`Ofertas vinculadas con encargo distinto: ${k}.`);}
 return result;
}
export function academicTransitionErrors(before:AppState,next:AppState,sem:SemesterId):string[]{
 const errors:string[]=[];
 try{
 const v=validateState(next);if(!v.valid)return [v.error??'Estado inválido.'];
 const b=validateState(before);if(!b.valid)return ['Referencia académica inválida.'];
 errors.push(...semesterScopeErrors(before,next,sem));
 if(!same(omit(before,['sessions','subjects','professors']),omit(next,['sessions','subjects','professors'])))errors.push('Catálogos de origen alterados.');
 const old=new Map(before.sessions.map(s=>[s.id,s])),now=new Map(next.sessions.map(s=>[s.id,s]));
 for(const [table,fields] of [['subjects',['professorId']],['sessions',['day','slotId','roomId','parallelRoomId','professorId']]] as const){
  const orig=new Map<string,object>(before[table].map(s=>[s.id,s] as const));
  if(orig.size!==next[table].length)errors.push('Cobertura de '+table+' alterada.');
  for(const s of next[table]){const a=orig.get(s.id);if(!a||!same(omit(a,[...fields]),omit(s,[...fields])))errors.push('Identidad o metadatos de '+table+' alterados: '+s.id);}
 }
 if(errors.length)return errors;
 const changed=next.sessions.filter(s=>s.semesterId===sem&&!same(s,old.get(s.id)));
 for(const s of changed){const a=old.get(s.id)!;
  if(a.locked)errors.push('Sesión fijada modificada: '+s.id);
  if(teacher(a)!==teacher(s)&&teacher(s)&&!sessionTeachingRange(next,s))errors.push('Asignación docente con periodo no identificable: '+s.id);
  if(same(position(a),position(s)))continue;
  const t=next.config.timeSlots.find(x=>x.id===s.slotId)!,u=before.config.timeSlots.find(x=>x.id===a.slotId)!;
  if(Math.round((t.endHour-t.startHour)*60)!==Math.round((u.endHour-u.startHour)*60))errors.push('Duración lectiva alterada: '+s.id);
  const sub=next.subjects.find(x=>x.id===s.subjectId)!,room=next.rooms.find(x=>x.id===s.roomId)!,group=next.courses.find(x=>x.id===s.courseId)!.semesters[sem];
  if(sub.requiredRoomType!==room.type&&sub.preferredRoomId!==room.id&&!(s.kind==='desdoblado'&&sub.desdobladoRoomId===room.id))errors.push('Tipo de aula incompatible: '+s.id);
  if(s.kind==='desdoblado'&&sub.desdobladoRoomId&&sub.desdobladoRoomId!==room.id)errors.push('Aula específica de desdoblamiento: '+s.id);
  if((group.parallelRoomIds?.length??0)>1&&(!group.parallelRoomIds!.includes(room.id)||s.parallelRoomId!==room.id))errors.push('Columna paralela incompatible: '+s.id);
  if((group.parallelRoomIds?.length??0)<=1&&a.parallelRoomId!==s.parallelRoomId)errors.push('Columna paralela alterada: '+s.id);
  if(!sessionTeachingRange(next,s))errors.push('Periodo lectivo no identificable: '+s.id);
  if(resolveAttendance(next.courses.find(x=>x.id===s.courseId),s.kind,sub).status==='unknown')errors.push('Matrícula no identificable: '+s.id);
  if(s.sharedOfferKey){
   try{const x=physicalClass(before,s.id).map(r=>r.id).sort(),y=physicalClass(next,s.id).map(r=>r.id).sort();if(!same(x,y)||x.some(id=>!same(position(now.get(id)!).slice(0,3),position(s).slice(0,3))))errors.push('Clase compartida dividida o fusionada: '+s.id);}
   catch(e){errors.push('Vinculación no evaluable: '+s.id+' · '+String(e));}
  }
 }
 if(errors.length)return [...new Set(errors)];
 // No semantic validation shortcuts for a different object or file.
 if(same(before,next))return [];
 const prior=new Set(academicFindings(before,sem).map(x=>x.key));
 for(const x of academicFindings(next,sem))if(!prior.has(x.key))errors.push('Nuevo hallazgo académico: '+x.message);
 return [...new Set(errors)];
 }catch(e){return ['Validación académica no completada: '+String(e)];}
}
