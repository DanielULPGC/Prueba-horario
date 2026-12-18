import type {AppState} from '../types/schedule';
import {isMissingName} from './missingName';

/** Listado oficial «Profesorado por grupo-asignatura» de la ULPGC. */
const norm=(v:unknown)=>String(v??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

function headerRow(rows:unknown[][]):number{
  return rows.slice(0,15).findIndex(r=>{const h=r.map(norm);return ['cod grupo','desc grupo','apellido1','nombre'].every(x=>h.includes(x));});
}
export const isUlpgcTeaching=(rows:unknown[][])=>headerRow(rows)>=0;

const PARTICLES=new Set(['de','del','la','las','los','y','e']);
export function personName(parts:unknown[]):string{
  return parts.map(v=>String(v??'').trim()).filter(v=>v&&v.toUpperCase()!=='NULL').join(' ')
    .toLocaleLowerCase('es').split(/\s+/)
    .map((word,i)=>i&&PARTICLES.has(word)?word:word.replace(/(^|[-'’])(\p{L})/gu,(_,sep,letter)=>sep+letter.toLocaleUpperCase('es')))
    .join(' ');
}

export const degreeKey=(v:string)=>norm(v).split(' ').filter(w=>!['grado','en','de','la','y','universitario'].includes(w)).join(' ');

/** Convierte el listado en filas «oferta_id · docente», comparando por código de asignatura. */
export function ulpgcTeachingRows(state:AppState,rows:unknown[][],warnings:string[]):unknown[][]{
  const at=headerRow(rows),header=rows[at].map(norm);
  const code=header.indexOf('asignatura'),title=header.lastIndexOf('asignatura');
  const col=(name:string)=>header.indexOf(name);
  const meta=rows.slice(0,at).flat().map(v=>String(v??''));
  const value=(label:RegExp)=>meta.map(v=>v.match(label)?.[1]?.trim()).find(Boolean)??'';
  const year=value(/a[ñn]o acad[ée]mico\s*:\s*(\d{4})/i),degreeName=value(/titulaci[óo]n\s*:\s*(.+)/i);
  if(year&&!state.config.academicYear.startsWith(year))throw Error(`El listado es del curso ${year}-${Number(year)+1} y la aplicación está en ${state.config.academicYear}.`);
  const degree=state.degrees.find(d=>[d.name,d.shortName].some(n=>degreeKey(n)===degreeKey(degreeName)));
  if(!degree)throw Error(`No reconozco la titulación del listado («${degreeName||'sin indicar'}»).`);

  type Found={title:string;people:Map<string,number>;groups:Map<string,Map<string,number>>};
  const subjects=new Map<string,Found>(),letters=new Map<string,string>();
  let current='',group='';
  for(const r of rows.slice(at+1)){
    const newCode=String(r[code]??'').trim();
    if(newCode){current=newCode;group='';if(!subjects.has(current))subjects.set(current,{title:String(r[title]??'').trim(),people:new Map(),groups:new Map()});}
    group=String(r[col('desc grupo')]??'').trim()||group;
    // «Pr. Aulas 02.01 (E)» y «Teoría IN02-DG01» pertenecen al grupo de clase 2.
    const number=Number(group.match(/\b(?:IN|PR)(\d+)-DG/i)?.[1]??group.match(/\s(\d+)/)?.[1]??0);
    const letter=group.match(/\(([A-Z])\)/i)?.[1]?.toUpperCase();
    if(number&&letter)letters.set(letter,String(number));
    const person=personName([r[col('nombre')],r[col('apellido1')],r[col('apellido2')]]);
    const subject=subjects.get(current);
    if(isMissingName(person)||!subject)continue;
    const credits=Number(String(r[col('creditos')]??'').replace(',','.'))||0;
    subject.people.set(person,(subject.people.get(person)??0)+credits);
    if(credits<=0)continue;
    const members=subject.groups.get(String(number))??new Map<string,number>();
    members.set(person,(members.get(person)??0)+credits);
    subject.groups.set(String(number),members);
  }

  // Número de grupo de cada curso: el que indica el propio listado; con grupos A y B, 01 y 02.
  const codes=[...new Set(state.courses.filter(c=>c.degreeId===degree.id).map(c=>c.groupCode??''))].sort();
  if(!letters.size&&codes.join('')==='AB')codes.forEach((letter,i)=>letters.set(letter,String(i+1)));
  const groupOf=(courseId:string)=>letters.get(state.courses.find(c=>c.id===courseId)?.groupCode??'');

  const out:unknown[][]=[['oferta_id','docente']],missing:string[]=[],zero:string[]=[],unmatched:string[]=[];
  for(const [subjectCode,subject] of subjects){
    const offers=state.subjects.filter(s=>s.degreeId===degree.id&&s.code===subjectCode);
    if(!offers.length){missing.push(`${subjectCode} ${subject.title}`);continue;}
    const oneCourse=new Set(offers.map(o=>o.courseId)).size===1;
    const sameTeam=new Set([...subject.groups.values()].map(m=>JSON.stringify([...m.keys()].sort()))).size<=1;
    for(const offer of offers){
      const found=oneCourse||sameTeam?[...subject.groups.values()]:[subject.groups.get(groupOf(offer.courseId)??'')].filter(m=>m!==undefined);
      if(!found.length){
        if(subject.groups.size)unmatched.push(`${subject.title} (${state.courses.find(c=>c.id===offer.courseId)?.groupCode??offer.courseId})`);
        continue;
      }
      const total=new Map<string,number>();
      for(const members of found)for(const [person,credits] of members)total.set(person,(total.get(person)??0)+credits);
      for(const [person] of [...total].sort((a,b)=>b[1]-a[1]))out.push([offer.id,person]);
    }
    for(const [person,credits] of subject.people)if(credits<=0)zero.push(`${person} (${subject.title})`);
  }
  if(missing.length)warnings.push(`Sin horario en la aplicación, no se importan: ${missing.join('; ')}.`);
  if(unmatched.length)warnings.push(`El listado no indica profesorado para estos grupos; asígnelo a mano: ${unmatched.join('; ')}.`);
  if(zero.length)warnings.push(`Figuran con 0 créditos y no se incorporan (añádalos a mano si procede): ${zero.join('; ')}.`);
  return out;
}
