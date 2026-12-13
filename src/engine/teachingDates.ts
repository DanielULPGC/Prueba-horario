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
/** Texto calculado, o null si no se puede evaluar. `matches`: el actual ya cubre los mismos días lectivos. */
export function computedText(state:AppState,item:DateText):{text:string;matches:boolean}|null{
 const cal=semesterCalendar(state,item.semester),base=baseYearOf(state.config.academicYear);
 if(!cal||base===null)return null;
 const range=weeksRange(cal,item.weeks[0],item.weeks[1]);if(!range)return null;
 const current=parseLoose(item.text,base,item.semester);
 const matches=!!current&&teachingDays(cal,current.start,current.end).join()===teachingDays(cal,range.start,range.end).join();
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
