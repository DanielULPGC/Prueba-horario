import type {AppState,ExamCallId,ExamEntry,Room,Subject} from '../types/schedule';
import {EXAM_CALL_LABEL} from './examCalendar';
import {roomKey,matchRoom} from './roomMatch';
import {teamOf} from './teachingTeam';
import {placeOf,sharedOffers} from './examShared';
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

/** Un examen del PDF puede ocupar varias aulas: «1.1, 1.2». */
const roomKeys=(e:ExamEntry)=>(e.room??'').split(/[,;]/).map(roomKey).filter(Boolean);
export type ExamIssue={id:string;severity:'error'|'warning';kind:'course'|'sameDay'|'room'|'professor'|'window'|'weekend'|'duplicate'|'shared'|'stale';message:string;examIds:string[]};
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
 // Los grupos de un mismo examen (asignatura, fecha y hora) dan un solo aviso.
 const examOf=(e:ExamEntry)=>[e.degreeId,e.call,e.subjectName,e.date,e.startHour??''].join('|');
 const byExam=new Map<string,string[]>();
 for(const e of exams)(byExam.get(examOf(e))??byExam.set(examOf(e),[]).get(examOf(e))!).push(e.id);
 const same=(e:ExamEntry)=>byExam.get(examOf(e))!,first=(e:ExamEntry)=>same(e)[0]===e.id;
 const offers=sharedOffers(state);
 const degreeName=(id:string)=>state.degrees.find(d=>d.id===id)?.shortName??id;
 const seen=new Set<string>();
 const add=(i:Omit<ExamIssue,'id'>)=>{const id=`${i.kind}|${[...i.examIds].sort().join('+')}`;if(seen.has(id))return;seen.add(id);out.push({...i,id});};
 for(const e of exams){
  const w=state.config.examCalls?.[e.call];
  if(first(e)&&w&&(e.date<w.from||e.date>w.to))add({severity:'warning',kind:'window',message:`${e.subjectName}: ${when(e)} cae fuera de las fechas de la ${EXAM_CALL_LABEL[e.call].toLowerCase()} (${w.from.split('-').reverse().join('/')} a ${w.to.split('-').reverse().join('/')}).`,examIds:same(e)});
  if(first(e)&&isWeekend(e.date))add({severity:'warning',kind:'weekend',message:`${e.subjectName}: ${when(e)} es fin de semana.`,examIds:same(e)});
  if(e.subjectIds.some(id=>!state.subjects.some(s=>s.id===id)))add({severity:'warning',kind:'stale',message:`${e.subjectName}: la asignatura ya no existe en la aplicación.`,examIds:[e.id]});
 }
 // Una clase compartida entre titulaciones debería tener un solo examen. Si las dos fechas vienen de los PDF, la Facultad ya decidió separarlas y no se avisa.
 const fromPdf=(e:ExamEntry)=>e.source===undefined||e.source==='pdf';
 const byOffer=new Map<string,ExamEntry[]>();
 for(const e of exams)for(const k of offers.keys(e.subjectIds)){const id=`${e.call}|${k}`;(byOffer.get(id)??byOffer.set(id,[]).get(id)!).push(e);}
 for(const [,list] of byOffer){
  const a=list[0];
  for(const b of list){
   if(b.degreeId===a.degreeId||(fromPdf(a)&&fromPdf(b)))continue;
   const time=a.date!==b.date||(a.startHour!==undefined&&b.startHour!==undefined&&(a.startHour!==b.startHour||a.endHour!==b.endHour));
   const ra=roomKeys(a),rb=roomKeys(b),room=ra.length>0&&rb.length>0&&!ra.some(r=>rb.includes(r));
   if(time||room)add({severity:'warning',kind:'shared',message:`${a.subjectName}: ${degreeName(a.degreeId)} y ${degreeName(b.degreeId)} comparten la clase, pero el examen no coincide (${when(a)}${a.room?`, ${a.room}`:''}; ${when(b)}${b.room?`, ${b.room}`:''}).`,examIds:[a.id,b.id]});
  }
 }
 for(const [,day] of byDate){
  for(let i=0;i<day.length;i++)for(let j=i+1;j<day.length;j++){
   const a=day[i],b=day[j];
   const bothElective=elective.get(a.id)&&elective.get(b.id);
   if(a.call===b.call&&a.degreeId===b.degreeId&&a.subjectName===b.subjectName&&a.courseIds.some(c=>b.courseIds.includes(c))&&a.groups?.join()===b.groups?.join()&&a.startHour===b.startHour)add({severity:'warning',kind:'duplicate',message:`${a.subjectName}: está repetido el ${when(a)}.`,examIds:[a.id,b.id]});
   const shared=a.courseIds.filter(c=>b.courseIds.includes(c));
   if(shared.length&&!bothElective&&a.call===b.call){
    const names=shared.map(c=>courseName.get(c)??c).join(', ');
    if(overlaps(a,b))add({severity:'error',kind:'course',message:`${names}: «${a.subjectName}» y «${b.subjectName}» coinciden el ${when(a)}.`,examIds:[a.id,b.id]});
    else add({severity:'warning',kind:'sameDay',message:`${names}: «${a.subjectName}» y «${b.subjectName}» el mismo día (${a.date.slice(8,10)}/${a.date.slice(5,7)}).`,examIds:[a.id,b.id]});
   }
   if(!bothElective&&overlaps(a,b)&&roomKeys(a).some(k=>roomKeys(b).includes(k))&&a.subjectName!==b.subjectName&&!offers.sameExam(a,b))
    add({severity:'warning',kind:'room',message:`Aula ${a.room}: «${a.subjectName}» y «${b.subjectName}» coinciden el ${when(a)}.`,examIds:[a.id,b.id]});
   if(overlaps(a,b)){
    const pa=profsOf(a),pb=profsOf(b);
    const both=[...pa].filter(p=>pb.has(p));
    if(both.length&&a.subjectName!==b.subjectName&&!offers.sameExam(a,b))add({severity:'warning',kind:'professor',message:`${both.map(id=>state.professors.find(p=>p.id===id)?.name??id).slice(0,3).join(', ')}: dos exámenes a la vez el ${when(a)} («${a.subjectName}» y «${b.subjectName}»).`,examIds:[a.id,b.id]});
   }
  }
 }
 return out.sort((a,b)=>(a.severity===b.severity?0:a.severity==='error'?-1:1)||a.message.localeCompare(b.message,'es'));
}

/** Aulas ocupadas por un examen (con hora) en una fecha. */
const busyRooms=(exams:ExamEntry[],date:string,start:number,end:number)=>new Set(exams.filter(e=>e.date===date&&e.startHour!==undefined&&e.endHour!==undefined&&e.startHour<end&&start<e.endHour).flatMap(roomKeys));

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

/** Grupos que se examinan juntos: uno por curso, salvo las ofertas compartidas (la misma clase para varios grupos). */
export type ExamCluster={subjects:Subject[];courseIds:string[]};
export function examClusters(subjects:Subject[]):ExamCluster[]{
 const out:(ExamCluster&{keys:Set<string>})[]=[];
 for(const s of subjects){
  const c=out.find(x=>x.courseIds.includes(s.courseId)||(!!s.sharedOfferKey&&x.keys.has(s.sharedOfferKey)));
  if(!c){out.push({subjects:[s],courseIds:[s.courseId],keys:new Set(s.sharedOfferKey?[s.sharedOfferKey]:[])});continue;}
  c.subjects.push(s);if(!c.courseIds.includes(s.courseId))c.courseIds.push(s.courseId);if(s.sharedOfferKey)c.keys.add(s.sharedOfferKey);
 }
 return out.map(({subjects:list,courseIds})=>({subjects:list,courseIds}));
}
/** Aulas ordinarias en las que da clase cada grupo: primero las de esa asignatura y después las del resto de su horario, de más a menos uso. */
function usualRooms(state:AppState){
 const ordinary=new Map(state.rooms.filter(r=>r.type==='ordinaria').map(r=>[r.id,r]));
 const courseOf=new Map(state.subjects.map(s=>[s.id,s.courseId]));
 const count=new Map<string,Map<string,number>>();
 const add=(k:string,room:string)=>{const m=count.get(k)??count.set(k,new Map()).get(k)!;m.set(room,(m.get(room)??0)+1);};
 for(const x of state.sessions)if(ordinary.has(x.roomId)){add(`s|${x.subjectId}`,x.roomId);const c=courseOf.get(x.subjectId);if(c)add(`c|${c}`,x.roomId);}
 const ranked=(k:string)=>[...count.get(k)??[]].sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0])).map(([id])=>ordinary.get(id)!);
 return (c:ExamCluster):Room[]=>[...new Set([...c.subjects.flatMap(s=>ranked(`s|${s.id}`)),...c.courseIds.flatMap(id=>ranked(`c|${id}`))])];
}
/** Un aula distinta para cada grupo: la habitual si está libre; si no, la primera libre. Null en los grupos que se quedan sin aula. */
function assignRooms(rooms:Room[],busy:Set<string>,wanted:Room[][]):(Room|null)[]{
 const taken=new Set(busy);
 const free=(r:Room)=>!taken.has(roomKey(r.name))&&!taken.has(roomKey(r.shortName));
 const take=(r:Room|undefined)=>{if(!r)return null;taken.add(roomKey(r.name));return r;};
 const out=wanted.map(list=>take(list.find(free)));
 return out.map(r=>r??take(rooms.find(free)));
}
const groupCodes=(state:AppState,courseIds:string[])=>courseIds.map(id=>state.courses.find(c=>c.id===id)?.groupCode).filter((g):g is string=>!!g);
const uniqueId=(base:string,used:Set<string>)=>{let id=base;for(let n=2;used.has(id);n++)id=`${base}-${n}`;used.add(id);return id;};

/** Divide un examen de varios grupos en uno por grupo, con la misma fecha y hora y un aula libre para cada uno. */
export function splitByGroup(state:AppState,entry:ExamEntry,others:ExamEntry[]):ExamEntry[]{
 const clusters=examClusters(examSubjects(state,entry));
 if(clusters.length<2)return [entry];
 const busy=entry.startHour!==undefined&&entry.endHour!==undefined?busyRooms(others,entry.date,entry.startHour,entry.endHour):new Set<string>();
 const usual=usualRooms(state);
 const rooms=assignRooms(state.rooms.filter(r=>r.type==='ordinaria'),busy,clusters.map(usual));
 const used=new Set(others.map(e=>e.id));
 const {room:_room,roomId:_roomId,groups:_groups,...rest}=entry;
 return clusters.map((c,i)=>{
  const codes=groupCodes(state,c.courseIds),room=rooms[i];
  return {...rest,id:uniqueId(entry.id,used),subjectIds:c.subjects.map(s=>s.id),courseIds:c.courseIds,...(codes.length?{groups:codes}:{}),...(room?{room:room.name,roomId:room.id}:{})};
 });
}

export type ProposalOptions={degreeId:string;call:ExamCallId;subjectIds?:string[];starts:number[];duration:number;minGapDays:number;from?:string;to?:string;/** Un aula para toda la asignatura, en lugar de una por grupo. */oneRoom?:boolean;/** Examen propio para cada titulación aunque compartan la clase. */separateDegrees?:boolean};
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
 const usual=usualRooms(state),usedIds=new Set((state.config.exams??[]).map(e=>e.id));
 const keyOf=new Map(state.subjects.filter(s=>s.degreeId===o.degreeId).map(s=>[s.id,unitKey(state,s)]));
 const used=new Map<string,string[]>(); // curso → fechas con examen obligatorio
 // Un examen de Primaria o Infantil ocupa también el día del Doble Grado que comparte esa clase, y al revés.
 const offers=sharedOffers(state);
 const affected=(e:ExamEntry)=>[...new Set([...e.courseIds,...offers.affected(examSubjects(state,e))])];
 // Docentes, cursos y tipo de cada examen colocado, contando los de otras titulaciones que comparten la clase.
 const facts=new Map<string,{profs:Set<string>;courses:Set<string>;elective:boolean}>();
 const factsOf=(e:ExamEntry)=>{
  let f=facts.get(e.id);
  if(!f){f={profs:new Set([...profsOf(e),...offers.partners(e.subjectIds,e.degreeId).flatMap(s=>teamOf(s))]),courses:new Set(affected(e)),elective:electiveExam(state,e)};facts.set(e.id,f);}
  return f;
 };
 /** ¿Hay a esa hora otro examen del mismo docente o del mismo curso? Las optativas pueden coincidir entre sí. */
 const clashes=(subs:Subject[],courses:string[],elective:boolean,date:string,start:number,end:number,ignore?:string)=>{
  const mine=[...subs,...offers.partners(subs.map(s=>s.id),o.degreeId)].flatMap(s=>teamOf(s));
  return placed.some(e=>{
   if(e.date!==date||e.startHour===undefined||e.endHour===undefined||e.startHour>=end||start>=e.endHour||(ignore&&normalizeName(e.subjectName)===ignore))return false;
   const f=factsOf(e);
   return mine.some(p=>f.profs.has(p))||(!(elective&&f.elective)&&courses.some(c=>f.courses.has(c)));
  });
 };
 let followed=0;
 for(const e of existing)if(!electiveExam(state,e))for(const c of affected(e))(used.get(c)??used.set(c,[]).get(c)!).push(e.date);
 const out:ExamEntry[]=[],unplaced:Proposal['unplaced']=[];
 const gapOk=(courses:string[],date:string,gap:number)=>courses.every(c=>(used.get(c)??[]).every(d=>Math.abs(dayMs(d)-dayMs(date))/DAY>gap));
 for(const u of list){
  let slot:{date:string;start:number;end:number;rooms:Room[];relaxed:number}|null=null;
  const subjectName=u.subs[0].name.replace(/^\d[ºo°]?[A-Za-z]?\s+/,'');
  const put=(c:ExamCluster,place:Partial<ExamEntry>&{date:string})=>{
   const codes=groupCodes(state,c.courseIds);
   const entry:ExamEntry={id:uniqueId(`ex-auto-${hash(`${o.degreeId}|${o.call}|${u.key}|${c.courseIds.join('+')}`)}`,usedIds),degreeId:o.degreeId,call:o.call,...place,subjectName,
    subjectIds:c.subjects.map(s=>s.id),courseIds:c.courseIds,...(codes.length?{groups:codes}:{}),source:'auto'};
   out.push(entry);placed.push(entry);
   if(!u.elective)for(const id of affected(entry))(used.get(id)??used.set(id,[]).get(id)!).push(entry.date);
   return entry;
  };
  // Si otra titulación ya tiene el examen de esa misma clase, es el mismo: se copian fecha, hora y aula.
  const rest:Subject[]=[];let copied:ExamEntry|undefined;
  for(const c of examClusters(u.subs)){
   const ids=new Set(offers.partners(c.subjects.map(s=>s.id),o.degreeId).map(s=>s.id));
   const twin=ids.size&&!o.separateDegrees?existing.find(e=>e.subjectIds.some(id=>ids.has(id))):undefined;
   if(twin){copied=put(c,placeOf(twin));followed++;}else rest.push(...c.subjects);
  }
  if(!rest.length)continue;
  const clusters:ExamCluster[]=o.oneRoom?[{subjects:rest,courseIds:[...new Set(rest.map(s=>s.courseId))]}]:examClusters(rest);
  const courses=offers.affected(rest);
  const wanted=clusters.map(usual);
  const roomsAt=(date:string,start:number,end:number)=>{const r=assignRooms(rooms,busyRooms(placed,date,start,end),wanted);return r.every(x=>x!==null)?r as Room[]:null;};
  // Si otro grupo de la asignatura ya tiene examen en esta convocatoria, los que faltan van el mismo día y a la misma hora.
  const sibling=copied?.startHour!==undefined?copied:existing.find(e=>e.degreeId===o.degreeId&&e.startHour!==undefined&&e.endHour!==undefined&&e.subjectIds.some(id=>keyOf.get(id)===u.key));
  if(sibling&&!clashes(rest,courses,u.elective,sibling.date,sibling.startHour!,sibling.endHour!,normalizeName(sibling.subjectName))){const r=roomsAt(sibling.date,sibling.startHour!,sibling.endHour!);if(r)slot={date:sibling.date,start:sibling.startHour!,end:sibling.endHour!,rooms:r,relaxed:0};}
  // Las optativas y menciones solo evitan coincidir con un obligatorio de su curso; las obligatorias dejan huecos que se relajan si no caben (−1: el mismo día, a otra hora).
  const gaps=u.elective?[0]:Array.from({length:o.minGapDays+2},(_,i)=>o.minGapDays-i);
  if(!slot)for(const gap of gaps){
   let best:{date:string;start:number;rooms:Room[];load:number}|null=null;
   for(const date of days){
    if(!gapOk(courses,date,gap))continue;
    const today=placed.filter(e=>e.date===date);
    // Dos exámenes del mismo curso en un día, solo si no queda otro (las optativas pueden coincidir entre sí).
    const crowded=today.some(e=>{const f=factsOf(e);return !(u.elective&&f.elective)&&courses.some(c=>f.courses.has(c));});
    const load=new Set(today.map(e=>`${e.degreeId}|${e.subjectName}`)).size+(crowded?1000:0);
    for(const start of o.starts){
     const end=start+o.duration;
     if(clashes(rest,courses,u.elective,date,start,end))continue;
     const free=roomsAt(date,start,end);
     if(!free)continue;
     // Se elige el día menos cargado que cumple el hueco (a igualdad, el primero), para repartir los exámenes por toda la convocatoria.
     if(!best||load<best.load)best={date,start,rooms:free,load};
     break;
    }
   }
   if(best)slot={date:best.date,start:best.start,end:best.start+o.duration,rooms:best.rooms,relaxed:u.elective?0:o.minGapDays-gap};
   if(slot)break;
  }
  if(!slot){unplaced.push({name:u.subs[0].name,reason:clusters.length>1?`No hay un día con ${clusters.length} aulas libres a la vez en la convocatoria.`:'No hay un día con aula libre en la convocatoria.'});continue;}
  clusters.forEach((c,i)=>{const room=slot!.rooms[i];put(c,{date:slot!.date,startHour:slot!.start,endHour:slot!.end,room:room.name,roomId:room.id});});
  if(slot.relaxed>o.minGapDays)notes.push(`«${subjectName}»: no cabía en un día distinto; algún curso tiene otro examen ese mismo día, a otra hora.`);
  else if(slot.relaxed>0)notes.push(`«${subjectName}»: no cabía con ${o.minGapDays} día${o.minGapDays===1?'':'s'} libre${o.minGapDays===1?'':'s'} entre exámenes del curso; queda con menos.`);
 }
 if(followed)notes.push(followed===1?'1 examen es el mismo que ya tiene otra titulación con la que comparte la clase: se ha puesto en su fecha, hora y aula.':`${followed} exámenes son los mismos que ya tiene otra titulación con la que comparten la clase: se han puesto en su fecha, hora y aula.`);
 if(unplaced.length)notes.push(`${unplaced.length} asignatura${unplaced.length===1?'':'s'} sin colocar.`);
 notes.push('Se usa el aula en la que cada grupo da clase, si está libre. La aplicación no conoce el aforo ni las matrículas: compruebe las aulas.');
 return {entries:out,unplaced,notes};
}
