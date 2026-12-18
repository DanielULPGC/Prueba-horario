import type {AppState,ScheduledSession,SubjectDateChange} from '../types/schedule';
import {fromIso,MONTHS} from './teachingDates';
import {semesterContext,subjectClassDays} from './occurrences';

const DAY_NAMES=['domingo','lunes','martes','miércoles','jueves','viernes','sábado'];
export const NOTE_MAX=120;

export const hourText=(h:number)=>`${Math.floor(h)}:${String(Math.round((h%1)*60)).padStart(2,'0')}`;
export function dateText(iso:string):string{
 const d=fromIso(iso);
 return d?`${DAY_NAMES[d.getUTCDay()]} ${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]} de ${d.getUTCFullYear()}`:iso;
}
/** «9:00» o «9:00–11:00» → horas decimales. */
export function parseHour(text:string):number|null{
 const m=/^(\d{1,2}):(\d{2})$/.exec(text.trim());
 if(!m)return null;
 const h=Number(m[1])+Number(m[2])/60;
 return Number(m[1])<=24&&Number(m[2])<60&&h<=24?h:null;
}

/** ¿El cambio afecta a esta sesión? También a las ofertas enlazadas que comparten una misma clase física. */
export function changeAppliesTo(state:AppState,change:SubjectDateChange,session:ScheduledSession):boolean{
 if(change.slotId&&change.slotId!==session.slotId)return false;
 if(session.subjectId===change.subjectId)return true;
 const own=state.subjects.find(s=>s.id===change.subjectId),other=state.subjects.find(s=>s.id===session.subjectId);
 return !!own?.sharedOfferKey&&!!other&&other.sharedOfferKey===own.sharedOfferKey&&other.semesterId===own.semesterId;
}

export type ChangeDraft={subjectId:string;date:string;slotId?:string;kind:'cancelled'|'moved';toDate?:string;toStart?:string;toEnd?:string;note?:string};

/** Comprueba un cambio antes de guardarlo. Devuelve el cambio listo o el motivo del rechazo. */
export function planDateChange(state:AppState,draft:ChangeDraft):{change:SubjectDateChange}|{error:string}{
 const subject=state.subjects.find(s=>s.id===draft.subjectId);
 if(!subject)return {error:'Elija una asignatura.'};
 const days=subjectClassDays(state,subject.id).filter(d=>d.date===draft.date);
 if(!days.length)return {error:'Esa asignatura no tiene clase ese día. Elija una de las fechas de la lista.'};
 const slots=[...new Set(days.map(d=>d.slot.id))];
 if(slots.length>1&&!draft.slotId)return {error:'Ese día la asignatura tiene más de una clase: elija la franja.'};
 const slotId=draft.slotId??(slots.length>1?undefined:slots[0]);
 if(draft.slotId&&!slots.includes(draft.slotId))return {error:'La franja elegida no corresponde a una clase de ese día.'};
 const dup=(state.config.subjectDateChanges??[]).some(c=>c.subjectId===subject.id&&c.date===draft.date&&(!c.slotId||!slotId||c.slotId===slotId));
 if(dup)return {error:'Ya hay un cambio para esa clase. Quítelo antes de crear otro.'};
 const note=(draft.note??'').replace(/[\x00-\x1f\x7f]+/g,' ').trim();
 if(note.length>NOTE_MAX)return {error:`La nota admite como máximo ${NOTE_MAX} caracteres.`};
 const base:SubjectDateChange={id:`chg-${crypto.randomUUID()}`,subjectId:subject.id,date:draft.date,kind:draft.kind};
 if(slots.length>1&&slotId)base.slotId=slotId;
 if(note)base.note=note;
 if(draft.kind==='cancelled')return {change:base};

 const to=fromIso(draft.toDate??'');
 if(!to)return {error:'Indique el día al que se traslada la clase.'};
 if(draft.toDate===draft.date&&!draft.toStart)return {error:'El día nuevo es el mismo: cambie el día o la hora.'};
 if([0,6].includes(to.getUTCDay()))return {error:'Elija un día de lunes a viernes.'};
 const ctx=semesterContext(state,subject.semesterId);
 if(to<ctx.semStart||to>ctx.semEnd)return {error:'El día nuevo debe estar dentro del semestre.'};
 if(ctx.calendar.holidays.has(to.getTime()))return {error:'Ese día es festivo o no lectivo.'};
 const start=draft.toStart?parseHour(draft.toStart):null,end=draft.toEnd?parseHour(draft.toEnd):null;
 if(!!draft.toStart!==!!draft.toEnd)return {error:'Indique hora de inicio y de fin, o deje ambas vacías para mantener la hora.'};
 if(draft.toStart&&(start===null||end===null||start>=end))return {error:'Horas no válidas: use el formato 9:00 y que el fin sea posterior al inicio.'};
 return {change:{...base,toDate:draft.toDate,...(start!==null&&end!==null?{toStartHour:start,toEndHour:end}:{})}};
}

export function describeChange(state:AppState,c:SubjectDateChange):string{
 const s=state.subjects.find(x=>x.id===c.subjectId);
 const course=state.courses.find(x=>x.id===s?.courseId)?.fullTitle??'';
 const what=c.kind==='cancelled'?'sin clase':`se traslada al ${dateText(c.toDate??'')}${c.toStartHour!==undefined?` de ${hourText(c.toStartHour)} a ${hourText(c.toEndHour!)}`:''}`;
 return `${s?.name??c.subjectId}${course?` · ${course}`:''}: ${dateText(c.date)} → ${what}${c.note?` (${c.note})`:''}`;
}

/** Cambios que quedan sin efecto porque la fecha original ya no es día de clase (por ejemplo, tras mover un festivo). */
export function staleChanges(state:AppState):SubjectDateChange[]{
 return (state.config.subjectDateChanges??[]).filter(c=>{
  const days=subjectClassDays(state,c.subjectId).filter(d=>d.date===c.date&&(!c.slotId||d.slot.id===c.slotId));
  return days.length===0;
 });
}

/** «17 sep: sin clase» o «17 sep → 24 sep», para marcas breves. */
export function changeBrief(c:SubjectDateChange):string{
 const short=(iso:string)=>{const d=fromIso(iso);return d?`${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0,3)}`:iso;};
 return c.kind==='cancelled'?`${short(c.date)}: sin clase`:`${short(c.date)} → ${short(c.toDate??'')}`;
}

/** Cambios puntuales que afectan a una sesión del cuadrante (vacío casi siempre). */
export function sessionChangeNotes(state:AppState,session:ScheduledSession):string[]{
 const all=state.config.subjectDateChanges;
 if(!all||!all.length)return [];
 return all.filter(c=>changeAppliesTo(state,c,session)).sort((a,b)=>a.date.localeCompare(b.date)).map(changeBrief);
}
