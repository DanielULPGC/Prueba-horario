import type {AppState,SemesterId} from '../types/schedule';
import type {TeacherTable} from './teacherImport';
import {degreeKey,personName} from './ulpgcTeaching';
import {isMissingName} from './missingName';

/**
 * Documento Word «Equipo docente» de la FCEDU: una tabla de datos del grupo (titulación, grupo,
 * curso académico) y una tabla por semestre con «Asignatura · Créditos ECTS · Semestre · Profesorado».
 * La asignatura figura como «código  NOMBRE» y el profesorado como «Apellidos, Nombre» seguido del correo.
 * Se convierte en filas «oferta_id · docente»; el código de asignatura decide, nunca el nombre.
 */
const norm=(v:unknown)=>String(v??'').normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
const fileOf=(t:TeacherTable)=>t.name.split(' · ')[0];

// Encabezados que Word admite con variantes: «Profesorado», «Profesorado/a», «Docentes», «Equipo docente»…
const isSubjectCol=(x:string)=>/^(asignatura|materia)/.test(x);
const isTeacherCol=(x:string)=>/^(profesorado|profesores?|docentes|equipo docente)( (a|as|es))?$/.test(x);
const isSemesterCol=(x:string)=>/^semestre/.test(x);
const isCodeCol=(x:string)=>/^(cod|codigo)( (de )?(la )?asignatura)?$/.test(x);
const EMAIL=/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

/** Tabla «Asignatura · Profesorado» (con o sin créditos y semestre). La plantilla de equipos, con «oferta_id», es otra cosa. */
export function isEquipoDocenteTable(rows:unknown[][]):boolean{
  const h=(rows[0]??[]).map(norm);
  return !h.includes('oferta id')&&h.some(isSubjectCol)&&h.some(isTeacherCol);
}

/** Personas de una celda de profesorado: separadas por barra, punto y coma o párrafo; sin correos ni funciones entre paréntesis. */
export function peopleOfCell(text:string):string[]{
  return text.split(/\s*(?:\/|;|\|)\s*/)
    .map(v=>v.replace(EMAIL,' ').replace(/\s*\((?:coord|resp|tutor|prof)[^)]*\)/gi,'').replace(/[\s·,;:\-–—]+$/,'').replace(/^[\s·,;:\-–—]+/,'').replace(/\s+/g,' ').trim())
    .filter(v=>v&&!isMissingName(v));
}

/** Valor que sigue a una etiqueta («Titulación», «Grupo»…) en las tablas de datos del documento. */
function labelled(tables:TeacherTable[],label:string):string{
  for(const t of tables)for(const row of t.rows)for(let i=0;i<row.length-1;i++)
    if(norm(row[i])===label&&String(row[i+1]??'').trim())return String(row[i+1]).trim();
  return '';
}

function semesterOf(v:string):SemesterId|''{
  const n=norm(v);
  return /^(s ?1|1\w{0,2}|primer\w*)( semestre| sem)?$/.test(n)?'S1':/^(s ?2|2\w{0,2}|segundo)( semestre| sem)?$/.test(n)?'S2':'';
}

/**
 * Sustituye, por cada documento reconocido, sus tablas por una sola de «oferta_id · docente».
 * Las demás tablas se devuelven tal cual. Los correos electrónicos no se guardan.
 */
export function expandEquipoDocente(state:AppState,tables:TeacherTable[],warnings:string[]):TeacherTable[]{
  const files=[...new Set(tables.filter(t=>isEquipoDocenteTable(t.rows)).map(fileOf))];
  if(!files.length)return tables;
  const out:TeacherTable[]=tables.filter(t=>!files.includes(fileOf(t)));
  for(const file of files){
    const own=tables.filter(t=>fileOf(t)===file);
    const teaching=own.filter(t=>isEquipoDocenteTable(t.rows)),context=own.filter(t=>!isEquipoDocenteTable(t.rows));
    const year=labelled(context,'curso academico').match(/\d{4}/)?.[0];
    if(year&&!state.config.academicYear.startsWith(year))
      throw Error(`${file}: el documento es del curso ${labelled(context,'curso academico')} y la aplicación está en ${state.config.academicYear}.`);
    const degreeName=labelled(context,'titulacion');
    const degree=state.degrees.find(d=>[d.name,d.shortName].some(n=>degreeKey(n)===degreeKey(degreeName)));
    if(!degree)throw Error(`${file}: no reconozco la titulación del documento («${degreeName||'sin indicar'}»). Debe figurar en una tabla con «Titulación».`);
    const groupText=labelled(context,'grupo');
    const yearNumber=Number(groupText.match(/(\d)\s*\.?\s*[º°o]/i)?.[1]??0);
    const groupNumber=Number(groupText.match(/grupo\s+te[oó]rico\s+(\d+)/i)?.[1]??groupText.match(/\b(\d{2})\b/)?.[1]??0);
    const letters=[...new Set(state.courses.filter(c=>c.degreeId===degree.id).map(c=>c.groupCode??''))].sort();
    // «2.º C», «2º-D» o «Grupo E»: la letra manda; «01», «02» o «grupo teórico 2» solo valen donde los grupos son A y B.
    const explicit=groupText.match(/\d\s*\.?\s*[º°o]\.?\s*[-–]?\s*([A-Za-z])\b/)?.[1]??groupText.match(/\bgrupo\s+([A-Za-z])\b/i)?.[1];
    const byLetter=explicit?letters.find(l=>l.toLowerCase()===explicit.toLowerCase()):undefined;
    const letter=byLetter??(letters.join('')==='AB'&&groupNumber>=1&&groupNumber<=2?letters[groupNumber-1]:undefined);

    const rows:unknown[][]=[['oferta_id','docente']];
    const missing:string[]=[],ambiguous:string[]=[],noTeacher:string[]=[];
    for(const table of teaching){
      const h=table.rows[0].map(norm),cSubject=h.findIndex(isSubjectCol),cSem=h.findIndex(isSemesterCol),cTeachers=h.findIndex(isTeacherCol),cCode=h.findIndex(isCodeCol);
      for(const r of table.rows.slice(1)){
        const cellText=String(r[cSubject]??'').trim();
        // El código va delante del nombre o, en otros documentos, en una columna propia.
        const code=cellText.match(/^(\d{4,6})\b/)?.[1]??(cCode>=0?String(r[cCode]??'').match(/\b(\d{4,6})\b/)?.[1]:undefined);
        if(!cellText)continue;
        if(!code){warnings.push(`${table.name}: «${cellText.slice(0,60)}» no lleva el código de asignatura y se omite.`);continue;}
        const label=`${code} ${(cellText.startsWith(code)?cellText.slice(code.length):cellText).trim()}`.slice(0,90);
        const sem=cSem>=0?semesterOf(String(r[cSem]??'')):'';
        let offers=state.subjects.filter(s=>s.degreeId===degree.id&&s.code===code);
        if(!offers.length){missing.push(label);continue;}
        if(sem&&offers.some(o=>o.semesterId===sem))offers=offers.filter(o=>o.semesterId===sem);
        const coursesOf=()=>new Set(offers.map(o=>o.courseId)).size;
        if(coursesOf()>1&&yearNumber)offers=offers.filter(o=>state.courses.find(c=>c.id===o.courseId)?.yearNumber===yearNumber);
        if(coursesOf()>1&&letter)offers=offers.filter(o=>state.courses.find(c=>c.id===o.courseId)?.groupCode===letter);
        if(!offers.length){missing.push(label);continue;}
        if(coursesOf()>1){ambiguous.push(label);continue;}
        const people=peopleOfCell(String(r[cTeachers]??''))
          .map(v=>{const [surnames,...given]=v.split(',');return personName(given.length?[given.join(','),surnames]:[surnames]);})
          .filter(v=>!isMissingName(v));
        if(!people.length){noTeacher.push(label);continue;}
        for(const offer of offers)for(const person of new Set(people))rows.push([offer.id,person]);
      }
    }
    if(missing.length)warnings.push(`${file}: sin horario en la aplicación para esa titulación, curso o semestre; no se importan: ${missing.join('; ')}.`);
    if(ambiguous.length)warnings.push(`${file}: no se puede decidir el grupo de clase (${groupText||'sin indicar'}); asígnelo a mano: ${ambiguous.join('; ')}.`);
    if(noTeacher.length)warnings.push(`${file}: sin profesorado en el documento: ${noTeacher.join('; ')}.`);
    out.push({name:`${file} · Equipo docente`,rows});
  }
  return out;
}
