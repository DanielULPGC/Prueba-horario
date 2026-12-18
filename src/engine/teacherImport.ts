import type {AppState,SemesterId,AvailabilityStatus,Professor,Subject,SessionKind} from '../types/schedule';
import {validateState} from './stateValidation';
import {teacherProfile} from './teacherPlanning';
import {detectConflicts} from './conflictDetector';
import {semesterScopeErrors} from './semesterScope';
import {teamOf} from './teachingTeam';
import {isUlpgcTeaching,ulpgcTeachingRows} from './ulpgcTeaching';
import {expandEquipoDocente} from './equipoDocenteWord';
import {isMissingName} from './missingName';

/** Plantilla principal: una fila por asignatura y persona. */
export const TEAM_HEADERS=['oferta_id','codigo_asignatura','asignatura','grupo','semestre','docente','rol','modalidad','departamento'] as const;
/** Formato avanzado (compatible con versiones anteriores). */
export const TEACHER_HEADERS={teachers:['curso_academico','docente_id','nombre','departamento','max_horas_semana'],assignments:['curso_academico','docente_id','oferta_id','codigo_asignatura','grupo_id','semestre'],availability:['curso_academico','docente_id','dia','franja_id','disponibilidad']} as const;
export type TeacherTable={name:string;rows:unknown[][]};

const MAX_BYTES=1024*1024,MAX_ROWS=3000;

/** Excel en español guarda a menudo los CSV en Windows-1252; se admite además de UTF-8. */
export function decodeCsv(buffer:ArrayBuffer):string{
  try{return new TextDecoder('utf-8',{fatal:true}).decode(buffer);}
  catch{return new TextDecoder('windows-1252').decode(buffer);}
}

function detectDelimiter(line:string):string{
  let quoted=false;const count:Record<string,number>={';':0,',':0,'\t':0};
  for(const c of line){if(c==='"')quoted=!quoted;else if(!quoted&&c in count)count[c]++;}
  return count['\t']>count[';']&&count['\t']>count[',']?'\t':count[',']>count[';']?',':';';
}

export function parseTeacherCsv(raw:string):unknown[][]{
  if(raw.length>MAX_BYTES)throw Error('CSV superior a 1 MiB.');
  const lines=raw.replace(/^﻿/,'').split(/\r\n|\n|\r/);
  while(lines.at(-1)==='')lines.pop();
  let delimiter='';
  if(/^sep=[;,\t]$/i.test(lines[0]??''))delimiter=lines.shift()!.slice(4);
  if(lines.length>MAX_ROWS+1)throw Error('Más de 3000 filas.');
  delimiter||=detectDelimiter(lines[0]??'');
  return lines.map((line,i)=>{
    const row:string[]=[];let field='',quoted=false,closed=false;
    const push=()=>{row.push(field);field='';closed=false;};
    for(let j=0;j<line.length;j++){
      const c=line[j];
      if(quoted){if(c==='"'){if(line[j+1]==='"'){field+='"';j++;}else{quoted=false;closed=true;}}else field+=c;}
      else if(c===delimiter)push();
      else if(closed)throw Error(`Fila ${i+1}: texto tras comillas.`);
      else if(c==='"'){if(field)throw Error(`Fila ${i+1}: comillas inesperadas.`);quoted=true;}
      else field+=c;
    }
    if(quoted)throw Error(`Fila ${i+1}: comillas sin cerrar o campo multilínea.`);
    push();return row;
  });
}

const norm=(v:string)=>v.normalize('NFD').replace(/[̀-ͯ]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();

function cell(v:unknown):string{
  if(v===null||v===undefined)return '';
  if(typeof v!=='string'&&typeof v!=='number')throw Error('Hay una celda que no es texto ni número (fecha o verdadero/falso).');
  const s=String(v).replace(/[\t\r\n]+/g,' ').trim();
  if(s.length>250||/[\x00-\x1f\x7f]/.test(s))throw Error('Campo demasiado largo o con caracteres de control.');
  return s;
}

type Column='curso_academico'|'docente_id'|'oferta_id'|'docente'|'codigo'|'asignatura'|'grupo'|'semestre'|'rol'|'modalidad'|'departamento'|'horas'|'dia'|'franja'|'disponibilidad';
const ALIASES:Record<Column,string[]>={
  curso_academico:['curso academico','ano academico'],
  docente_id:['docente id','id docente'],
  oferta_id:['oferta id','id oferta'],
  docente:['docente','profesor','profesora','profesorado','nombre docente','nombre','nombre y apellidos'],
  codigo:['codigo asignatura','codigo','cod'],
  asignatura:['asignatura','materia'],
  grupo:['grupo id','grupo','curso'],
  semestre:['semestre','cuatrimestre','sem'],
  rol:['rol','funcion'],
  modalidad:['modalidad','tipo de docencia'],
  departamento:['departamento','area'],
  horas:['max horas semana','max horas','horas max'],
  dia:['dia'],
  franja:['franja id','franja'],
  disponibilidad:['disponibilidad'],
};
const columnFor=(header:string)=>(Object.keys(ALIASES) as Column[]).find(k=>ALIASES[k].includes(norm(header)));

type Kind='teachers'|'availability'|'team';
type Record_={kind:Kind;value:Partial<Record<Column,string>>;at:string};

function readTables(tables:TeacherTable[],warnings:string[],errors:string[]):Record_[]{
  if(!tables.length||tables.length>20||tables.reduce((n,t)=>n+t.rows.length,0)>MAX_ROWS+20)throw Error('Número de hojas o filas fuera de límite.');
  const out:Record_[]=[];let recognised=0;
  for(const table of tables){
    if(!table.rows.some(r=>r.some(v=>String(v??'').trim())))continue;
    const header=table.rows[0].map(v=>String(v??'').trim());
    const columns=header.map(columnFor);
    const has=(c:Column)=>columns.includes(c);
    const kind:Kind|undefined=has('disponibilidad')?'availability'
      :has('docente')||has('docente_id')?(has('oferta_id')||has('codigo')||has('asignatura')?'team':'teachers'):undefined;
    if(!kind){warnings.push(`${table.name}: hoja ignorada (no tiene columnas de docentes).`);continue;}
    const repeated=columns.filter((c,i)=>c&&columns.indexOf(c)!==i);
    if(repeated.length)throw Error(`${table.name}: columnas repetidas (${[...new Set(repeated)].join(', ')}).`);
    recognised++;
    table.rows.slice(1).forEach((raw,i)=>{
      const at=`${table.name}, fila ${i+2}`;
      try{
        const value:Partial<Record<Column,string>>={};
        columns.forEach((c,j)=>{if(c)value[c]=cell(raw[j]);});
        if(Object.values(value).some(Boolean))out.push({kind,value,at});
      }catch(e){errors.push(`${at}: ${e instanceof Error?e.message:String(e)}`);}
    });
  }
  if(!recognised)throw Error('No se reconoce ninguna columna. Use la plantilla descargada desde esta pantalla: necesita al menos «docente» y «oferta_id» (o código, grupo y semestre).');
  return out;
}

function parseSemester(value:string):SemesterId|''{
  const n=norm(value);
  if(!n)return '';
  if(/^(s ?1|1|1 ?er|1 o|primer|primero|primer semestre|1 semestre|1 er semestre)$/.test(n))return 'S1';
  if(/^(s ?2|2|2 o|segundo|segundo semestre|2 semestre)$/.test(n))return 'S2';
  throw Error(`Semestre no reconocido: «${value}» (use S1 o S2).`);
}

const compact=(v:string)=>norm(v).replace(/ /g,'').replace(/(\d)o(?=[a-z])/,'$1');

function findOffer(state:AppState,v:Partial<Record<Column,string>>):Subject{
  const sem=parseSemester(v.semestre??''),group=v.grupo??'';
  const groupMatches=(s:Subject)=>{
    const c=state.courses.find(x=>x.id===s.courseId);
    if(!c)return false;
    return [c.id,c.fullTitle,c.label].some(x=>norm(x)===norm(group))||compact(`${c.yearNumber}${c.groupCode??''}`)===compact(group);
  };
  let found=state.subjects;
  if(v.oferta_id){
    found=found.filter(s=>s.id===v.oferta_id);
    if(!found.length)throw Error(`No existe la asignatura con oferta_id «${v.oferta_id}».`);
    if(v.codigo&&found[0].code&&found[0].code!==v.codigo)throw Error('El código no corresponde a ese oferta_id.');
    if(sem&&found[0].semesterId!==sem)throw Error(`Esa asignatura es de ${found[0].semesterId}, no de ${sem}.`);
    if(group&&!groupMatches(found[0]))throw Error('El grupo no corresponde a ese oferta_id.');
    return found[0];
  }
  if(!v.codigo&&!v.asignatura)throw Error('Falta la asignatura (oferta_id, código o nombre).');
  if(v.codigo)found=found.filter(s=>s.code===v.codigo);
  else found=found.filter(s=>norm(s.name)===norm(v.asignatura!));
  if(sem)found=found.filter(s=>s.semesterId===sem);
  if(group)found=found.filter(groupMatches);
  if(found.length===1)return found[0];
  if(!found.length)throw Error(`Asignatura no encontrada: «${v.codigo||v.asignatura}»${group?` en el grupo «${group}»`:''}.`);
  const options=found.slice(0,4).map(s=>`${state.courses.find(c=>c.id===s.courseId)?.fullTitle??s.courseId} (${s.semesterId})`).join('; ');
  throw Error(`Hay ${found.length} asignaturas posibles (${options}${found.length>4?'…':''}). Indique grupo y semestre, o use oferta_id.`);
}

const yearStart=(v:string)=>v.match(/\d{4}/)?.[0];
const linkKey=(s:Subject)=>s.sharedOfferKey?`${s.semesterId}|${s.sharedOfferKey}`:s.id;

export type TeacherImportPreview={
  base:AppState;candidate:AppState;errors:string[];warnings:string[];
  newTeachers:number;newTeacherNames:string[];newAvailability:number;
  assignments:{offerId:string;teachers:string[];name:string;semester:SemesterId;group:string;sessions:number}[];
  changedSessions:number;rows:number;
  /** Asignaturas del fichero cuya celda de docente está vacía o es un marcador («Por asignar»): se dejan como están. */
  withoutTeacher:string[];
};

type Pending={offers:Subject[];members:string[];coordinator?:string;kinds:Map<SessionKind,Set<string>>};

/**
 * Importación aditiva: añade docentes, equipos y disponibilidad sin sustituir lo ya registrado.
 * Las filas con error se omiten y se informan; el resto puede aplicarse.
 */
export function previewTeacherImport(base:AppState,tables:TeacherTable[],semesterScope?:SemesterId):TeacherImportPreview{
  const p:TeacherImportPreview={base,candidate:base,errors:[],warnings:[],newTeachers:0,newTeacherNames:[],newAvailability:0,assignments:[],changedSessions:0,rows:0,withoutTeacher:[]};
  try{
    if(semesterScope!==undefined&&semesterScope!=='S1'&&semesterScope!=='S2')throw Error('Ámbito semestral inválido.');
    const check=validateState(base);if(!check.valid)throw Error(check.error);
    const expanded=expandEquipoDocente(base,tables,p.warnings).map(t=>isUlpgcTeaching(t.rows)?{name:t.name,rows:ulpgcTeachingRows(base,t.rows,p.warnings)}:t);
    const records=readTables(expanded,p.warnings,p.errors);
    // Las filas sin nombre de docente no cuentan ni dan error: la asignatura se queda como está.
    p.rows=records.filter(r=>r.kind!=='team'||!isMissingName(r.value.docente??'')||r.value.docente_id).length;
    if(!p.rows&&!p.errors.length)p.warnings.push('El fichero no contiene ningún nombre de docente: no hay nada que importar. Las asignaturas sin docente pueden quedar vacías y completarse después.');

    const teachers=new Map<string,Professor>(base.professors.map(t=>[t.id,{...t,availability:{...t.availability}}]));
    const created=new Set<string>(),touched=new Set<string>(),pending=new Map<string,Pending>();
    const name=(id:string)=>teachers.get(id)?.name??id;

    const newId=(label:string)=>{
      const stem='doc-'+(norm(label).replace(/ /g,'-').slice(0,60)||'sin-nombre');
      let id=stem,i=2;while(teachers.has(id))id=`${stem}-${i++}`;return id;
    };
    const resolve=(id:string,label:string,department:string,hours:number):string=>{
      if(id){
        const old=teachers.get(id);
        if(old){if(label&&norm(old.name)!==norm(label))throw Error(`El identificador «${id}» ya corresponde a ${old.name}.`);return id;}
        if(!label)throw Error(`Docente inexistente: «${id}».`);
      }else{
        if(teachers.has(label))return label;
        const same=[...teachers.values()].filter(t=>norm(t.name)===norm(label));
        if(same.length>1)throw Error(`Hay varios docentes llamados «${label}»; use docente_id.`);
        if(same.length)return same[0].id;
      }
      if(!/\p{L}/u.test(label))throw Error(`Nombre de docente no válido: «${label}».`);
      const valid=/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(id)&&!['constructor','prototype'].includes(id);
      const key=valid?id:newId(label);
      teachers.set(key,{id:key,name:label,department:department||'Sin registrar',maxWeeklyHours:hours,availability:{}});
      created.add(key);
      return key;
    };
    const parseHours=(v:string)=>{
      if(!v)return 0;
      const n=Number(v.replace(',','.'));
      if(!/^\d+(?:[.,]\d+)?$/.test(v)||n>168)throw Error('Máximo de horas semanales no válido (0–168).');
      return n;
    };

    for(const kind of ['teachers','availability','team'] as const)for(const record of records.filter(r=>r.kind===kind))try{
      const v=record.value;
      if(v.curso_academico&&yearStart(v.curso_academico)!==yearStart(base.config.academicYear))throw Error(`Curso académico distinto de ${base.config.academicYear}.`);
      if(kind==='teachers'){
        const label=isMissingName(v.docente??'')?'':(v.docente??'');
        if(!label&&!v.docente_id){p.warnings.push(`${record.at}: fila sin nombre de docente; se omite.`);continue;}
        if(!label&&!teachers.has(v.docente_id!)){p.warnings.push(`${record.at}: «${v.docente_id}» no está registrado y la fila no trae nombre; se omite.`);continue;}
        const hours=parseHours(v.horas??'');
        const id=resolve(v.docente_id??'',label,v.departamento??'',hours);
        const t=teachers.get(id)!;
        if(!created.has(id)&&(v.departamento&&t.department!==v.departamento||v.horas&&t.maxWeeklyHours!==hours))p.warnings.push(`${record.at}: ${t.name} ya existe; sus datos no se sustituyen.`);
      }else if(kind==='availability'){
        const key=v.docente_id||(isMissingName(v.docente??'')?'':(v.docente??''));
        if(!key){p.warnings.push(`${record.at}: fila de disponibilidad sin docente; se omite.`);continue;}
        const teacher=teachers.get(key)??[...teachers.values()].find(t=>norm(t.name)===norm(key));
        if(!teacher)throw Error(`Docente inexistente: «${key}».`);
        const day=norm(v.dia??'').toUpperCase(),slot=v.franja??'',status=norm(v.disponibilidad??'').replace(/ /g,'_');
        if(!base.config.activeDays.some(d=>d===day)||!base.config.timeSlots.some(s=>s.id===slot)||!['disponible','preferente','no_disponible'].includes(status))throw Error('Día, franja o disponibilidad no válidos.');
        const k=`${day}__${slot}`;
        if(teacher.availability[k]&&teacher.availability[k]!==status)throw Error('Ya consta otra disponibilidad para esa franja; no se sustituye.');
        if(!teacher.availability[k]){teacher.availability[k]=status as AvailabilityStatus;p.newAvailability++;touched.add(teacher.id);}
      }else{
        const ids=v.docente_id?[v.docente_id]:[];
        const names=(v.docente??'').split(/[\/|;]/).map(x=>x.trim()).filter(x=>!isMissingName(x));
        if(!ids.length&&!names.length){
          // Sin nombre: no es un error. Se anota qué asignatura queda sin docente (si se reconoce) y se sigue.
          try{
            const o=findOffer(base,v);
            const group=base.courses.find(c=>c.id===o.courseId)?.fullTitle??o.courseId;
            const label=`${o.semesterId} · ${o.name} · ${group}`;
            if((!semesterScope||o.semesterId===semesterScope)&&!p.withoutTeacher.includes(label))p.withoutTeacher.push(label);
          }catch{/* fila de plantilla sin rellenar o asignatura no reconocida: no hay nada que decir */}
          continue;
        }
        const offer=findOffer(base,v);
        if(semesterScope&&offer.semesterId!==semesterScope)throw Error(`La asignatura es de ${offer.semesterId}; cambie de semestre para importarla.`);
        const role=norm(v.rol??''),mode=norm(v.modalidad??'');
        const modality:SessionKind|''=!mode||['todas','toda','ambas'].includes(mode)?''
          :['gran grupo','grangrupo'].includes(mode)?'gran_grupo'
          :['desdoble','desdoblado','grupo desdoblado'].includes(mode)?'desdoblado'
          :mode==='normal'?'normal':(()=>{throw Error(`Modalidad no reconocida: «${v.modalidad}» (gran grupo, desdoble o en blanco).`);})();
        const hours=parseHours(v.horas??'');
        const members=ids.length
          ?[resolve(ids[0],names[0]??'',v.departamento??'',hours)]
          :names.map(n=>resolve('',n,v.departamento??'',hours));
        const key=linkKey(offer);
        const entry:Pending=pending.get(key)??{offers:base.subjects.filter(s=>linkKey(s)===key),members:[],kinds:new Map()};
        for(const id of members)if(!entry.members.includes(id))entry.members.push(id);
        if(/coord|responsable/.test(role)){
          if(entry.coordinator&&entry.coordinator!==members[0])p.warnings.push(`${record.at}: la asignatura ya tiene responsable en este fichero (${name(entry.coordinator)}).`);
          else entry.coordinator=members[0];
        }
        if(modality){const set=entry.kinds.get(modality)??new Set<string>();members.forEach(m=>set.add(m));entry.kinds.set(modality,set);}
        pending.set(key,entry);
      }
    }catch(e){p.errors.push(`${record.at}: ${e instanceof Error?e.message:String(e)}`);}

    const subjects=new Map(base.subjects.map(s=>[s.id,s]));
    const sessions=base.sessions.map(s=>s);
    const lockedOffers=new Set<string>();
    for(const entry of pending.values()){
      const before=[...new Set(entry.offers.flatMap(teamOf))];
      const first=entry.coordinator;
      if(first&&before.length&&before[0]!==first)p.warnings.push(`${entry.offers[0].name}: ya figura ${name(before[0])} como responsable; no se sustituye.`);
      const added=first?[first,...entry.members.filter(id=>id!==first)]:entry.members;
      const team=[...new Set([...before,...added])];
      for(const offer of entry.offers){
        const rows=sessions.filter(s=>s.subjectId===offer.id);
        if(team.length>1&&team.some(id=>!before.includes(id))&&rows.some(s=>s.professorId))p.warnings.push(`${offer.name}: las sesiones que ya tenían docente lo conservan; puede cambiarlo sesión a sesión.`);
        const byKind={...offer.professorByKind};
        for(const [kind,set] of entry.kinds){
          const [id,...others]=[...set];
          const allowed=offer.hasDesdoble?kind!=='normal':kind==='normal';
          const ofKind=rows.filter(s=>s.kind===kind);
          if(!allowed)p.warnings.push(`${offer.name}: la modalidad «${kind.replace('_',' ')}» no existe en esta asignatura.`);
          else if(others.length)p.warnings.push(`${offer.name}: varias personas en ${kind.replace('_',' ')}; se anotan en el equipo sin atribuir sesiones.`);
          else if(byKind[kind]&&byKind[kind]!==id||ofKind.some(s=>s.professorId?s.professorId!==id:s.locked))p.warnings.push(`${offer.name}: hay sesiones de ${kind.replace('_',' ')} ya asignadas o fijadas; no se cambian.`);
          else byKind[kind]=id;
        }
        const next:Subject={...offer};
        if(Object.keys(byKind).length)next.professorByKind=byKind;
        if(team.length>1)next.teamIds=team;
        else next.professorId=offer.professorId||team[0];
        if(JSON.stringify(next)!==JSON.stringify(offer))subjects.set(offer.id,next);
        sessions.forEach((s,i)=>{
          if(s.subjectId!==offer.id||s.professorId)return;
          const expected=next.professorByKind?.[s.kind]??(team.length===1?next.professorId:'');
          if(!expected)return;
          if(s.locked){lockedOffers.add(offer.name);return;}
          sessions[i]={...s,professorId:expected};
        });
      }
    }
    for(const offer of lockedOffers)p.warnings.push(`${offer}: las sesiones fijadas no se modifican.`);

    const candidate:AppState={...base,professors:[...teachers.values()],subjects:base.subjects.map(s=>subjects.get(s.id)!),sessions};
    const v=validateState(candidate);if(!v.valid)throw Error(v.error);
    if(semesterScope){const errors=semesterScopeErrors(base,candidate,semesterScope);if(errors.length)throw Error(errors.join(' · '));}

    for(const s of candidate.subjects){
      const old=base.subjects.find(o=>o.id===s.id)!;
      if(s===old)continue;
      const rows=candidate.sessions.filter(x=>x.subjectId===s.id);
      teamOf(s).forEach(id=>touched.add(id));
      p.assignments.push({offerId:s.id,teachers:teamOf(s).map(name),name:s.name,semester:s.semesterId,group:base.courses.find(c=>c.id===s.courseId)?.fullTitle??s.courseId,sessions:rows.length});
    }
    p.changedSessions=candidate.sessions.filter((s,i)=>s!==base.sessions[i]).length;
    p.newTeachers=created.size;p.newTeacherNames=[...created].map(name);

    // Las coincidencias de horario se avisan, pero no impiden registrar el profesorado.
    for(const sem of ['S1','S2'] as const){
      if(!touched.size)break;
      for(const id of touched){
        const profile=teacherProfile(candidate,sem,id);
        const weeks=(f:(w:typeof profile.weeks[number])=>unknown)=>profile.weeks.filter(f).map(w=>w.week);
        for(const [label,list] of [['solapamiento',weeks(w=>w.overlap)],['clases en franja no disponible',weeks(w=>w.unavailable)],['más horas que su máximo',weeks(w=>w.overload)]] as const)
          if(list.length)p.warnings.push(`${name(id)} (${sem}): ${label} en ${list.length} semana(s).`);
      }
      const keys=(s:AppState)=>new Map(detectConflicts(s,sem).filter(x=>x.severity==='error').map(x=>[JSON.stringify([x.type,[...x.sessionIds].sort()]),`${x.title}: ${x.detail}`]));
      const old=keys(base);
      for(const [k,text] of keys(candidate))if(!old.has(k))p.warnings.push(`${sem} · ${text}`);
    }
    if(p.newTeachers||p.newAvailability||p.assignments.length)p.candidate=candidate;
    else if(p.rows)p.warnings.push('El fichero no aporta nada que no conste ya.');
  }catch(e){p.errors.push(e instanceof Error?e.message:String(e));}
  return p;
}

export function teacherImportCanApply(p:TeacherImportPreview,current:AppState){return p.base===current&&p.candidate!==current;}

/** Filas de la plantilla: todas las asignaturas, con el profesorado que ya conste. */
export function teamTemplateRows(state:AppState,degreeId?:string):string[][]{
  const names=new Map(state.professors.map(t=>[t.id,t.name]));
  const rows=state.subjects.filter(s=>!degreeId||s.degreeId===degreeId)
    .map(s=>({s,group:state.courses.find(c=>c.id===s.courseId)?.fullTitle??s.courseId}))
    .sort((a,b)=>a.s.semesterId.localeCompare(b.s.semesterId)||a.group.localeCompare(b.group,'es')||a.s.name.localeCompare(b.s.name,'es'))
    .flatMap(({s,group})=>{
      const team=teamOf(s);
      const row=(teacher:string,role:string,mode:string)=>[s.id,s.code??'',s.name,group,s.semesterId,teacher,role,mode,''];
      if(!team.length)return [row('','','')];
      return team.flatMap(id=>{
        const modes=Object.entries(s.professorByKind??{}).filter(([,t])=>t===id).map(([k])=>k==='gran_grupo'?'gran grupo':k==='desdoblado'?'desdoble':'normal');
        return (modes.length?modes:['']).map(mode=>row(names.get(id)??id,team.length>1&&s.professorId===id?'coordinación':'',mode));
      });
    });
  return [[...TEAM_HEADERS],...rows];
}

/** ¿Es un fichero de profesorado (listado de la ULPGC o plantilla de equipos)? */
export function isTeacherFile(sheets:{data:unknown[][]}[]):boolean{
  return sheets.some(({data})=>{
    const header=(data[0]??[]).map(v=>norm(String(v??'')));
    return isUlpgcTeaching(data)||header.includes('oferta id')&&header.includes('docente');
  });
}
