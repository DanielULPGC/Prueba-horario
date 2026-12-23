import type {AppState,ExamEntry,FacultyConfig,Subject} from '../types/schedule';
import {matchRoom} from './roomMatch';
import {EXAM_CALLS,type ParsedExam,type ParsedExams} from './examCalendar';
import {teamOf} from './teachingTeam';

/** Asignación de los exámenes leídos del PDF a las asignaturas de la aplicación. */

export type MatchStatus='ok'|'review'|'none';
export type PlannedExam={
 key:string;row:ParsedExam;status:MatchStatus;reason:string;
 subjectIds:string[];candidates:string[];
};

const STOP=new Set(['de','del','la','las','el','los','y','e','en','para','un','una','a','al','su','con','por','lo','o']);
const strip=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
/** Nombre comparable: sin acentos, sin prefijo de grupo («1ºC »), sin «Mención …·» y sin conectores. */
export function normalizeName(s:string):string{
 let x=strip(s).toLowerCase();
 x=x.replace(/^\s*\d\s*[ºo°]?\s*[a-z]?\s+(?=\S)/,'');
 x=x.replace(/mencion\s+(infantil|primaria)\s*[·:.-]?\s*/g,'').replace(/^mencion\s*:\s*/,'').replace(/\(\s*(mencion|plan)[^)]*\)/g,' ');
 x=x.replace(/\((gp|gi|oral)\)/g,' ').replace(/\(\s*bloque[^)]*\)/g,' ');
 x=x.replace(/[^a-z0-9]+/g,' ').trim();
 return x.split(' ').filter(w=>w&&!STOP.has(w)).join(' ');
}
const bigrams=(s:string)=>{const m=new Map<string,number>();const t=s.replace(/ /g,'_');for(let i=0;i<t.length-1;i++){const g=t.slice(i,i+2);m.set(g,(m.get(g)??0)+1);}return m;};
export function similarity(a:string,b:string):number{
 if(!a||!b)return 0;if(a===b)return 1;
 const A=bigrams(a),B=bigrams(b);let inter=0,na=0,nb=0;
 for(const [g,n] of A){na+=n;inter+=Math.min(n,B.get(g)??0);}
 for(const n of B.values())nb+=n;
 const dice=na+nb?2*inter/(na+nb):0;
 // Un nombre contenido en el otro (p. ej. «Psicología del desarrollo» y «… en edad escolar») es casi seguro el mismo.
 const wa=a.split(' '),wb=b.split(' '),[small,big]=wa.length<=wb.length?[wa,wb]:[wb,wa];
 const subset=small.length>=2&&small.every(w=>big.includes(w))?0.88:0;
 return Math.max(dice,subset);
}
const THRESHOLD=0.7,MARGIN=0.04,SURE=0.8;

/** Cursos permitidos por los grupos que indica el PDF (null = sin restricción). */
function allowedCourses(state:AppState,degreeId:string,row:ParsedExam):Set<string>|null{
 if(!row.groups.length)return null;
 const ids=new Set<string>();
 for(const g of row.groups){
  for(const ch of g){
   const lc=ch.toLowerCase();
   for(const c of state.courses){
    if(c.degreeId!==degreeId)continue;
    const id=c.id.toLowerCase();
    if(/^\d$/.test(ch)){if(id.endsWith(`-${row.year}g${ch}`)||id.endsWith(`${row.year}g${ch}`))ids.add(c.id);}
    else if(c.yearNumber===row.year&&(id.endsWith(`${row.year}${lc}`)||id.endsWith(`-${row.year}${lc}`)))ids.add(c.id);
   }
  }
 }
 return ids.size?ids:null;
}

export function matchExam(state:AppState,degreeId:string,row:ParsedExam):Omit<PlannedExam,'key'|'row'>{
 const subjects=state.subjects.filter(s=>s.degreeId===degreeId);
 const isDouble=state.courses.some(c=>c.degreeId===degreeId&&/^course-dg-/.test(c.id));
 const courseYear=new Map(state.courses.map(c=>[c.id,c.yearNumber]));
 const target=normalizeName(row.subject);
 const scored=subjects.map(s=>({s,n:normalizeName(s.name),score:similarity(target,normalizeName(s.name))}));
 // En el Doble Grado el año va en el prefijo del nombre, no en el curso.
 const inYear=isDouble?scored:scored.filter(x=>courseYear.get(x.s.courseId)===row.year);
 let pool=inYear.length?inYear:scored;
 let best=Math.max(0,...pool.map(x=>x.score));
 let note='';
 // Si en ese curso no hay nada parecido, se busca en toda la titulación y se pide revisión.
 if(best<THRESHOLD&&pool!==scored){
  const all=Math.max(0,...scored.map(x=>x.score));
  if(all>=SURE){pool=scored;best=all;note='En la aplicación esta asignatura figura en otro curso.';}
 }
 const candidates=[...pool].sort((a,b)=>b.score-a.score).slice(0,6).map(x=>x.s.id);
 if(best<THRESHOLD)return {status:'none',reason:'No hay una asignatura con ese nombre en la titulación.',subjectIds:[],candidates};
 const top=pool.filter(x=>x.score>=best-0.001);
 const topNames=new Set(top.map(x=>x.n));
 const rival=best>=0.999?[]:pool.filter(x=>!topNames.has(x.n)&&x.score>best-MARGIN&&x.score>=THRESHOLD);
 if(rival.length)return {status:'none',reason:'Hay varias asignaturas con un nombre muy parecido: elija la correcta.',subjectIds:[],candidates};
 let chosen=top.map(x=>x.s);
 const allowed=allowedCourses(state,degreeId,row);
 if(allowed){
  const narrowed=chosen.filter(s=>allowed.has(s.courseId));
  if(narrowed.length)chosen=narrowed;else note=note||'No se encuentra la asignatura en los grupos que indica el PDF.';
 }
 const sure=top[0].score>=SURE;
 const status:MatchStatus=note||row.review||!sure?'review':'ok';
 const reason=note||row.review||(sure?'':'El nombre del PDF se parece al de la aplicación, pero no es igual.');
 return {status,reason,subjectIds:chosen.map(s=>s.id),candidates};
}

/** Titulación de la aplicación a la que corresponde el PDF (por el texto de su portada). */
export function guessDegreeId(state:AppState,degreeText:string):string|null{
 const t=strip(degreeText).toLowerCase();
 const dbl=/doble/.test(t);
 const pick=(re:RegExp)=>state.degrees.filter(d=>re.test(strip(d.name+' '+d.shortName).toLowerCase()));
 let found:typeof state.degrees=[];
 if(dbl)found=state.degrees.filter(d=>/doble/.test(strip(d.name+' '+d.shortName).toLowerCase()));
 else if(/social/.test(t))found=pick(/social/);
 else if(/infantil/.test(t))found=pick(/infantil/).filter(d=>!/doble/.test(strip(d.name).toLowerCase()));
 else if(/primaria/.test(t))found=pick(/primaria/).filter(d=>!/doble/.test(strip(d.name).toLowerCase()));
 return found.length===1?found[0].id:null;
}

export type ExamImportPlan={
 degreeId:string;planned:PlannedExam[];
 skipped:number;
 patch:Partial<FacultyConfig>|null;
 warnings:string[];
};

const hash=(s:string)=>{let h=5381;for(let i=0;i<s.length;i++)h=((h<<5)+h+s.charCodeAt(i))>>>0;return h.toString(36);};
const rowKey=(r:ParsedExam,i:number)=>`${r.call}|${r.page}|${i}`;

export function planExams(state:AppState,degreeId:string,parsed:ParsedExams):PlannedExam[]{
 return parsed.rows.map((row,i)=>({key:rowKey(row,i),row,...matchExam(state,degreeId,row)}));
}

/** Convierte lo planificado (con las asignaciones manuales) en el cambio de configuración. Una importación reemplaza los exámenes anteriores de esa titulación. */
export function planExamImport(state:AppState,degreeId:string,parsed:ParsedExams,planned:PlannedExam[],manual:Record<string,string[]>,skip:Set<string>):ExamImportPlan{
 const warnings:string[]=[];
 const subjectById=new Map(state.subjects.map(s=>[s.id,s]));
 const entries:ExamEntry[]=[];
 const seen=new Map<string,number>();
 let skipped=0;
 for(const p of planned){
  const ids=(manual[p.key]??p.subjectIds).filter(id=>subjectById.has(id));
  if(skip.has(p.key)||!p.row.date||!ids.length){skipped++;continue;}
  const courseIds=[...new Set(ids.map(id=>subjectById.get(id)!.courseId))];
  const r=p.row;
  const base=`${degreeId}|${r.call}|${r.date}|${r.subject}|${r.groups.join('')}|${r.hourText}|${r.room}`;
  const n=(seen.get(base)??0)+1;seen.set(base,n);
  entries.push({id:`ex-${hash(base)}${n>1?`-${n}`:''}`,degreeId,call:r.call,date:r.date!,subjectName:r.subject,subjectIds:ids,courseIds,
   ...(r.groups.length?{groups:r.groups}:{}),
   ...(r.start!==undefined&&r.end!==undefined?{startHour:r.start,endHour:r.end}:{}),
   ...(r.hourText?{hourText:r.hourText}:{}),...(r.room?{room:r.room}:{}),...(matchRoom(state.rooms,r.room)?{roomId:matchRoom(state.rooms,r.room)!.id}:{}),source:'pdf' as const,...(r.oral?{oral:true}:{}),section:r.section});
 }
 // Avisos: fechas fuera de la ventana de la convocatoria.
 let outside=0;
 for(const e of entries){const w=parsed.calls[e.call];if(w&&(e.date<w.from||e.date>w.to))outside++;}
 if(outside)warnings.push(`${state.degrees.find(d=>d.id===degreeId)?.shortName??degreeId}: ${outside===1?'1 examen cae':`${outside} exámenes caen`} fuera de las fechas de su convocatoria; compruébelo con el PDF.`);
 if(parsed.academicYear&&parsed.academicYear!==state.config.academicYear)
  warnings.push(`El PDF es del curso ${parsed.academicYear} y la aplicación está en ${state.config.academicYear}.`);
 const own=(state.config.exams??[]).filter(e=>e.degreeId===degreeId&&(e.source==='manual'||e.source==='auto')).length;
 if(own&&entries.length)warnings.push(`${state.degrees.find(d=>d.id===degreeId)?.shortName??degreeId}: se ${own===1?'sustituirá 1 examen creado, editado o propuesto':`sustituirán ${own} exámenes creados, editados o propuestos`} en la aplicación por los del PDF. Se puede deshacer.`);
 const kept=(state.config.exams??[]).filter(e=>e.degreeId!==degreeId);
 const exams=[...kept,...entries].sort((a,b)=>a.date.localeCompare(b.date)||a.id.localeCompare(b.id));
 const examCalls={...(state.config.examCalls??{})};
 for(const c of EXAM_CALLS){const w=parsed.calls[c];if(w)examCalls[c]=w;}
 return {degreeId,planned,skipped,patch:entries.length?{exams,examCalls}:null,warnings};
}

/** Examen de una asignatura que ya no existe en la aplicación (se conserva, pero no sale en los calendarios). */
export const examSubjects=(state:AppState,e:ExamEntry):Subject[]=>e.subjectIds.map(id=>state.subjects.find(s=>s.id===id)).filter((s):s is Subject=>!!s);
export const examSemester=(state:AppState,e:ExamEntry)=>examSubjects(state,e)[0]?.semesterId;

/** ¿El docente interviene en alguna de las asignaturas del examen? */
export function examInvolvesProfessor(state:AppState,e:ExamEntry,professorId:string):boolean{
 return examSubjects(state,e).some(s=>s.professorId===professorId||teamOf(s).includes(professorId)||state.sessions.some(x=>x.subjectId===s.id&&x.professorId===professorId));
}

/** 9 → «9:00»; 9.5 → «9:30». */
export const clock=(h:number)=>`${Math.floor(h)}:${String(Math.round((h%1)*60)).padStart(2,'0')}`;
export const hourLabel=(e:Pick<ExamEntry,'startHour'|'endHour'|'hourText'>)=>e.startHour!==undefined&&e.endHour!==undefined?`${clock(e.startHour)} a ${clock(e.endHour)}`:(e.hourText&&e.hourText!=='*'?e.hourText:'hora por confirmar');
