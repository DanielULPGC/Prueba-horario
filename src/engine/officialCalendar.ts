import type {AppState,FacultyConfig,NonTeachingPeriod,SemesterId} from '../types/schedule';
import {MONTHS,TEACHING_WEEKS,baseYearOf,buildCalendar,fitsAllWeeks,formatRange,fromIso,semesterCalendar,semesterRangeText,toIso} from './teachingDates';

/**
 * Lectura del calendario académico oficial de la ULPGC (PDF ya convertido en líneas de texto).
 * No inventa nada: solo toma fechas que figuran en el texto y las enseña antes de aplicarlas.
 * El PDF NO enumera los festivos nacionales, autonómicos ni locales (remite al BOE y al BOC):
 * esos se siguen añadiendo a mano.
 */
export type ParsedCalendar={
 academicYear:string|null;
 semesters:Partial<Record<SemesterId,{start:string;end:string}>>;
 periods:{label:string;start:string;end:string}[];
 notes:string[];
};

const MONTH_IDX:Record<string,number>={...Object.fromEntries(MONTHS.map((m,i)=>[m,i])),setiembre:8};
const plain=(t:string)=>t.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase();
const DATE_RE=new RegExp(
 '(\\d{1,2})[./-](\\d{1,2})[./-](\\d{4})'+
 '|(\\d{1,2})\\s*(?:de\\s+)?('+Object.keys(MONTH_IDX).join('|')+')(?:\\s+de(?:l)?\\s+(\\d{4}))?','g');

type Hit={pos:number;end:number;iso:string};
function dates(text:string,base:number|null):Hit[]{
 const out:Hit[]=[];
 for(const m of text.matchAll(DATE_RE)){
  let y:number|null,mo:number,d:number;
  if(m[1]){d=Number(m[1]);mo=Number(m[2])-1;y=Number(m[3]);}
  else{
   d=Number(m[4]);mo=MONTH_IDX[m[5]];y=m[6]?Number(m[6]):null;
   if(y===null){if(base===null)continue;y=mo>=7?base:base+1;}
  }
  const date=new Date(Date.UTC(y,mo,d));
  if(date.getUTCFullYear()!==y||date.getUTCMonth()!==mo||date.getUTCDate()!==d)continue;
  out.push({pos:m.index??0,end:(m.index??0)+m[0].length,iso:toIso(date)});
 }
 return out;
}

function academicYearOf(text:string):string|null{
 const m=/calendario academico[^0-9]{0,40}(20\d\d)\s*[/-]\s*(?:20)?(\d\d)/.exec(text)??/(20\d\d)\s*[/-]\s*(?:20)?(\d\d)/.exec(text.slice(0,600));
 if(!m)return null;
 const a=Number(m[1]),b=2000+Number(m[2]);
 return b===a+1?`${a}-${b}`:null;
}

const S1_RE=/(?<!\d)(?:primer\s+(?:semestre|cuatrimestre)|1\s*\.?\s*(?:er|º|°|o)?\s*semestre|semestre\s*(?:1|primero)\b)/g;
const S2_RE=/(?<!\d)(?:segundo\s+(?:semestre|cuatrimestre)|2\s*\.?\s*(?:º|°|o|do)?\s*semestre|semestre\s*(?:2|segundo)\b)/g;
const CUT_RE=/navidad|semana santa|carnaval|verano|fiestas|evaluaci/;
const firstAfter=(hits:Hit[],text:string,re:RegExp)=>{
 const m=re.exec(text);
 return m?hits.find(h=>h.pos>=m.index+m[0].length):undefined;
};


const DAYS=86400000;
/** ¿Tiene sentido como periodo de clases de ese semestre? (Evita tomar, por ejemplo, un periodo de exámenes.) */
export function semesterProblem(s:SemesterId,start:string,end:string):string|null{
 const a=fromIso(start),b=fromIso(end);
 if(!a||!b)return 'las fechas no son válidas';
 const month=a.getUTCMonth();
 if(s==='S1'?(month<7||month>9):(month>2))return `el inicio (${rangeLabel(start,start)}) no es el de un ${s==='S1'?'primer':'segundo'} semestre`;
 const days=(b.getTime()-a.getTime())/DAYS;
 if(days<98)return `solo dura ${Math.round(days/7)} semanas y no caben las ${TEACHING_WEEKS} semanas lectivas`;
 if(days>200)return 'dura demasiado para ser un periodo de clases';
 return null;
}
const EVAL_RE=/ordinari|extraordinari|especial|evaluaci|convocatoria|examen|recuperaci/;
const RANGE_GAP=/^\s*(?:-|–|—|al?|hasta)\s*$/;

/** Estrategia por tablas: intervalos «fecha - fecha» que empiezan donde empieza un semestre y no son de exámenes. */
function semestersByRanges(text:string,base:number|null):ParsedCalendar['semesters']{
 const hits=dates(text,base);
 const ranges:{start:string;end:string}[]=[];
 for(let i=0;i+1<hits.length;i++){
  if(!RANGE_GAP.test(text.slice(hits[i].end,hits[i+1].pos)))continue;
  if(EVAL_RE.test(text.slice(Math.max(0,hits[i].pos-60),hits[i].pos)))continue;
  ranges.push({start:hits[i].iso,end:hits[i+1].iso});
 }
 const out:ParsedCalendar['semesters']={};
 for(const s of ['S1','S2'] as const){
  const ok=ranges.filter(r=>r.end>r.start&&semesterProblem(s,r.start,r.end)===null&&(base===null||r.start.slice(0,4)===String(s==='S1'?base:base+1)));
  if(ok.length===0)continue;
  const start=ok.map(r=>r.start).sort()[0];
  const end=ok.filter(r=>r.start===start).map(r=>r.end).sort()[0];
  out[s]={start,end};
 }
 return out;
}

export function parseOfficialCalendar(lines:string[]):ParsedCalendar{
 // Se quitan los paréntesis sin fechas numéricas («Jornada de Acogida: 4 de septiembre»). Los que traen fechas
 // dd.mm.aaaa se conservan: en el PDF real el texto de dos columnas se entrelaza y una fecha puede quedar dentro.
 const text=plain(lines.join(' ')).replace(/\([^)]*\)/g,m=>/\d{1,2}[./]\d{1,2}[./]\d{4}/.test(m)?m:' ').replace(/\s+/g,' ');
 // Solo la primera tabla de semestres (Grados): antes de su «calendario de evaluaciones» y de los másteres.
 const cutAt=text.search(/calendario de evaluaciones/);
 const sem=cutAt>0?text.slice(0,cutAt):text;
 const academicYear=academicYearOf(text);
 const base=academicYear?baseYearOf(academicYear):null;
 const notes:string[]=[];
 const headings=[
  ...[...sem.matchAll(S1_RE)].map(m=>({s:'S1' as SemesterId,from:m.index??0,to:(m.index??0)+m[0].length})),
  ...[...sem.matchAll(S2_RE)].map(m=>({s:'S2' as SemesterId,from:m.index??0,to:(m.index??0)+m[0].length})),
 ].sort((a,b)=>a.from-b.from);
 const semesters:ParsedCalendar['semesters']={};
 headings.forEach((h,i)=>{
  if(semesters[h.s])return;
  // «Ordinaria 1.er semestre 08.01 - 25.01» es una tabla de exámenes, no el periodo de clases.
  if(EVAL_RE.test(sem.slice(Math.max(0,h.from-50),h.from)))return;
  let stop=Math.min(sem.length,h.to+420);
  const next=headings[i+1];if(next)stop=Math.min(stop,next.from);
  const rest=sem.slice(h.to,stop),cut=CUT_RE.exec(rest);
  const seg=cut?rest.slice(0,cut.index):rest;
  const found=dates(seg,base);
  if(found.length<2)return;
  const start=firstAfter(found,seg,/comienzo|inicio/)??found[0];
  const labelled=firstAfter(found,seg,/finalizacion de (?:las )?clases|fin de (?:las )?clases/);
  const later=[...new Set(found.slice(0,6).map(x=>x.iso))].filter(x=>x>start.iso).sort();
  const end=labelled?.iso&&labelled.iso>start.iso?labelled.iso:later[0];
  if(!end)return;
  if(!labelled&&later.length<2)notes.push(`${h.s==='S1'?'Primer':'Segundo'} semestre: solo se encontró una fecha de fin; se ha tomado como fin de las clases. Compruébela.`);
  if(semesterProblem(h.s,start.iso,end))return;
  semesters[h.s]={start:start.iso,end};
 });
 // Si por la maquetación del PDF el título queda lejos de sus fechas, se buscan los intervalos directamente.
 const byRanges=semestersByRanges(sem,base);
 for(const s of ['S1','S2'] as const){
  const a=semesters[s],b=byRanges[s];
  if(!a&&b){semesters[s]=b;notes.push(`${s==='S1'?'Primer':'Segundo'} semestre: las fechas se han localizado por su formato, sin el título. Compruébelas.`);}
  else if(a&&b&&(a.start!==b.start||a.end!==b.end))notes.push(`${s==='S1'?'Primer':'Segundo'} semestre: el PDF admite otra lectura (${rangeLabel(b.start,b.end)}). Compruebe cuál es el periodo de clases.`);
 }

 const periods:ParsedCalendar['periods']=[];
 const seen=new Set<string>();
 const KEYS:[RegExp,string][]=[[/navidad/g,'Navidad'],[/semana santa/g,'Semana Santa'],[/(?:martes de )?carnaval/g,'Martes de Carnaval']];
 const stops=[...text.matchAll(/navidad|semana santa|carnaval|verano|fiestas|evaluaci|semestre/g)].map(m=>m.index??0);
 for(const [re,fallback] of KEYS)for(const m of text.matchAll(re)){
  const from=(m.index??0)+m[0].length;
  const stop=Math.min(text.length,from+170,...stops.filter(p=>p>from));
  const found=dates(text.slice(from,stop),base);
  if(found.length===0)continue;
  const a=found[0].iso,b=found.length>1&&found[1].iso>=a?found[1].iso:a;
  if((fromIso(b)!.getTime()-fromIso(a)!.getTime())/86400000>31){notes.push(`${fallback}: el intervalo leído supera un mes y se ha descartado.`);continue;}
  const label=fallback==='Martes de Carnaval'&&!/martes de carnaval/.test(m[0])?'Carnaval':fallback;
  const key=`${label}|${a}|${b}`;
  if(!seen.has(key)){seen.add(key);periods.push({label,start:a,end:b});}
 }
 return {academicYear,semesters,periods,notes};
}

export type PlannedSemester={semester:SemesterId;from:string;to:string;text:string;previous:string;changed:boolean};
export type PlannedPeriod={label:string;startDate:string;endDate:string;semesterId:SemesterId|null;status:'new'|'existing'|'outside'};
export type CalendarPlan={
 errors:string[];notes:string[];
 semesters:PlannedSemester[];periods:PlannedPeriod[];
 /** Un único cambio de configuración: se deshace de una vez. */
 patch:Partial<FacultyConfig>|null;
};

const overlaps=(a:string,b:string,x:string,y:string)=>a<=y&&b>=x;

export function planCalendarImport(state:AppState,parsed:ParsedCalendar):CalendarPlan{
 const year=state.config.academicYear;
 const errors:string[]=[],notes=[...parsed.notes];
 const out=(extra:Partial<CalendarPlan>={}):CalendarPlan=>({errors,notes,semesters:[],periods:[],patch:null,...extra});
 if(parsed.academicYear&&parsed.academicYear!==year){
  errors.push(`El PDF es del curso ${parsed.academicYear} y la aplicación trabaja con el curso ${year||'sin definir'}. Cambie de curso con «Preparar un curso nuevo» o suba el calendario que corresponde.`);
  return out();
 }
 if(!parsed.academicYear)notes.push('No se ha podido leer el curso académico en el PDF: se han comprobado las fechas con el curso de la aplicación.');
 if(Object.keys(parsed.semesters).length===0&&parsed.periods.length===0){
  errors.push('No se ha reconocido ningún semestre ni periodo sin actividad en el PDF. Compruebe que es el calendario académico de Grados y que el PDF tiene texto (no es una imagen escaneada).');
  return out();
 }

 const semesters:PlannedSemester[]=[];
 const ranges:Partial<Record<SemesterId,{start:string;end:string}>>={};
 for(const s of ['S1','S2'] as const){
  const found=parsed.semesters[s];
  if(found){
   const problem=semesterProblem(s,found.start,found.end);
   const r=problem?{error:`no se aplica porque ${problem}.`}:semesterRangeText(year,s,found.start,found.end);
   if('error' in r)errors.push(`${s==='S1'?'Primer':'Segundo'} semestre (${found.start} a ${found.end}): ${r.error}`);
   else{
    const previous=state.config.semesters[s].dateRange;
    semesters.push({semester:s,from:found.start,to:found.end,text:r.text,previous,changed:r.text!==previous});
    ranges[s]=found;continue;
   }
  }
  const cal=semesterCalendar(state,s);
  if(cal)ranges[s]={start:toIso(cal.start),end:toIso(cal.end)};
 }

 const current=state.config.nonTeachingPeriods??[];
 const planned:PlannedPeriod[]=[];
 const additions:NonTeachingPeriod[]=[];
 for(const p of parsed.periods){
  const semesterId=(['S1','S2'] as const).find(s=>ranges[s]&&overlaps(p.start,p.end,ranges[s]!.start,ranges[s]!.end))??null;
  if(!semesterId){planned.push({label:p.label,startDate:p.start,endDate:p.end,semesterId:null,status:'outside'});continue;}
  const dup=current.some(x=>x.semesterId===semesterId&&x.startDate===p.start&&x.endDate===p.end);
  planned.push({label:p.label,startDate:p.start,endDate:p.end,semesterId,status:dup?'existing':'new'});
  if(!dup)additions.push({id:`ntp-${crypto.randomUUID()}`,semesterId,label:p.label,startDate:p.start,endDate:p.end});
 }
 if(planned.some(p=>p.status==='outside'))notes.push('Los periodos «fuera de las clases» (por ejemplo, Navidad) caen entre semestres: no restan semanas lectivas y no se guardan.');

 const changed=semesters.filter(s=>s.changed);
 if(changed.length===0&&additions.length===0){
  if(errors.length===0)notes.push('El calendario de la aplicación ya coincide con el PDF: no hay nada que cambiar.');
  return out({semesters,periods:planned});
 }
 const allPeriods=[...current,...additions].sort((a,b)=>a.startDate.localeCompare(b.startDate));
 // Comprobación final: con estos días sin clase deben caber las quince semanas lectivas.
 for(const s of ['S1','S2'] as const){
  const r=ranges[s];if(!r)continue;
  try{
   const cal=buildCalendar(fromIso(r.start)!,fromIso(r.end)!,allPeriods.filter(p=>p.semesterId===s));
   if(!fitsAllWeeks(cal))notes.push(`${s==='S1'?'Primer':'Segundo'} semestre: con esas fechas y días sin clase no caben las ${TEACHING_WEEKS} semanas lectivas (la titulación puede acortar el semestre).`);
  }catch{notes.push('No se pudo comprobar el número de semanas lectivas.');}
 }
 const patch:Partial<FacultyConfig>={};
 if(changed.length>0){
  const next={...state.config.semesters};
  for(const s of changed)next[s.semester]={...next[s.semester],dateRange:s.text};
  patch.semesters=next;
 }
 if(additions.length>0)patch.nonTeachingPeriods=allPeriods;
 return out({semesters,periods:planned,patch});
}

export const rangeLabel=(a:string,b:string)=>{
 const x=fromIso(a),y=fromIso(b);
 return x&&y?(a===b?`${x.getUTCDate()} de ${MONTHS[x.getUTCMonth()]}`:formatRange(x,y)):`${a} a ${b}`;
};
