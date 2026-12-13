import {sessionTeachingRange} from './academicCalendar';
import type {AppState, Professor, SemesterId, ScheduledSession} from '../types/schedule';
import {validateState} from './stateValidation';
import {validateScheduleIndependently} from './independentValidator';
import {detectConflicts} from './conflictDetector';
function valid(s:AppState){const v=validateState(s);if(!v.valid)throw Error(v.error);}
const range=sessionTeachingRange;
export function teacherProfile(state:AppState,semester:SemesterId,id:string){
 valid(state);const teacher=state.professors.find(p=>p.id===id);if(!teacher)throw Error('Docente inexistente.');
 const rows=state.sessions.filter(s=>s.semesterId===semester&&s.professorId===id),uncertain=rows.filter(s=>!range(state,s)).map(s=>s.id);
 const weeks=Array.from({length:15},(_,i)=>{const week=i+1,blocks=new Map<string,{day:ScheduledSession['day'];start:number;end:number;roomId:string;building:string;ids:string[];availability:string}>();
  for(const s of rows){const r=range(state,s);if(!r||week<r[0]||week>r[1])continue;const t=state.config.timeSlots.find(t=>t.id===s.slotId)!,room=state.rooms.find(r=>r.id===s.roomId)!;const start=Math.round(t.startHour*60),end=Math.round(t.endHour*60);
   const shared=s.sharedOfferKey&&state.subjects.find(x=>x.id===s.subjectId)?.sharedOfferKey===s.sharedOfferKey;
   const k=JSON.stringify([s.day,start,end,s.roomId,shared&&s.kind!=='normal'?'compartida':s.kind,shared?['shared',s.sharedOfferKey]:['session',s.id]]);
   const prohibited=state.config.timeSlots.some(x=>teacher.availability[`${s.day}__${x.id}`]==='no_disponible'&&start<x.endHour*60&&x.startHour*60<end);
   const availability=prohibited?'no_disponible':teacher.availability[`${s.day}__${s.slotId}`]??'no_declarada';
   const b=blocks.get(k);if(b){b.ids.push(s.id);if(availability==='no_disponible'||b.availability!=='no_disponible'&&availability!==b.availability)b.availability=availability==='no_disponible'?'no_disponible':'no_declarada';}else blocks.set(k,{day:s.day,start,end,roomId:s.roomId,building:room.building,ids:[s.id],availability});
  }
  const lessons=[...blocks.values()].sort((a,b)=>a.day.localeCompare(b.day)||a.start-b.start||a.end-b.end);let gaps=0,travel=0,overlap=false,peakSpan=0;
  for(const day of new Set(lessons.map(l=>l.day))){const d=lessons.filter(x=>x.day===day);if(!d.length)continue;peakSpan=Math.max(peakSpan,Math.max(...d.map(x=>x.end))-d[0].start);let end=d[0].end;for(let i=1;i<d.length;i++){if(d[i].start<end)overlap=true;else gaps+=d[i].start-end;end=Math.max(end,d[i].end);if(d[i].building!==d[i-1].building)travel++;}}
  const minutes=lessons.reduce((n,x)=>n+x.end-x.start,0),unavailable=lessons.filter(x=>x.availability==='no_disponible').length,undeclared=lessons.filter(x=>x.availability==='no_declarada').length;
  return {week,lessons,minutes,overlap,gaps:overlap||uncertain.length?null:gaps,travel:overlap||uncertain.length?null:travel,peakSpan:overlap||uncertain.length?null:peakSpan,unavailable,undeclared,overload:teacher.maxWeeklyHours>0?minutes>teacher.maxWeeklyHours*60:null};
 });return {teacher,weeks,uncertain,records:rows.length,totalMinutes:weeks.reduce((n,x)=>n+x.minutes,0),maxMinutes:Math.max(...weeks.map(x=>x.minutes)),overloadedWeeks:weeks.filter(x=>x.overload).length};
}
export function teacherCoverage(state:AppState,semester:SemesterId){valid(state);const sessions=state.sessions.filter(s=>s.semesterId===semester),offers=state.subjects.filter(s=>s.semesterId===semester);return {teachers:state.professors.length,records:sessions.length,unassigned:sessions.filter(s=>!s.professorId).length,offers:offers.length,unassignedOffers:offers.filter(s=>!s.professorId).length};}
export function prepareTeacherRegistration(state:AppState,teacher:Professor){valid(state);if(state.professors.some(p=>p.id===teacher.id))throw Error('Identificador docente repetido.');const next={...state,professors:[...state.professors,teacher]};valid(next);return next;}
export type TeacherAssignment={base:AppState;candidate:AppState;offerIds:string[];sessionIds:string[];reasons:string[];warnings:string[];teacherId:string};
export function prepareTeacherAssignment(state:AppState,offerId:string,teacherId:string):TeacherAssignment{
 const p:TeacherAssignment={base:state,candidate:state,offerIds:[],sessionIds:[],reasons:[],warnings:[],teacherId};
 try{valid(state);const sub=state.subjects.find(s=>s.id===offerId);if(!sub||!state.professors.some(t=>t.id===teacherId))throw Error('Oferta o docente inexistente.');
  const offers=state.subjects.filter(s=>s.id===sub.id||Boolean(sub.sharedOfferKey&&s.sharedOfferKey===sub.sharedOfferKey&&s.semesterId===sub.semesterId)),ids=new Set(offers.map(s=>s.id));const rows=state.sessions.filter(s=>ids.has(s.subjectId));p.offerIds=[...ids];p.sessionIds=rows.map(s=>s.id);
  if(rows.some(s=>s.locked&&s.professorId!==teacherId))throw Error('Existe una sesión fijada: no se modifica su docente.');
  if(rows.some(s=>!range(state,s)||Boolean(s.sharedOfferKey)&&s.sharedOfferKey!==state.subjects.find(x=>x.id===s.subjectId)?.sharedOfferKey))throw Error('Periodo o vinculación de sesión no identificable.');
  if(offers.every(s=>s.professorId===teacherId)&&rows.every(s=>s.professorId===teacherId))throw Error('La asignación ya existe.');
  const candidate={...state,subjects:state.subjects.map(s=>ids.has(s.id)?{...s,professorId:teacherId}:s),sessions:state.sessions.map(s=>ids.has(s.subjectId)&&s.professorId!==teacherId?{...s,professorId:teacherId}:s)};valid(candidate);
  const profile=teacherProfile(candidate,sub.semesterId,teacherId);if(profile.uncertain.length)throw Error('El docente tiene registros con periodo incierto.');
  for(const w of profile.weeks){if(w.overlap)p.reasons.push(`Semana ${w.week}: solapamiento docente.`);if(w.unavailable)p.reasons.push(`Semana ${w.week}: disponibilidad incompatible.`);if(w.overload)p.reasons.push(`Semana ${w.week}: carga máxima superada.`);}
  const checks=(s:AppState)=>[...validateScheduleIndependently(s,sub.semesterId).violations.map(x=>({code:x.code,ids:x.sessionIds,detail:x.detail})),...detectConflicts(s,sub.semesterId).filter(x=>x.severity==='error'||x.type==='professor_overload'||x.type==='professor_extreme_day').map(x=>({code:x.type,ids:x.sessionIds,detail:x.detail}))];
  const key=(x:{code:string;ids:string[];detail:string})=>JSON.stringify([x.code,[...x.ids].sort(),x.detail]);const old=new Set(checks(state).map(key));for(const x of checks(candidate))if(!old.has(key(x)))p.reasons.push(`${x.code}: ${x.detail}`);
  if(profile.weeks.some(w=>w.undeclared))p.warnings.push('Hay franjas con disponibilidad no declarada; debe confirmarse.');if(profile.teacher.maxWeeklyHours<=0)p.warnings.push('Sin límite semanal positivo configurado.');if(!rows.length)p.warnings.push('Oferta sin sesiones: compatibilidad futura no evaluable.');p.warnings.push('La asignación no acredita competencia, encargo docente ni aprobación institucional.');
  if(!p.reasons.length)p.candidate=candidate;
 }catch(e){p.reasons.push(e instanceof Error?e.message:String(e));}return p;
}
export function teacherAssignmentCanApply(p:TeacherAssignment,current:AppState){return p.base===current&&p.candidate!==current&&p.reasons.length===0;}
