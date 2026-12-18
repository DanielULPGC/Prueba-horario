import type {LayoutToken,PageLayout} from '../utils/pdfLayout';

/**
 * Calendario de exámenes de la Facultad (PDF por titulación): lectura de las tablas por su geometría.
 * Cada tabla tiene celdas combinadas (varios grupos o asignaturas bajo una fecha); los bordes de la tabla
 * delimitan las celdas y el texto se asigna a la celda que lo contiene.
 */
import type {ExamCallId} from '../types/schedule';
export type {ExamCallId};
export const EXAM_CALLS:ExamCallId[]=['special','ord1','ord2','extra'];
export const EXAM_CALL_LABEL:Record<ExamCallId,string>={special:'Convocatoria especial',ord1:'Ordinaria, primer semestre',ord2:'Ordinaria, segundo semestre',extra:'Extraordinaria'};

export type ParsedExam={
 call:ExamCallId;section:string;year:number;subject:string;tag:''|'GP'|'GI';groups:string[];
 date:string|null;dateText:string;start?:number;end?:number;hourText:string;room:string;oral:boolean;page:number;
 /** Motivo por el que conviene revisar la fila antes de importar (p. ej. continúa de la página anterior). */
 review?:string;
};
export type ParsedExams={
 degreeText:string;academicYear:string;
 calls:Partial<Record<ExamCallId,{from:string;to:string}>>;
 rows:ParsedExam[];problems:string[];
};

const MONTHS:Record<string,number>={enero:1,febrero:2,marzo:3,abril:4,mayo:5,junio:6,julio:7,agosto:8,septiembre:9,setiembre:9,octubre:10,noviembre:11,diciembre:12};
const strip=(s:string)=>s.normalize('NFD').replace(/[\u0300-\u036f]/g,'');
const norm=(s:string)=>strip(s).toLowerCase().replace(/\s+/g,' ').trim();
const iso=(y:number,m:number,d:number):string|null=>{
 const dt=new Date(Date.UTC(y,m-1,d));
 return dt.getUTCFullYear()===y&&dt.getUTCMonth()===m-1&&dt.getUTCDate()===d?dt.toISOString().slice(0,10):null;
};

type Line={y:number;x:number;text:string;tokens:LayoutToken[]};
export function toLines(tokens:LayoutToken[]):Line[]{
 const sorted=[...tokens].sort((a,b)=>b.y-a.y||a.x-b.x);
 const rows:{y:number;tokens:LayoutToken[]}[]=[];
 for(const t of sorted){
  const r=rows.find(q=>Math.abs(q.y-t.y)<=3);
  if(r)r.tokens.push(t);else rows.push({y:t.y,tokens:[t]});
 }
 return rows.sort((a,b)=>b.y-a.y).map(r=>{
  const ts=r.tokens.sort((a,b)=>a.x-b.x);
  return {y:r.y,x:ts[0].x,text:ts.map(t=>t.text).join(' '),tokens:ts};
 });
}

/** «del 8 al 25 de enero» o «del 24 de mayo al 9 de junio», con el año del curso académico. */
export function parseWindow(text:string,startYear:number):{from:string;to:string}|null{
 const m=/del\s+(\d{1,2})(?:\s+de\s+([a-záéíóú]+))?\s+al\s+(\d{1,2})\s+de\s+([a-záéíóú]+)/i.exec(text);
 if(!m)return null;
 const m2=MONTHS[strip(m[4].toLowerCase())],m1=m[2]?MONTHS[strip(m[2].toLowerCase())]:m2;
 if(!m1||!m2)return null;
 const yearOf=(mo:number)=>mo>=9?startYear:startYear+1;
 const from=iso(yearOf(m1),m1,Number(m[1])),to=iso(yearOf(m2),m2,Number(m[3]));
 return from&&to&&from<=to?{from,to}:null;
}

/** «8/1/27» o «01/10/2026» → AAAA-MM-DD. */
export function parseDate(text:string):string|null{
 const m=/(\d{1,2})\s*\/\s*(\d{1,2})\s*\/\s*(\d{4}|\d{2})/.exec(text);
 if(!m)return null;
 const y=m[3].length===2?2000+Number(m[3]):Number(m[3]);
 return iso(y,Number(m[2]),Number(m[1]));
}

/** «9-11», «15-18», «9:30-11». «*» (o texto libre) no da hora: la fija el profesorado. */
export function parseHours(text:string):{start?:number;end?:number}{
 const m=/^(\d{1,2})(?::(\d{2}))?\s*[-–]\s*(\d{1,2})(?::(\d{2}))?$/.exec(text.trim());
 if(!m)return {};
 const a=Number(m[1])+Number(m[2]??0)/60,b=Number(m[3])+Number(m[4]??0)/60;
 return a<b&&b<=24?{start:a,end:b}:{};
}

type Cell={y0:number;y1:number;tokens:LayoutToken[];text:string};
type Role='subject'|'date'|'group'|'hour'|'room';
type Column={x0:number;x1:number;role:Role};

const SECTION_RE=/^\d\s?º\s+(DOBLE\s+GRADO|EDUCACI[ÓO]N|GRADO)/i;
const NOTE_RE=/\*?\s*Horarios?\s+(publicados?|a\s+determinar)[^]*?profesorado\.?|Examen\s+oral\.?/gi;
const centerY=(t:LayoutToken)=>t.y+t.h*0.3;
const centerX=(t:LayoutToken)=>t.x+t.w/2;
const overlap=(a0:number,a1:number,b0:number,b1:number)=>Math.max(0,Math.min(a1,b1)-Math.max(a0,b0));

function clusterXs(xs:number[],tol=2):number[]{
 const out:number[][]=[];
 for(const x of [...xs].sort((a,b)=>a-b)){const g=out[out.length-1];if(g&&x-g[g.length-1]<=tol)g.push(x);else out.push([x]);}
 return out.map(g=>g.reduce((s,v)=>s+v,0)/g.length);
}

/** Columnas de una tabla a partir de los bordes verticales que cruzan una franja de y; los roles, de la cabecera. */
function columnsAt(page:PageLayout,yLo:number,yHi:number,header:LayoutToken[]|null,previous:Column[]|null):Column[]|null{
 const vs=page.rules.filter(r=>r.x1-r.x0<=3&&r.y0<=yHi&&r.y1>=yLo).map(r=>(r.x0+r.x1)/2);
 const xs=clusterXs(vs);
 if(xs.length<4||xs.length>7)return previous&&previous.length>=4?previous:null;
 const cols:Column[]=[];
 const names:Role[]=xs.length-1===4?['subject','date','hour','room']:['subject','date','group','hour','room'];
 for(let i=0;i<xs.length-1;i++){
  let role:Role|undefined=names[i];
  if(header){
   const h=header.find(t=>centerX(t)>xs[i]&&centerX(t)<xs[i+1]);
   if(h){
    const n=norm(h.text);
    role=n.startsWith('asignatura')?'subject':n==='dia'?'date':n==='grupo'?'group':n==='hora'?'hour':n.startsWith('aula')?'room':role;
   }
  }
  if(role)cols.push({x0:xs[i],x1:xs[i+1],role});
 }
 const roles=new Set(cols.map(c=>c.role));
 return roles.has('subject')&&roles.has('date')?cols:null;
}

/** Celdas de una columna: los filetes horizontales que cubren la columna la parten de arriba abajo. */
function cellsOf(page:PageLayout,col:Column,top:number,bottom:number):Cell[]{
 const width=col.x1-col.x0;
 const cuts=new Set<number>();
 const byY=new Map<number,{x0:number;x1:number}[]>();
 for(const r of page.rules){
  if(r.y1-r.y0>3)continue;
  const y=(r.y0+r.y1)/2;
  if(y>top+1||y<bottom-1)continue;
  const a=Math.max(r.x0,col.x0),b=Math.min(r.x1,col.x1);
  if(b<=a)continue;
  const key=Math.round(y*2)/2;
  const list=byY.get(key)??[];list.push({x0:a,x1:b});byY.set(key,list);
 }
 for(const [y,segs] of byY){
  const sorted=segs.sort((a,b)=>a.x0-b.x0);
  let covered=0,end=-Infinity;
  for(const s of sorted){const from=Math.max(s.x0,end);if(s.x1>from)covered+=s.x1-from;end=Math.max(end,s.x1);}
  if(covered>=width*0.55)cuts.add(y);
 }
 const ys=[...cuts].sort((a,b)=>b-a);
 // Los bordes de una misma línea de tabla pueden quedar a 1-2 pt unos de otros: se funden.
 const merged:number[]=[];
 for(const y of ys){if(merged.length&&merged[merged.length-1]-y<2.5)continue;merged.push(y);}
 const cells:Cell[]=[];
 for(let i=0;i+1<merged.length;i++){
  const y0=merged[i+1],y1=merged[i];
  if(y1-y0<3)continue;
  cells.push({y0,y1,tokens:[],text:''});
 }
 return cells;
}

function fillCells(cells:Cell[],tokens:LayoutToken[],col:Column):void{
 for(const t of tokens){
  const cx=centerX(t),cy=centerY(t);
  if(cx<col.x0||cx>=col.x1)continue;
  const c=cells.find(q=>cy>=q.y0&&cy<q.y1);
  if(c)c.tokens.push(t);
 }
 for(const c of cells){
  c.text=toLines(c.tokens).map(l=>l.text).join(' ').replace(/\s+/g,' ').trim();
 }
}

const GROUP_RE=/^\s*(?:\d\s?º\s*)?([A-F]|\d)\s*$/;
function groupLetters(tokens:LayoutToken[]):string[]{
 const out:string[]=[];
 for(const l of toLines(tokens)){
  // Un renglón puede traer varios grupos («1º C 1º D»).
  const parts=l.text.split(/(?=\d\s?º)/).map(s=>s.trim()).filter(Boolean);
  for(const p of parts){const m=GROUP_RE.exec(p);if(m&&!out.includes(m[1]))out.push(m[1]);}
 }
 return out;
}

export const MAX_ROWS=3000;
const NOISE_RE=/^\s*\*?\s*(horarios|primer\s+semestre|segundo\s+semestre|\(del\b|gp\s*:|gi\s*:|\d\s?º\s+.*(asignaturas|menci[oó]n)|convocatoria)/i;
const CONNECTOR=/(?:^|\s)(?:y|e|o|de|del|la|las|el|los|en|con|para|por|a|al|un|una|su|sus|que|desde|sobre|entre)$/i;
type Segment={name:string;a:number;b:number};
/** Marcas de examen oral y notas de pie dentro de la celda de la asignatura; el resto es el nombre. */
function subjectSegments(tokens:LayoutToken[]):{segments:Segment[];oral:boolean;marks:number[];tag:''|'GP'|'GI'}{
 let oral=false;
 const marks:number[]=[];
 const lines=toLines(tokens).map(l=>({y:l.y,h:Math.max(...l.tokens.map(t=>t.h),0),text:l.text}));
 const kept:typeof lines=[];
 for(const l of lines){
  let s=l.text.replace(NOTE_RE,' ');
  if(s!==l.text&&/examen\s+oral/i.test(l.text)){oral=true;marks.push(l.y);}
  if(/^\s*ORAL\s*\*?\s*$/.test(s)){oral=true;marks.push(l.y);continue;}
  if(/\(\s*oral\s*\)/i.test(s)){oral=true;marks.push(l.y);s=s.replace(/\(\s*oral\s*\)\s*\*?/gi,' ');}
  s=s.replace(/^\s*\*\s*|\s*\*\s*$/g,' ').replace(/\s+/g,' ').trim();
  if(s)kept.push({y:l.y,h:l.h,text:s});
 }
 // Varias asignaturas pueden compartir una celda: un renglón abre otra si empieza con mayúscula y el anterior está completo.
 const segs:{parts:string[];a:number;b:number}[]=[];
 for(const l of kept){
  const cur=segs[segs.length-1];
  const prev=cur?cur.parts[cur.parts.length-1]:'';
  const continues=cur&&(/^[a-záéíóúñü(\d)]/.test(l.text)||CONNECTOR.test(prev)||/[,:]$/.test(prev));
  if(continues){cur.parts.push(l.text);cur.a=Math.min(cur.a,l.y-1);cur.b=Math.max(cur.b,l.y+l.h);}
  else segs.push({parts:[l.text],a:l.y-1,b:l.y+l.h});
 }
 let tag:''|'GP'|'GI'='';
 const segments=segs.map(g=>{
  let name=g.parts.join(' ').replace(/\s+/g,' ').trim();
  const m=/\((GP|GI)\)\s*$/.exec(name);
  if(m){tag=m[1] as 'GP'|'GI';name=name.slice(0,m.index).trim();}
  return {name,a:g.a,b:g.b};
 });
 return {segments,oral,marks,tag};
}

type Block={top:number;bottom:number;section:string;sectionOwn:boolean};

/** Lee todas las páginas: portada, índice, convocatorias, secciones por curso y filas de examen. */
export function parseExamLayout(pages:PageLayout[]):ParsedExams{
 const result:ParsedExams={degreeText:'',academicYear:'',calls:{},rows:[],problems:[]};
 let startYear=0;
 // Portada e índice
 const first=pages[0]?toLines(pages[0].tokens):[];
 const ci=first.findIndex(l=>/^EX[ÁA]MENES\b/i.test(l.text));
 const cu=first.findIndex(l=>/^CURSO\s+\d{4}/i.test(l.text));
 if(ci>=0)result.degreeText=first.slice(ci,cu>ci?cu:ci+2).map(l=>l.text).join(' ').replace(/^EX[ÁA]MENES\s+/i,'').trim();
 if(cu>=0){
  const m=/CURSO\s+(\d{4})\s*[-–/]\s*(\d{2,4})/i.exec(first[cu].text);
  if(m){startYear=Number(m[1]);result.academicYear=`${m[1]}-${m[2].length===2?String(startYear).slice(0,2)+m[2]:m[2]}`;}
 }
 if(!startYear)result.problems.push('No se encuentra el curso académico en la portada («CURSO 2026-2027»).');
 const callOf=(t:string):ExamCallId|null=>{
  const n=norm(t);
  if(/convocatoria especial/.test(n))return 'special';
  if(/convocatoria extraordinaria/.test(n))return 'extra';
  if(/convocatoria ordinaria/.test(n))return /segundo semestre/.test(n)?'ord2':/primer semestre/.test(n)?'ord1':null;
  return null;
 };
 for(const pg of pages.slice(0,3)){
  for(const l of toLines(pg.tokens)){
   if(/^EX[ÁA]MENES/i.test(l.text))continue;
   const id=callOf(l.text);
   if(id&&startYear){const w=parseWindow(l.text,startYear);if(w&&!result.calls[id])result.calls[id]=w;}
  }
 }

 let call:ExamCallId|null=null,section='',year=0,lastCols:Column[]|null=null,lastSubject='';
 const seenNoRules=new Set<number>();
 pages.forEach((page,pageIndex)=>{
  const lines=toLines(page.tokens);
  if(lines.some(l=>/^ÍNDICE$/i.test(l.text)))return;
  // Título de convocatoria de la página
  const titleIdx=lines.findIndex(l=>/^EX[ÁA]MENES\s+CONVOCATORIA/i.test(l.text));
  if(titleIdx>=0){
   const near=lines.slice(titleIdx,titleIdx+4).map(l=>l.text).join(' ');
   const id=callOf(near);
   if(id){
    call=id;
    if(startYear&&!result.calls[id]){const w=parseWindow(near,startYear);if(w)result.calls[id]=w;}
   }else result.problems.push(`Página ${pageIndex+1}: no se reconoce la convocatoria («${lines[titleIdx].text}»).`);
  }
  // Bloques: una sección por título de curso; lo que queda sobre el primer título continúa la tabla anterior.
  const titles=lines.filter(l=>SECTION_RE.test(l.text)&&l.tokens.length<=4);
  const pageTop=Math.max(...page.tokens.map(t=>t.y+t.h),0)+2;
  const blocks:Block[]=[];
  const firstTitleY=titles.length?titles[0].y+12:0;
  const ruleYs=page.rules.filter(r=>r.y1-r.y0<=3).map(r=>(r.y0+r.y1)/2);
  const hasRulesAboveFirst=ruleYs.some(y=>y<pageTop&&y>(titles.length?titles[0].y+12:-1));
  if(hasRulesAboveFirst)blocks.push({top:pageTop,bottom:titles.length?titles[0].y+12:0,section,sectionOwn:false});
  titles.forEach((t,i)=>{
   blocks.push({top:t.y+12,bottom:i+1<titles.length?titles[i+1].y+12:0,section:t.text,sectionOwn:true});
  });
  for(const b of blocks){
   if(b.sectionOwn){
    section=b.section;
    year=Number((/^(\d)/.exec(b.section)??[])[1]??0);
   }
   if(!call){result.problems.push(`Página ${pageIndex+1}: hay tablas antes de indicar la convocatoria.`);return;}
   const inBlock=page.tokens.filter(t=>t.y<b.top&&t.y>=b.bottom-1);
   const headerTokens=inBlock.filter(t=>/^Asignatura$/i.test(t.text));
   const header=headerTokens.length?headerTokens.sort((a,c)=>c.y-a.y)[0]:null;
   const headerRow=header?inBlock.filter(t=>Math.abs(t.y-header.y)<=3):null;
   const yLo=header?header.y-2:b.bottom,yHi=header?header.y+header.h:b.top;
   const cols=columnsAt(page,yLo,yHi,headerRow,header?null:lastCols);
   if(!cols){
    const hasDates=inBlock.some(q=>parseDate(q.text));
    if(hasDates&&!seenNoRules.has(pageIndex)){seenNoRules.add(pageIndex);result.problems.push(`Página ${pageIndex+1}: no se reconocen los bordes de la tabla.`);}
    continue;
   }
   lastCols=cols;
   // Primera fila de datos: bajo el borde que cierra la cabecera.
   let dataTop=b.top;
   if(header){
    const below=ruleYs.filter(y=>y<header.y&&y>header.y-25&&y>=b.bottom-1);
    dataTop=below.length?Math.max(...below):header.y-8;
   }
   const cells=new Map<Role,Cell[]>();
   for(const c of cols){
    const cs=cellsOf(page,c,dataTop+1,b.bottom);
    fillCells(cs,inBlock,c);
    cells.set(c.role,[...(cells.get(c.role)??[]),...cs]);
   }
   const col=(r:Role)=>cols.find(c=>c.role===r);
   const dateCells=(cells.get('date')??[]).filter(c=>parseDate(c.text));
   const subjects=(cells.get('subject')??[]).filter(c=>c.text);
   const hours=(cells.get('hour')??[]).filter(c=>c.text);
   const rooms=(cells.get('room')??[]).filter(c=>c.text);
   const groupCol=col('group');
   const groupTokens=groupCol?inBlock.filter(t=>centerX(t)>=groupCol.x0&&centerX(t)<groupCol.x1&&t.y<dataTop+1):[];
   for(const d of dateCells){
    const dateText=d.text;
    const date=parseDate(dateText);
    const subs=subjects.filter(s=>overlap(s.y0,s.y1,d.y0,d.y1)>2);
    if(subs.length===0){
     result.problems.push(`Página ${pageIndex+1}: la fecha ${dateText} no tiene asignatura.`);
     continue;
    }
    for(const s of subs){
     const r0=Math.max(s.y0,d.y0),r1=Math.min(s.y1,d.y1);
     const inRange=(t:LayoutToken)=>centerY(t)>=r0&&centerY(t)<r1;
     // La celda abarca más de una fecha (p. ej. la asignatura y su examen oral): el nombre es de toda la celda y «oral» lo marca lo que cae en esta fecha.
     const multi=subs.length===1&&overlap(s.y0,s.y1,r0,r1)<s.y1-s.y0-2;
     const whole=subjectSegments(s.tokens);
     const dist=(y:number,c:Cell)=>y>=c.y0&&y<c.y1?0:Math.min(Math.abs(y-c.y0),Math.abs(y-c.y1));
     const ofS=dateCells.filter(c=>overlap(s.y0,s.y1,c.y0,c.y1)>2);
     const oralHere=multi?whole.marks.some(y=>[...ofS].sort((p,q)=>dist(y,p)-dist(y,q))[0]===d):whole.oral;
     const mine={oral:oralHere};
     let names=multi?[{name:whole.segments.map(g=>g.name).join(' '),a:r0,b:r1}]:whole.segments;
     if(names.length===0||names.every(g=>!g.name)){
      if(!lastSubject){result.problems.push(`Página ${pageIndex+1}: fila del ${dateText} sin nombre de asignatura.`);continue;}
      names=[{name:lastSubject,a:r0,b:r1}];
     }
     const several=names.length>1;
     const gts=groupTokens.filter(inRange);
     const pickCell=(list:Cell[],y0:number,y1:number)=>{
      const best=[...list].sort((p,q)=>overlap(q.y0,q.y1,y0,y1)-overlap(p.y0,p.y1,y0,y1))[0];
      return best&&overlap(best.y0,best.y1,y0,y1)>0.5?best:null;
     };
     const pickText=(list:Cell[],y0:number,y1:number,nearest:boolean)=>{
      const c=pickCell(list,y0,y1);
      if(!c)return '';
      const ls=toLines(c.tokens);
      if(ls.length<=1)return c.text;
      if(!nearest)return ls.every(l=>/^[A-Za-z]?\d+(\.\d+)?$/.test(l.text))?ls.map(l=>l.text).join(', '):ls.map(l=>l.text).join(' ');
      const mid=(y0+y1)/2;
      return [...ls].sort((p,q)=>Math.abs(p.y+4-mid)-Math.abs(q.y+4-mid))[0].text;
     };
     for(const seg of names){
      lastSubject=seg.name;
      const a=several?Math.max(seg.a,r0):r0,b=several?Math.min(seg.b,r1):r1;
      const base={call:call as ExamCallId,section,year,subject:seg.name,tag:whole.tag,date,dateText,oral:mine.oral,page:pageIndex+1};
      const mineGroups=gts.filter(g=>!several||(centerY(g)>=a-1&&centerY(g)<b+1));
      const letters=groupLetters(several&&mineGroups.length?mineGroups:gts);
      const hCells=hours.filter(h=>overlap(h.y0,h.y1,r0,r1)>1),rCells=rooms.filter(h=>overlap(h.y0,h.y1,r0,r1)>1);
      if(letters.length>0&&(hCells.length>1||rCells.length>1)){
       // Cada grupo con su hora y su aula.
       const per:{key:string;groups:string[];hour:string;room:string}[]=[];
       for(const l of toLines(gts)){
        const g=groupLetters(l.tokens);if(!g.length)continue;
        const yc=l.y+4;
        const hour=pickText(hCells,yc-5,yc+5,false)||pickText(hCells,r0,r1,false),room=pickText(rCells,yc-5,yc+5,false)||pickText(rCells,r0,r1,false);
        const key=hour+'|'+room;
        const hit=per.find(q=>q.key===key);
        if(hit)hit.groups.push(...g);else per.push({key,groups:[...g],hour,room});
       }
       for(const p of per)result.rows.push({...base,groups:p.groups,hourText:p.hour,room:p.room,...parseHours(p.hour)});
      }else{
       const hour=pickText(hCells,a,b,several),room=pickText(rCells,a,b,several);
       result.rows.push({...base,groups:letters,hourText:hour,room,...parseHours(hour)});
      }
     }
    }
   }
   // Asignaturas cuya celda se cortó al cambiar de página: su fecha está en la página anterior.
   const orphans=subjects.filter(s=>!dateCells.some(d=>overlap(s.y0,s.y1,d.y0,d.y1)>2));
   for(const s of orphans){
    if(NOISE_RE.test(s.text))continue;
    const segs=subjectSegments(s.tokens);
    const prev=result.rows[result.rows.length-1];
    if(!b.sectionOwn&&prev&&prev.call===call&&prev.section===section&&segs.segments.length>0){
     for(const seg of segs.segments){
      const pick=(list:Cell[])=>{const c=[...list].sort((p,q)=>overlap(q.y0,q.y1,seg.a,seg.b)-overlap(p.y0,p.y1,seg.a,seg.b))[0];return c&&overlap(c.y0,c.y1,seg.a,seg.b)>0.5?c.text:'';};
      const hour=pick(hours)||prev.hourText,room=pick(rooms)||prev.room;
      result.rows.push({call:call as ExamCallId,section,year,subject:seg.name,tag:segs.tag,groups:[],date:prev.date,dateText:prev.dateText,hourText:hour,room,...parseHours(hour),oral:false,page:pageIndex+1,review:'Continúa de la página anterior: compruebe la fecha, la hora y el aula.'});
     }
    }else result.problems.push(`Página ${pageIndex+1}: «${s.text.slice(0,60)}» no tiene fecha en la tabla.`);
   }
  }
 });
 if(result.rows.length>MAX_ROWS){result.problems.push(`El PDF produce más de ${MAX_ROWS} exámenes; se ignoran los sobrantes.`);result.rows.length=MAX_ROWS;}
 if(result.rows.length===0)result.problems.push('No se ha encontrado ningún examen en el PDF. Compruebe que es el calendario de exámenes de la Facultad.');
 return result;
}
