import type {AppState,DayId,ScheduledSession,SemesterId,TimeSlot} from '../types/schedule';
import {buildCalendar,parseSpanishDateRange,toIso,baseYearOf} from './teachingDates';
import {sessionTeachingRange} from './academicCalendar';

const DAY=86400000;
export const JS_DAY:Record<DayId,number>={LUNES:1,MARTES:2,MIERCOLES:3,JUEVES:4,VIERNES:5};

const plain=(v:unknown)=>String(v??'').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g,'');

/** Semanas de Prácticum que citan las notas de un curso («Semana 1-7: Prácticum II»): no hay clase en el aula. */
export function parsePracticumExcludedWeeks(notes:Array<string|undefined>):number[]{
 const excluded=new Set<number>();
 for(const raw of notes){
  if(!raw)continue;
  const norm=plain(raw);
  if(!norm.includes('practicum'))continue;
  const match=norm.match(/semanas?\s*(\d{1,2})\s*(?:-|a|al)\s*(\d{1,2})/);
  if(match){
   const start=Math.max(1,Number(match[1])),end=Math.min(15,Number(match[2]));
   for(let w=start;w<=end;w++)excluded.add(w);
  }
 }
 return [...excluded].sort((a,b)=>a-b);
}

export function firstWeekdayOnOrAfter(start:Date,jsDay:number):Date{
 return new Date(start.getTime()+((jsDay-start.getUTCDay()+7)%7)*DAY);
}

export type SemesterContext=ReturnType<typeof semesterContext>;
/** Fechas del semestre y festivos, con la misma regla que la pantalla «Calendario». */
export function semesterContext(state:AppState,semesterId:SemesterId){
 const baseYear=baseYearOf(state.config.academicYear);
 if(baseYear===null)throw new Error('Curso académico inválido para calendario');
 const range=parseSpanishDateRange(state.config.semesters[semesterId].dateRange,baseYear,semesterId);
 if(!range||range.start>range.end)throw new Error('Fechas del semestre no evaluables');
 const calendar=buildCalendar(range.start,range.end,(state.config.nonTeachingPeriods??[]).filter(nt=>nt.semesterId===semesterId));
 return {baseYear,semStart:range.start,semEnd:range.end,calendar};
}

export type Occurrence={
 session:ScheduledSession;slot:TimeSlot;startWeek:number;endWeek:number;
 /** Primera fecha y número de repeticiones semanales del tramo lectivo de la sesión. */
 first:Date;count:number;rangeEnd:Date;jsDay:number;
 /** Fechas (UTC, ms) en que no hay clase por festivo o Prácticum. */
 blocked:Set<number>;
 semCfg:AppState['courses'][number]['semesters'][SemesterId]|undefined;
};

/** Fechas de una sesión semanal. Lanza el mismo error que la exportación si la sesión no es evaluable. */
export function sessionOccurrence(state:AppState,ctx:SemesterContext,session:ScheduledSession):Occurrence{
 const semesterId=session.semesterId;
 const course=state.courses.find(c=>c.id===session.courseId);
 const slot=state.config.timeSlots.find(t=>t.id===session.slotId);
 if(!course||!slot)throw new Error(`Referencia de calendario inválida: ${session.id}`);
 const semCfg=course.semesters[semesterId];
 const matchedPeriod=session.periodId?semCfg?.weekPeriods?.find(p=>p.id===session.periodId):undefined;
 const teachingRange=sessionTeachingRange(state,session);
 if(!teachingRange)throw new Error('Semanas lectivas no evaluables: '+session.id);
 const [startWeek,endWeek]=teachingRange;
 if(session.periodId&&!matchedPeriod)throw new Error('Periodo de calendario inexistente: '+session.id);
 if(!Number.isInteger(startWeek)||!Number.isInteger(endWeek)||startWeek<1||endWeek>15||startWeek>endWeek)throw new Error('Semanas de calendario inválidas');
 const {baseYear,semStart,semEnd,calendar}=ctx;
 const {holidays,weekMonday}=calendar;
 // El periodo concreto manda sobre la etiqueta general del grupo.
 const periodRange=parseSpanishDateRange(matchedPeriod?.weeksSubLabel,baseYear,semesterId);
 const groupRange=parseSpanishDateRange(semCfg?.weeksSubLabel,baseYear,semesterId);
 const computedStart=periodRange?.start??(startWeek<=1?semStart:weekMonday(startWeek));
 const computedEnd=periodRange?.end??(endWeek>=15?semEnd:new Date(weekMonday(endWeek).getTime()+6*DAY));
 const chosenStart=periodRange?.start??(matchedPeriod?computedStart:groupRange?.start??computedStart);
 const chosenEnd=periodRange?.end??(matchedPeriod?computedEnd:groupRange?.end??computedEnd);
 if(chosenStart>chosenEnd)throw new Error('Rango lectivo invertido: '+session.id);
 const rangeStart=new Date(Math.max(chosenStart.getTime(),semStart.getTime()));
 const rangeEnd=new Date(Math.min(chosenEnd.getTime(),semEnd.getTime()));
 const jsDay=JS_DAY[session.day];
 if(!jsDay||slot.startHour>=slot.endHour)throw new Error('Franja o día de calendario inválido');
 const first=firstWeekdayOnOrAfter(rangeStart,jsDay);
 if(first>rangeEnd)throw new Error('Sesión sin fecha en intervalo lectivo: '+session.id);
 const count=Math.floor((rangeEnd.getTime()-first.getTime())/(7*DAY))+1;
 const blocked=new Set<number>();
 for(const w of parsePracticumExcludedWeeks([semCfg?.headerNote,semCfg?.postTableNote])){
  if(w<startWeek||w>endWeek)continue;
  const d=new Date(weekMonday(w).getTime()+(jsDay-1)*DAY);
  if(d>=first&&d<=rangeEnd)blocked.add(d.getTime());
 }
 for(let i=0;i<count;i++){const t=first.getTime()+i*7*DAY;if(holidays.has(t))blocked.add(t);}
 return {session,slot,startWeek,endWeek,first,count,rangeEnd,jsDay,blocked,semCfg};
}

export const occurrenceTimes=(o:Occurrence)=>Array.from({length:o.count},(_,i)=>o.first.getTime()+i*7*DAY);

/** Días (ISO) en que una asignatura tiene clase, con su sesión y franja; sin contar los cambios puntuales. */
export function subjectClassDays(state:AppState,subjectId:string):{date:string;session:ScheduledSession;slot:TimeSlot}[]{
 const subject=state.subjects.find(s=>s.id===subjectId);
 if(!subject)return [];
 const ctx=semesterContext(state,subject.semesterId);
 const out:{date:string;session:ScheduledSession;slot:TimeSlot}[]=[];
 for(const session of state.sessions.filter(s=>s.subjectId===subjectId)){
  let occ:Occurrence;
  try{occ=sessionOccurrence(state,ctx,session);}catch{continue;}
  for(const t of occurrenceTimes(occ))if(!occ.blocked.has(t))out.push({date:toIso(new Date(t)),session,slot:occ.slot});
 }
 return out.sort((a,b)=>a.date.localeCompare(b.date)||a.slot.startHour-b.slot.startHour);
}
