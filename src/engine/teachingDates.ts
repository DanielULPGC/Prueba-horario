import type {AppState,CourseGroup,SemesterId,WeekPeriod} from '../types/schedule';
import {parseTeachingWeeks} from './academicCalendar';

/** Fechas lectivas: una sola fuente para la pantalla «Calendario», los textos de periodo y la exportación .ics. */
export const TEACHING_WEEKS=15;
const DAY=86400000,WEEK=7*DAY;
export const MONTHS=['enero','febrero','marzo','abril','mayo','junio','julio','agosto','septiembre','octubre','noviembre','diciembre'];
const MONTH_INDEX:Record<string,number>={...Object.fromEntries(MONTHS.map((m,i)=>[m,i])),setiembre:8};
const plain=(text:string)=>text.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();

export function baseYearOf(academicYear:string):number|null{
 const m=/^(\d{4})-(\d{4})$/.exec(academicYear);
 return m&&Number(m[2])===Number(m[1])+1?Number(m[1]):null;
}
const yearFor=(month:number,baseYear:number,semester:SemesterId)=>semester==='S1'&&month>=7?baseYear:baseYear+1;
function checkedDate(y:number,m:number,d:number,text:string){
 const date=new Date(Date.UTC(y,m,d));
 if(date.getUTCMonth()!==m||date.getUTCDate()!==d)throw new Error('Fecha de calendario inválida: '+text);
 return date;
}

export function parseSpanishDateRange(text:string|undefined,baseYear:number,semester:SemesterId):{start:Date;end:Date}|null{
 if(!text)return null;
 const norm=plain(text);
 const at=(d:number,m:number)=>checkedDate(yearFor(m,baseYear,semester),m,d,text);
 // «del 29 de marzo al 21 de mayo»
 const full=norm.match(/del?\s+(\d{1,2})\s+de\s+([a-z]+)\s+al?\s+(\d{1,2})\s+de\s+([a-z]+)/);
 if(full){
  const m1=MONTH_INDEX[full[2]],m2=MONTH_INDEX[full[4]];
  if(m1!==undefined&&m2!==undefined)return {start:at(Number(full[1]),m1),end:at(Number(full[3]),m2)};
 }
 // «del 17 al 21 de mayo»
 const same=norm.match(/del?\s+(\d{1,2})\s+al?\s+(\d{1,2})\s+de\s+([a-z]+)/);
 if(same){
  const m=MONTH_INDEX[same[3]];
  if(m!==undefined)return {start:at(Number(same[1]),m),end:at(Number(same[2]),m)};
 }
 return null;
}
/** Admite además «desde el … hasta el …», solo para comparar textos existentes. */
function parseLoose(text:string,baseYear:number,semester:SemesterId){
 try{return parseSpanishDateRange(plain(text).replace(/desde el/,'del').replace(/hasta el/,'al'),baseYear,semester);}
 catch{return null;}
}

export const toIso=(d:Date)=>d.toISOString().slice(0,10);
export function fromIso(iso:string):Date|null{
 const m=/^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);if(!m)return null;
 const d=new Date(Date.UTC(Number(m[1]),Number(m[2])-1,Number(m[3])));
 return toIso(d)===iso?d:null;
}
export function formatRange(start:Date,end:Date){
 const day=(d:Date)=>`${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]}`;
 return start.getUTCMonth()===end.getUTCMonth()?`del ${start.getUTCDate()} al ${day(end)}`:`del ${day(start)} al ${day(end)}`;
}

/** Devuelve el texto del intervalo si las fechas son válidas para ese semestre; si no, el motivo. */
export function semesterRangeText(year: string, semester: SemesterId, from: string, to: string): {text:string}|{error:string} {
  const base = baseYearOf(year), a = fromIso(from), b = fromIso(to);
  if (base === null) return { error: 'El curso académico debe tener el formato 2030-2031.' };
  if (!a || !b) return { error: 'Indique la fecha de inicio y la de fin.' };
  if (a >= b) return { error: 'El fin debe ser posterior al inicio.' };
  if ([a, b].some((d) => d.getUTCDay() === 0 || d.getUTCDay() === 6)) return { error: 'El inicio y el fin deben ser días de lunes a viernes.' };
  const text = formatRange(a, b);
  const read = parseSpanishDateRange(text, base, semester);
  if (!read || toIso(read.start) !== from || toIso(read.end) !== to) {
    return { error: semester === 'S1' ? `El primer semestre va de agosto de ${base} a julio de ${base + 1}.` : `El segundo semestre pertenece a ${base + 1}.` };
  }
  return { text };
}

export type SemesterCalendar={
 start:Date;end:Date;week1Monday:Date;holidays:Set<number>;
 /** Lunes de la semana lectiva n; las semanas sin ningún día lectivo no cuentan. */
 weekMonday:(n:number)=>Date;
 isFullHolidayWeek:(monday:number)=>boolean;
};
export function buildCalendar(start:Date,end:Date,periods:{startDate:string;endDate:string}[]):SemesterCalendar{
 const dow=start.getUTCDay();
 const week1Monday=new Date(start.getTime()+(dow===0?-6:1-dow)*DAY);
 const holidays=new Set<number>(),full=new Set<number>();
 for(const p of periods){
  const a=fromIso(p.startDate),b=fromIso(p.endDate);
  if(!a||!b||a>b)throw new Error('Periodo no lectivo inválido');
  for(let t=Math.max(a.getTime(),week1Monday.getTime());t<=Math.min(b.getTime(),end.getTime());t+=DAY)holidays.add(t);
 }
 for(let t=week1Monday.getTime();t<=end.getTime();t+=WEEK)if([0,1,2,3,4].every(n=>holidays.has(t+n*DAY)))full.add(t);
 const weekMonday=(n:number)=>{
  let t=week1Monday.getTime(),count=0;
  while(t<=end.getTime()+WEEK){if(!full.has(t)&&++count===n)return new Date(t);t+=WEEK;}
  return new Date(t);
 };
 return {start,end,week1Monday,holidays,weekMonday,isFullHolidayWeek:t=>full.has(t)};
}
export function semesterCalendar(state:AppState,semester:SemesterId):SemesterCalendar|null{
 const base=baseYearOf(state.config.academicYear);if(base===null)return null;
 try{
  const range=parseSpanishDateRange(state.config.semesters[semester].dateRange,base,semester);
  if(!range||range.start>range.end)return null;
  return buildCalendar(range.start,range.end,(state.config.nonTeachingPeriods??[]).filter(p=>p.semesterId===semester));
 }catch{return null;}
}
/** ¿Caben las quince semanas lectivas entre el inicio y el fin del semestre? */
export const fitsAllWeeks=(cal:SemesterCalendar)=>cal.weekMonday(TEACHING_WEEKS)<=cal.end;

function teachingDays(cal:SemesterCalendar,a:Date,b:Date):number[]{
 const out:number[]=[];
 for(let t=Math.max(a.getTime(),cal.start.getTime());t<=Math.min(b.getTime(),cal.end.getTime());t+=DAY){
  const d=new Date(t).getUTCDay();
  if(d>=1&&d<=5&&!cal.holidays.has(t))out.push(t);
 }
 return out;
}
/** Primer y último día lectivo de las semanas indicadas; la última semana llega hasta el fin del semestre. */
export function weeksRange(cal:SemesterCalendar,first:number,last:number):{start:Date;end:Date}|null{
 if(!fitsAllWeeks(cal))return null;
 const from=first<=1?cal.start:cal.weekMonday(first);
 const to=last>=TEACHING_WEEKS?cal.end:new Date(cal.weekMonday(last).getTime()+4*DAY);
 const days=teachingDays(cal,from,to);
 return days.length?{start:new Date(days[0]),end:new Date(days[days.length-1])}:null;
}

export type DateText={courseId:string;semester:SemesterId;periodId:string|null;text:string;weeks:[number,number]};
const isDateText=(t:string|undefined):t is string=>!!t&&new RegExp(`\\d{1,2}.*\\d{1,2}\\s+de\\s+(${Object.keys(MONTH_INDEX).join('|')})`).test(plain(t));

/** Textos de fechas que acompañan a un grupo o a un periodo y se pueden deducir de sus semanas. */
export function dateTexts(state:AppState):DateText[]{
 const out:DateText[]=[];
 for(const course of state.courses)for(const semester of ['S1','S2'] as const){
  const cfg=course.semesters[semester];if(!cfg?.enabled)continue;
  const label=cfg.weeksLabel??state.config.semesters[semester].weeksLabel;
  const groupWeeks=parseTeachingWeeks(label);
  if(groupWeeks&&isDateText(cfg.weeksSubLabel))out.push({courseId:course.id,semester,periodId:null,text:cfg.weeksSubLabel,weeks:groupWeeks});
  for(const p of cfg.weekPeriods??[])if(isDateText(p.weeksSubLabel))out.push({courseId:course.id,semester,periodId:p.id,text:p.weeksSubLabel,weeks:[p.startWeek,p.endWeek]});
 }
 return out;
}
/** Días de la semana (1 = lunes) en que el grupo o el periodo tiene clase. */
function classDays(state:AppState,item:DateText):number[]{
 const cfg=state.courses.find(c=>c.id===item.courseId)?.semesters[item.semester];
 const days=(item.periodId?cfg?.weekPeriods?.find(p=>p.id===item.periodId)?.days:undefined)??cfg?.days??[];
 return days.map(d=>['LUNES','MARTES','MIERCOLES','JUEVES','VIERNES'].indexOf(d)+1).filter(Boolean);
}
/** Texto calculado, o null si no se puede evaluar. `matches`: el actual ya cubre los mismos días de clase. */
export function computedText(state:AppState,item:DateText):{text:string;matches:boolean}|null{
 const cal=semesterCalendar(state,item.semester),base=baseYearOf(state.config.academicYear);
 if(!cal||base===null)return null;
 const range=weeksRange(cal,item.weeks[0],item.weeks[1]);if(!range)return null;
 const current=parseLoose(item.text,base,item.semester);
 const days=classDays(state,item);
 const inClass=(a:Date,b:Date)=>teachingDays(cal,a,b).filter(t=>!days.length||days.includes(new Date(t).getUTCDay())).join();
 const matches=!!current&&inClass(current.start,current.end)===inClass(range.start,range.end);
 let text=formatRange(range.start,range.end);
 if(/^\s*\(?D/.test(item.text))text='D'+text.slice(1);
 if(item.text.trim().startsWith('('))text=`(${text})`;
 return {text,matches};
}
export function outdatedDates(state:AppState):(DateText&{next:string})[]{
 return dateTexts(state).flatMap(item=>{const c=computedText(state,item);return c&&!c.matches?[{...item,next:c.text}]:[];});
}

const key=(i:DateText)=>`${i.courseId}|${i.semester}|${i.periodId??''}`;
/**
 * Reescribe textos de fechas de `next`.
 * «all»: todos (curso nuevo). «outdated»: los que no coinciden.
 * «follow»: solo los que coincidían con el calendario de `previous`; las excepciones se respetan.
 */
export function syncDates(previous:AppState,next:AppState,mode:'all'|'outdated'|'follow'):AppState{
 const inSync=new Set(mode==='follow'?dateTexts(previous).filter(i=>computedText(previous,i)?.matches).map(key):[]);
 const changes=new Map<string,string>();
 for(const item of dateTexts(next)){
  if(mode==='follow'&&!inSync.has(key(item)))continue;
  const c=computedText(next,item);
  if(c&&(mode==='all'||!c.matches)&&c.text!==item.text)changes.set(key(item),c.text);
 }
 if(!changes.size)return next;
 const courses=next.courses.map((course):CourseGroup=>{
  let touched=false;
  const semesters={...course.semesters};
  for(const semester of ['S1','S2'] as const){
   const cfg=semesters[semester];if(!cfg)continue;
   const own=changes.get(`${course.id}|${semester}|`);
   const periods=cfg.weekPeriods?.map((p):WeekPeriod=>{const t=changes.get(`${course.id}|${semester}|${p.id}`);if(t===undefined)return p;touched=true;return {...p,weeksSubLabel:t};});
   if(own!==undefined)touched=true;
   semesters[semester]={...cfg,...(periods?{weekPeriods:periods}:{}),...(own!==undefined?{weeksSubLabel:own}:{})};
  }
  return touched?{...course,semesters}:course;
 });
 return {...next,courses};
}

/** Notas libres con fechas concretas: no se pueden deducir y hay que revisarlas a mano. */
export function datedNotes(state:AppState):{where:string;text:string}[]{
 const dated=new RegExp(`\\d{1,2}\\s+de\\s+(${Object.keys(MONTH_INDEX).join('|')})`);
 const found=new Map<string,Set<string>>();
 const visit=(value:unknown,where:string)=>{
  if(typeof value==='string'){if(dated.test(plain(value)))(found.get(value)??found.set(value,new Set()).get(value)!).add(where);return;}
  if(value&&typeof value==='object')for(const [k,v] of Object.entries(value))if(k!=='weeksSubLabel')visit(v,where);
 };
 for(const c of state.courses)visit(c,c.fullTitle);
 const names=new Map(state.courses.map(c=>[c.id,c.fullTitle]));
 for(const s of state.sessions)visit(s,names.get(s.courseId)??'');
 return [...found].map(([text,where])=>({text,where:[...where].join(', ')}));
}

const SHORT=MONTHS.map(m=>m.slice(0,3));
/** Primer y último día lectivo (lunes a viernes) de la semana n; null si no se puede saber. */
export function weekDays(state:AppState,semester:SemesterId,n:number):{start:Date;end:Date}|null{
 const cal=semesterCalendar(state,semester);if(!cal||!fitsAllWeeks(cal))return null;
 const monday=cal.weekMonday(n).getTime();
 const days=teachingDays(cal,new Date(monday),new Date(monday+4*DAY));
 return days.length?{start:new Date(days[0]),end:new Date(days[days.length-1])}:null;
}
/** «del 21 al 25 de septiembre», o cadena vacía. */
export function weekLong(state:AppState,semester:SemesterId,n:number):string{
 const r=weekDays(state,semester,n);return r?formatRange(r.start,r.end):'';
}
/** «21-25 sep», para listas desplegables, o cadena vacía. */
export function weekShort(state:AppState,semester:SemesterId,n:number):string{
 const r=weekDays(state,semester,n);if(!r)return '';
 const a=r.start.getUTCDate(),b=r.end.getUTCDate(),m=SHORT[r.end.getUTCMonth()];
 return r.start.getUTCMonth()===r.end.getUTCMonth()?`${a}-${b} ${m}`:`${a} ${SHORT[r.start.getUTCMonth()]}-${b} ${m}`;
}

const long=(d:Date)=>`${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]} de ${d.getUTCFullYear()}`;
const ORDINAL={S1:'1.er semestre',S2:'2.º semestre'} as const;

/** En qué momento del curso cae una fecha (medianoche UTC del día local). Cadena vacía si no hay calendario. */
export function courseMoment(state:AppState,today:Date):string{
 const s1=semesterCalendar(state,'S1'),s2=semesterCalendar(state,'S2');
 if(!s1||!s2)return '';
 const t=today.getTime(),dow=today.getUTCDay(),weekend=dow===0||dow===6;
 // En fin de semana se informa de la semana que empieza.
 const monday=t+(dow===0?1:dow===6?2:1-dow)*DAY;
 const lead=weekend?'La semana que viene':'Esta semana';
 for(const [sem,cal] of [['S1',s1],['S2',s2]] as const){
  if(t<cal.start.getTime()&&monday<cal.week1Monday.getTime())return `El ${ORDINAL[sem]} empieza el ${long(cal.start)}.`;
  if(t>cal.end.getTime()||monday>cal.end.getTime())continue;
  if(!fitsAllWeeks(cal))return '';
  if(cal.isFullHolidayWeek(monday))return `${lead} no hay clase.`;
  for(let n=1;n<=TEACHING_WEEKS;n++)if(cal.weekMonday(n).getTime()===monday)return `${lead}: semana ${n} del ${ORDINAL[sem]}, ${weekLong(state,sem,n)}.`;
  return `Han terminado las ${TEACHING_WEEKS} semanas lectivas del ${ORDINAL[sem]}; el semestre acaba el ${long(cal.end)}.`;
 }
 return `El curso ${state.config.academicYear} ha terminado.`;
}
/** Próximo festivo o día sin clase desde la fecha indicada. */
export function nextHoliday(state:AppState,today:Date):string{
 const from=toIso(today);
 const next=(state.config.nonTeachingPeriods??[]).filter(p=>p.endDate>=from).sort((a,b)=>a.startDate.localeCompare(b.startDate))[0];
 if(!next)return '';
 const a=fromIso(next.startDate),b=fromIso(next.endDate);
 if(!a||!b)return '';
 return `${next.label}: ${next.startDate===next.endDate?long(a):`del ${long(a)} al ${long(b)}`}.`;
}
/** Fecha local de hoy como medianoche UTC, que es como se comparan las fechas del calendario. */
export const todayUtc=(now=new Date())=>new Date(Date.UTC(now.getFullYear(),now.getMonth(),now.getDate()));

/** Semana lectiva en curso (o la que empieza, en fin de semana); 1 si no se está en ese semestre. */
export function currentWeek(state:AppState,semester:SemesterId,today=todayUtc()):number{
 const cal=semesterCalendar(state,semester);if(!cal||!fitsAllWeeks(cal))return 1;
 const dow=today.getUTCDay(),monday=today.getTime()+(dow===0?1:dow===6?2:1-dow)*DAY;
 for(let n=1;n<=TEACHING_WEEKS;n++)if(cal.weekMonday(n).getTime()===monday)return n;
 return 1;
}
