import type {AppState,ExamCallId,ExamEntry,Room,Subject} from '../types/schedule';
import {EXAM_CALL_LABEL} from './examCalendar';
import {roomKey,matchRoom} from './roomMatch';
import {teamOf} from './teachingTeam';
import {examSubjects,hourLabel,normalizeName} from './examPlan';

/** Mantenimiento del calendario de exámenes dentro de la aplicación: incidencias y propuesta automática de fechas. */

export {roomKey,matchRoom};

const DAY=86400000;
const dayMs=(iso:string)=>Date.parse(iso+'T00:00:00Z');
const toIso=(ms:number)=>new Date(ms).toISOString().slice(0,10);
export const isWeekend=(iso:string)=>{const d=new Date(dayMs(iso)).getUTCDay();return d===0||d===6;};
/** Días laborables de una ventana, sin los días sin clase indicados. */
export function weekdaysIn(from:string,to:string,blocked:Set<string>=new Set()):string[]{
 const out:string[]=[];
 for(let t=dayMs(from);t<=dayMs(to);t+=DAY){const iso=toIso(t);if(!isWeekend(iso)&&!blocked.has(iso))out.push(iso);}
 return out;
}
export function blockedDays(state:AppState):Set<string>{
 const out=new Set<string>();
 for(const p of state.config.nonTeachingPeriods??[])for(let t=dayMs(p.startDate);t<=dayMs(p.endDate||p.startDate)&&out.size<3000;t+=DAY)out.add(toIso(t));
 return out;
}
const electiveExam=(state:AppState,e:ExamEntry)=>{const s=examSubjects(state,e);return s.length>0&&s.every(x=>x.isElective||x.isMention);};
const overlaps=(a:ExamEntry,b:ExamEntry)=>a.startHour!==undefined&&a.endHour!==undefined&&b.startHour!==undefined&&b.endHour!==undefined&&a.startHour<b.endHour&&b.startHour<a.endHour;

/** Docentes de cada asignatura (titular, equipo y sesiones), calculados una sola vez por llamada. */
export function professorIndex(state:AppState){
 const bySubject=new Map<string,Set<string>>();
 const add=(sid:string,pid?:string)=>{if(!pid)return;(bySubject.get(sid)??bySubject.set(sid,new Set()).get(sid)!).add(pid);};
 for(const s of state.subjects)for(const id of teamOf(s))add(s.id,id);
 for(const x of state.sessions)add(x.subjectId,x.professorId);
 const cache=new Map<string,Set<string>>();
 return (e:ExamEntry)=>{
  let r=cache.get(e.id);
  if(!r){r=new Set();for(const id of e.subjectIds)for(const p of bySubject.get(id)??[])r.add(p);cache.set(e.id,r);}
  return r;
 };
}

export type ExamIssue={id:string;severity:'error'|'warning';kind:'course'|'sameDay'|'room'|'professor'|'window'|'weekend'|'duplicate'|'stale';message:string;examIds:string[]};
const when=(e:ExamEntry)=>`${e.date.slice(8,10)}/${e.date.slice(5,7)}/${e.date.slice(0,4)} (${hourLabel(e)})`;

/** Incidencias del calendario de exámenes. Las optativas y menciones comparten fecha y aula entre sí a propósito, y no se comparan entre ellas. */
export function examIssues(state:AppState):ExamIssue[]{
 const exams=state.config.exams??[];
 const out:ExamIssue[]=[];
 const courseName=new Map(state.courses.map(c=>[c.id,c.fullTitle]));
 const elective=new Map(exams.map(e=>[e.id,electiveExam(state,e)]));
 const byDate=new Map<string,ExamEntry[]>();
 for(const e of exams){(byDate.get(e.date)??byDate.set(e.date,[]).get(e.date)!).push(e);}
 const profsOf=professorIndex(state);
 const seen=new Set<string>();
 const add=(i:Omit<ExamIssue,'id'>)=>{const id=`${i.kind}|${[...i.examIds].sort().join('+')}`;if(seen.has(id))return;seen.add(id);out.push({...i,id});};
 for(const e of exams){
  const w=state.config.examCalls?.[e.call];
  if(w&&(e.date<w.from||e.date>w.to))add({severity:'warning',kind:'window',message:`${e.subjectName}: ${when(e)} cae fuera de las fechas de la ${EXAM_CALL_LABEL[e.call].toLowerCase()} (${w.from.split('-').reverse().join('/')} a ${w.to.split('-').reverse().join('/')}).`,examIds:[e.id]});
  if(isWeekend(e.date))add({severity:'warning',kind:'weekend',message:`${e.subjectName}: ${when(e)} es fin de semana.`,examIds:[e.id]});
  if(e.subjectIds.some(id=>!state.subjects.some(s=>s.id===id)))add({severity:'warning',kind:'stale',message:`${e.subjectName}: la asignatura ya no existe en la aplicación.`,examIds:[e.id]});
 }
 for(const [,day] of byDate){
  for(let i=0;i<day.length;i++)for(let j=i+1;j<day.length;j++){
   const a=day[i],b=day[j];
   const bothElective=elective.get(a.id)&&elective.get(b.id);
   if(a.call===b.call&&a.degreeId===b.degreeId&&a.subjectName===b.subjectName&&a.groups?.join()===b.groups?.join()&&a.startHour===b.startHour)add({severity:'warning',kind:'duplicate',message:`${a.subjectName}: está repetido el ${when(a)}.`,examIds:[a.id,b.id]});
   const shared=a.courseIds.filter(c=>b.courseIds.includes(c));
   if(shared.length&&!bothElective&&a.call===b.call){
    const names=shared.map(c=>courseName.get(c)??c).join(', ');
    if(overlaps(a,b))add({severity:'error',kind:'course',message:`${names}: «${a.subjectName}» y «${b.subjectName}» coinciden el ${when(a)}.`,examIds:[a.id,b.id]});
    else add({severity:'warning',kind:'sameDay',message:`${names}: «${a.subjectName}» y «${b.subjectName}» el mismo día (${a.date.slice(8,10)}/${a.date.slice(5,7)}).`,examIds:[a.id,b.id]});
   }
   if(!bothElective&&overlaps(a,b)&&roomKey(a.room)&&roomKey(a.room)===roomKey(b.room)&&a.subjectName!==b.subjectName)
    add({severity:'warning',kind:'room',message:`Aula ${a.room}: «${a.subjectName}» y «${b.subjectName}» coinciden el ${when(a)}.`,examIds:[a.id,b.id]});
   if(overlaps(a,b)){
    const pa=profsOf(a),pb=profsOf(b);
    const both=[...pa].filter(p=>pb.has(p));
    if(both.length&&!(a.subjectName===b.subjectName))add({severity:'warning',kind:'professor',message:`${both.map(id=>state.professors.find(p=>p.id===id)?.name??id).slice(0,3).join(', ')}: dos exámenes a la vez el ${when(a)} («${a.subjectName}» y «${b.subjectName}»).`,examIds:[a.id,b.id]});
   }
  }
 }
 return out.sort((a,b)=>(a.severity===b.severity?0:a.severity==='error'?-1:1)||a.message.localeCompare(b.message,'es'));
}

/** Aulas ocupadas por un examen (con hora) en una fecha. */
const busyRooms=(exams:ExamEntry[],date:string,start:number,end:number)=>new Set(exams.filter(e=>e.date===date&&e.startHour!==undefined&&e.endHour!==undefined&&e.startHour<end&&start<e.endHour).map(e=>roomKey(e.room)).filter(Boolean));

/** Una unidad = una asignatura con todos sus grupos (mismo nombre, curso y semestre): comparten fecha de examen. */
const unitKey=(state:AppState,s:Subject)=>`${state.courses.find(c=>c.id===s.courseId)?.yearNumber??0}|${s.semesterId}|${normalizeName(s.name)}`;
export type SubjectUnit={key:string;label:string;year:number;subjectIds:string[];courseIds:string[]};
export function subjectUnits(state:AppState,degreeId:string):SubjectUnit[]{
 const m=new Map<string,SubjectUnit>();
 for(const s of state.subjects){
  if(s.degreeId!==degreeId)continue;
  const k=unitKey(state,s);
  const year=state.courses.find(c=>c.id===s.courseId)?.yearNumber??0;
  const u=m.get(k)??{key:k,label:`${year}º · ${s.name.replace(/^\d[ºo°]?[A-Za-z]?\s+/,'')}`,year,subjectIds:[],courseIds:[]};
  u.subjectIds.push(s.id);if(!u.courseIds.includes(s.courseId))u.courseIds.push(s.courseId);
  m.set(k,u);
 }
 return [...m.values()].sort((a,b)=>a.year-b.year||a.label.localeCompare(b.label,'es'));
}

export type ProposalOptions={degreeId:string;call:ExamCallId;subjectIds?:string[];starts:number[];duration:number;minGapDays:number;from?:string;to?:string};
export type Proposal={entries:ExamEntry[];unplaced:{name:string;reason:string}[];notes:string[]};
const hash=(s:string)=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return h.toString(36);};

/** Asignaturas candidatas a una convocatoria: las del semestre que corresponde (todas en la especial y la extraordinaria). */
export function candidateSubjects(state:AppState,degreeId:string,call:ExamCallId):Subject[]{
 const sem=call==='ord1'?'S1':call==='ord2'?'S2':null;
 return state.subjects.filter(s=>s.degreeId===degreeId&&(!sem||s.semesterId===sem));
}

/** Propuesta de fechas, horas y aulas. Es un borrador determinista: reparte los exámenes de cada curso con huecos entre ellos y no repite aula a la misma hora. */
export function proposeExams(state:AppState,o:ProposalOptions):Proposal{
 const notes:string[]=[];
 const window=state.config.examCalls?.[o.call];
 const from=o.from??window?.from,to=o.to??window?.to;
 if(!from||!to||from>to)return {entries:[],unplaced:[],notes:['No hay fechas de la convocatoria: indíquelas o importe un PDF que las contenga.']};
 const days=weekdaysIn(from,to,blockedDays(state));
 if(!days.length)return {entries:[],unplaced:[],notes:['La convocatoria no tiene días hábiles.']};
 const existing=(state.config.exams??[]).filter(e=>e.call===o.call);
 const chosen=new Set(o.subjectIds??candidateSubjects(state,o.degreeId,o.call).map(s=>s.id));
 const hasExam=new Set(existing.flatMap(e=>e.subjectIds));
 const courseYear=new Map(state.courses.map(c=>[c.id,c.yearNumber]));
 const units=new Map<string,Subject[]>();
 for(const s of state.subjects){
  if(s.degreeId!==o.degreeId||!chosen.has(s.id)||hasExam.has(s.id))continue;
  const key=unitKey(state,s);
  (units.get(key)??units.set(key,[]).get(key)!).push(s);
 }
 if(!units.size)return {entries:[],unplaced:[],notes:['No hay asignaturas sin examen en esta convocatoria.']};
 const list=[...units.entries()].map(([key,subs])=>({key,subs,courseIds:[...new Set(subs.map(s=>s.courseId))],elective:subs.every(s=>s.isElective||s.isMention),year:courseYear.get(subs[0].courseId)??0}))
  // Primero lo obligatorio (más cursos implicados y curso más bajo), después las optativas.
  .sort((a,b)=>Number(a.elective)-Number(b.elective)||a.year-b.year||b.courseIds.length-a.courseIds.length||a.key.localeCompare(b.key,'es'));
 const rooms=state.rooms.filter(r=>r.type==='ordinaria');
 const placed:ExamEntry[]=[...existing];
 const profsOf=professorIndex(state);
 const profBusy=(subs:Subject[],date:string,start:number,end:number)=>{
  const mine=new Set(subs.flatMap(s=>teamOf(s)));
  if(!mine.size)return false;
  return placed.some(e=>e.date===date&&e.startHour!==undefined&&e.endHour!==undefined&&e.startHour<end&&start<e.endHour&&[...profsOf(e)].some(p=>mine.has(p)));
 };
 const used=new Map<string,string[]>(); // curso → fechas con examen obligatorio
 for(const e of existing)if(!electiveExam(state,e))for(const c of e.courseIds)(used.get(c)??used.set(c,[]).get(c)!).push(e.date);
 const out:ExamEntry[]=[],unplaced:Proposal['unplaced']=[];
 const gapOk=(courses:string[],date:string,gap:number)=>courses.every(c=>(used.get(c)??[]).every(d=>Math.abs(dayMs(d)-dayMs(date))/DAY>gap));
 for(const u of list){
  let slot:{date:string;start:number;room?:Room;relaxed:number}|null=null;
  // Las optativas y menciones solo evitan coincidir con un obligatorio de su curso; las obligatorias dejan huecos que se relajan si no caben.
  const gaps=u.elective?[0]:Array.from({length:o.minGapDays+1},(_,i)=>o.minGapDays-i);
  for(const gap of gaps){
   let best:{date:string;start:number;room:Room;load:number}|null=null;
   for(const date of days){
    if(!gapOk(u.courseIds,date,gap))continue;
    const load=placed.filter(e=>e.date===date).length;
    for(const start of o.starts){
     const end=start+o.duration;
     if(profBusy(u.subs,date,start,end))continue;
     const busy=busyRooms(placed,date,start,end);
     const room=rooms.find(r=>!busy.has(roomKey(r.name))&&!busy.has(roomKey(r.shortName)));
     if(!room)continue;
     // Se elige el día menos cargado que cumple el hueco (a igualdad, el primero), para repartir los exámenes por toda la convocatoria.
     if(!best||load<best.load)best={date,start,room,load};
     break;
    }
   }
   if(best)slot={date:best.date,start:best.start,room:best.room,relaxed:u.elective?0:o.minGapDays-gap};
   if(slot)break;
  }
  if(!slot){unplaced.push({name:u.subs[0].name,reason:'No hay un día con aula libre en la convocatoria.'});continue;}
  const s0=u.subs[0];
  const entry:ExamEntry={id:`ex-auto-${hash(`${o.degreeId}|${o.call}|${u.key}`)}`,degreeId:o.degreeId,call:o.call,date:slot.date,subjectName:s0.name.replace(/^\d[ºo°]?[A-Za-z]?\s+/,''),
   subjectIds:u.subs.map(s=>s.id),courseIds:u.courseIds,startHour:slot.start,endHour:slot.start+o.duration,room:slot.room!.name,roomId:slot.room!.id,source:'auto'};
  out.push(entry);placed.push(entry);
  if(!u.elective)for(const c of u.courseIds)(used.get(c)??used.set(c,[]).get(c)!).push(slot.date);
  if(slot.relaxed>0)notes.push(`«${entry.subjectName}»: no cabía con ${o.minGapDays} día${o.minGapDays===1?'':'s'} libre${o.minGapDays===1?'':'s'} entre exámenes del curso; queda con menos.`);
 }
 if(unplaced.length)notes.push(`${unplaced.length} asignatura${unplaced.length===1?'':'s'} sin colocar.`);
 notes.push('La aplicación no conoce el aforo ni las matrículas: compruebe que cada aula cabe a su grupo.');
 return {entries:out,unplaced,notes};
}
