import { periodRequirementStructureError } from './attendance';
import { AppState, DAY_LABELS, ROOM_TYPE_LABELS, SUBJECT_COLORS } from '../types/schedule';

// Validate at the trust boundary; do not mutate or silently repair imported data.
export function validateState(raw: unknown): {valid:boolean; data?:AppState; error?:string} {
  const fail=(message:string):never=>{throw new Error(message);};
  const obj=(v:unknown,p:string):Record<string,any>=>{if(!v || typeof v!=='object' || Array.isArray(v)) fail(`${p}: objeto inválido`); return v as Record<string,any>;};
  const arr=(v:unknown,p:string):any[]=>{if(!Array.isArray(v)) fail(`${p}: lista inválida`);return v as any[];};
  const str=(v:unknown,p:string,empty=false)=>{if(typeof v!=='string'||(!empty&&!v.trim())) fail(`${p}: texto inválido`);};
  const num=(v:unknown,p:string,min=0,int=false)=>{if(typeof v!=='number'||!Number.isFinite(v)||v<min||(int&&!Number.isInteger(v))) fail(`${p}: número inválido`);};
  const en=(v:any,values:string[],p:string)=>{if(!values.includes(v)) fail(`${p}: valor no permitido`);};
  const bool=(v:any,p:string)=>{if(typeof v!=='boolean') fail(`${p}: booleano inválido`);};
  const table=(v:unknown,p:string)=>{const a=arr(v,p).map((x,i)=>obj(x,`${p}[${i}]`));const ids=new Set<string>();for(const x of a){str(x.id,`${p}.id`);if(ids.has(x.id))fail(`${p}: identificador duplicado ${x.id}`);ids.add(x.id);}return a;};
  const ref=(v:any,ids:Set<string>,p:string,empty=false)=>{if(empty&&(v===''||v===undefined))return; if(!ids.has(v))fail(`${p}: referencia inexistente ${String(v)}`);};
  const ids=(a:Record<string,any>[])=>new Set<string>(a.map(x=>x.id));
  const textFields=(o:Record<string,any>,fields:string[],p:string)=>fields.forEach(k=>str(o[k],`${p}.${k}`,true));
  const optionalText=(o:Record<string,any>,fields:string[],p:string)=>fields.forEach(k=>{if(o[k]!==undefined)str(o[k],`${p}.${k}`,true);});
  try {
    const s=obj(raw,'Proyecto'); num(s.version,'version',1,true);
    const cfg=obj(s.config,'config');textFields(cfg,['universityName','universityShort','facultyName','facultyAcronym','academicYear'],'config');
    const days=arr(cfg.activeDays,'activeDays'); if(!days.length||new Set(days).size!==days.length)fail('Días activos vacíos o duplicados');days.forEach(d=>en(d,Object.keys(DAY_LABELS),'día'));
    const slots=table(cfg.timeSlots,'timeSlots');if(!slots.length)fail('No hay franjas');const slotIds=ids(slots);
    for(const t of slots){str(t.label,'franja.label');num(t.startHour,'hora inicial');num(t.endHour,'hora final');if(t.startHour>=t.endHour||t.endHour>24||Math.abs(t.startHour*60-Math.round(t.startHour*60))>1e-8||Math.abs(t.endHour*60-Math.round(t.endHour*60))>1e-8)fail(`Franja inválida ${t.id}`);en(t.shift,['manana','tarde'],'turno');}
    const sems=obj(cfg.semesters,'semestres');for(const k of ['S1','S2']){const c=obj(sems[k],k);if(c.id!==k)fail(`Semestre ${k} incompatible`);textFields(c,['name','dateRange','weeksLabel'],k);}
    if(cfg.nonTeachingPeriods!==undefined)for(const p of table(cfg.nonTeachingPeriods,'festivos')){textFields(p,['label','startDate','endDate'],'festivo');en(p.semesterId,['S1','S2'],'festivo.semestre');for(const d of [p.startDate,p.endDate])if(!/^\d{4}-\d{2}-\d{2}$/.test(d)||!Number.isFinite(Date.parse(d))||new Date(d).toISOString().slice(0,10)!==d)fail('Fecha no lectiva inválida');if(p.startDate>p.endDate)fail('Periodo no lectivo invertido');}
    const degrees=table(s.degrees,'titulaciones'), rooms=table(s.rooms,'aulas'), profs=table(s.professors,'docentes'), courses=table(s.courses,'cursos'), subjects=table(s.subjects,'asignaturas'), sessions=table(s.sessions,'sesiones');
    const degreeIds=ids(degrees),roomIds=ids(rooms),profIds=ids(profs),courseIds=ids(courses),subIds=ids(subjects);
    if(cfg.subjectDateChanges!==undefined)for(const c of table(cfg.subjectDateChanges,'cambios puntuales')){
      ref(c.subjectId,subIds,'cambio puntual.asignatura');
      const isoDate=(x:any,p:string)=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x)||Number.isNaN(Date.parse(x+'T00:00:00Z'))||new Date(x+'T00:00:00Z').toISOString().slice(0,10)!==x)fail(p+': fecha inválida');};
      isoDate(c.date,'cambio puntual.fecha');en(c.kind,['cancelled','moved'],'cambio puntual.tipo');
      if(c.slotId!==undefined)ref(c.slotId,slotIds,'cambio puntual.franja');
      if(c.kind==='moved'){isoDate(c.toDate,'cambio puntual.nueva fecha');}else if(c.toDate!==undefined)fail('cambio puntual: una cancelación no lleva nueva fecha');
      if((c.toStartHour===undefined)!==(c.toEndHour===undefined))fail('cambio puntual: indique hora de inicio y de fin, o ninguna');
      if(c.toStartHour!==undefined){num(c.toStartHour,'cambio puntual.hora inicial');num(c.toEndHour,'cambio puntual.hora final');if(c.toStartHour>=c.toEndHour||c.toEndHour>24||Math.abs(c.toStartHour*60-Math.round(c.toStartHour*60))>1e-8||Math.abs(c.toEndHour*60-Math.round(c.toEndHour*60))>1e-8)fail('cambio puntual: horas inválidas');}
      if(c.note!==undefined){str(c.note,'cambio puntual.nota',true);if(c.note.length>200||/[\x00-\x1f\x7f]/.test(c.note))fail('cambio puntual: nota demasiado larga o con caracteres de control');}
    }
    if(cfg.exams!==undefined){
      const isoDay=(x:any,p:string)=>{if(typeof x!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(x)||new Date(x+'T00:00:00Z').toISOString().slice(0,10)!==x)fail(p+': fecha inválida');};
      const examIds=new Set<string>();
      if(cfg.exams.length>20000)fail('Demasiados exámenes (máximo 20 000)');
      for(const e of table(cfg.exams,'exámenes')){
        str(e.id,'examen.id');if(!/^[A-Za-z0-9_.-]{1,80}$/.test(e.id)||examIds.has(e.id))fail('Identificador de examen inválido o repetido');examIds.add(e.id);
        ref(e.degreeId,degreeIds,'examen.titulación');en(e.call,['special','ord1','ord2','extra'],'examen.convocatoria');isoDay(e.date,'examen.fecha');
        str(e.subjectName,'examen.asignatura');if(e.subjectName.length>250||/[\x00-\x1f\x7f]/.test(e.subjectName))fail('examen: nombre de asignatura inválido');
        for(const f of ['subjectIds','courseIds'])for(const v of arr(e[f],'examen.'+f))str(v,'examen.'+f);
        if(e.groups!==undefined)for(const g of arr(e.groups,'examen.grupos'))str(g,'examen.grupo');
        if((e.startHour===undefined)!==(e.endHour===undefined))fail('examen: indique hora de inicio y de fin, o ninguna');
        if(e.startHour!==undefined){num(e.startHour,'examen.hora inicial');num(e.endHour,'examen.hora final');if(e.startHour>=e.endHour||e.endHour>24)fail('examen: horas inválidas');}
        for(const f of ['hourText','room','section']){if(e[f]!==undefined){str(e[f],'examen.'+f,true);if(e[f].length>250||/[\x00-\x1f\x7f]/.test(e[f]))fail('examen: texto inválido en '+f);}}
        if(e.oral!==undefined&&typeof e.oral!=='boolean')fail('examen: «oral» debe ser verdadero o falso');
        if(e.roomId!==undefined)str(e.roomId,'examen.aula');
        if(e.source!==undefined)en(e.source,['pdf','manual','auto'],'examen.origen');
      }
    }
    if(cfg.examCalls!==undefined){
      const calls=obj(cfg.examCalls,'convocatorias');
      for(const [k,v] of Object.entries(calls)){en(k,['special','ord1','ord2','extra'],'convocatoria');const w=obj(v,'convocatoria');for(const f of ['from','to'])if(typeof w[f]!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(w[f]))fail('convocatoria: fecha inválida');}
    }
    for(const d of degrees)textFields(d,['name','shortName','code'],'titulación');
    for(const r of rooms){textFields(r,['name','shortName','building'],'aula');en(r.type,Object.keys(ROOM_TYPE_LABELS),'aula.tipo');num(r.capacity,'aula.capacidad',0,true);}
    for(const p of profs){
      if(!/^[A-Za-z0-9][A-Za-z0-9_.-]{0,79}$/.test(p.id)||['constructor','prototype'].includes(p.id))fail('Identificador docente inválido: '+p.id);
      for(const field of ['name','department']){str(p[field],'docente.'+field);if(p[field]!==p[field].trim()||p[field].length>250||/[\x00-\x1f\x7f]/.test(p[field]))fail('Campo docente inválido: '+field);}
      num(p.maxWeeklyHours,'docente.horas');if(p.maxWeeklyHours>168)fail('Máximo semanal docente fuera de rango (0–168).');for(const [k,v] of Object.entries(obj(p.availability,'disponibilidad'))){const [day,slot,...rest]=k.split('__');if(rest.length||!days.includes(day)||!slotIds.has(slot))fail(`Disponibilidad inválida ${k}`);en(v,['disponible','preferente','no_disponible'],'disponibilidad');}}
    const validDays=(v:any,p:string)=>arr(v,p).forEach(d=>en(d,days,p));
    const validSlots=(v:any,p:string)=>arr(v,p).forEach(t=>ref(t,slotIds,p));
    for(const c of courses){ref(c.degreeId,degreeIds,'curso.titulación');num(c.yearNumber,'curso.año',1,true);textFields(c,['label','fullTitle'],'curso');optionalText(c,['groupCode','subtitle'],'curso');const sm=obj(c.semesters,'curso.semestres');for(const k of ['S1','S2']){const sem=obj(sm[k],k);bool(sem.enabled,'semestre.habilitado');validDays(sem.days,'curso.días');if(sem.slotIds!==undefined)validSlots(sem.slotIds,'curso.franjas');ref(sem.defaultRoomId,roomIds,'curso.aula',!sem.enabled);if(sem.parallelRoomIds!==undefined)arr(sem.parallelRoomIds,'aulas paralelas').forEach(r=>ref(r,roomIds,'aula paralela'));optionalText(sem,['headerRoomLabel','weeksLabel','weeksSubLabel','headerNote','postTableNote','footnote'],'semestre');if(sem.weekPeriods!==undefined)for(const p of table(sem.weekPeriods,'periodos')){str(p.weeksLabel,'periodo.etiqueta',true);optionalText(p,['title','roomLabel','weeksSubLabel','footnote'],'periodo');num(p.startWeek,'semana inicial',1,true);num(p.endWeek,'semana final',1,true);if(p.endWeek>15||p.startWeek>p.endWeek)fail('Semanas inválidas');validDays(p.days,'periodo.días');validSlots(p.slotIds,'periodo.franjas');}}}
    const cm=new Map(courses.map(c=>[c.id,c]));const sm=new Map(subjects.map(x=>[x.id,x]));
    for(const x of subjects){const periodError=periodRequirementStructureError(x.periodBlockRequirements);if(periodError)fail(periodError+' '+x.id);ref(x.degreeId,degreeIds,'asignatura.titulación');ref(x.courseId,courseIds,'asignatura.curso');en(x.semesterId,['S1','S2'],'asignatura.semestre');if(cm.get(x.courseId)?.degreeId!==x.degreeId)fail('Asignatura y curso incompatibles');str(x.name,'asignatura.nombre');en(x.color,Object.keys(SUBJECT_COLORS),'color');num(x.sessionsPerWeek,'sesiones semanales',0,true);en(x.requiredRoomType,Object.keys(ROOM_TYPE_LABELS),'tipo aula');str(x.professorId,'docente',true);ref(x.professorId,profIds,'docente',true);if(x.professorByKind!==undefined){const a=obj(x.professorByKind,'encargo por modalidad');for(const [kind,id] of Object.entries(a)){en(kind,x.hasDesdoble?['gran_grupo','desdoblado']:['normal'],'modalidad del encargo');str(id,'docente de modalidad');ref(id,profIds,'docente de modalidad');}}if(x.teamIds!==undefined){const team=arr(x.teamIds,'equipo docente');for(const id of team){str(id,'equipo docente');ref(id,profIds,'equipo docente');}if(new Set(team).size!==team.length)fail('Equipo docente con personas repetidas');}bool(x.isElective,'optativa');bool(x.hasDesdoble,'desdoble');if(x.isMention!==undefined)bool(x.isMention,'mención');for(const k of ['preferredRoomId','desdobladoRoomId','preferredParallelRoomId'])ref(x[k],roomIds,k,true);for(const k of ['granGrupoSessions','desdobladoSessions'])if(x[k]!==undefined)num(x[k],k,0,true);optionalText(x,['code','sharedOfferKey','desdobleNote','roomNote'],'asignatura');}
    for(const x of sessions){ref(x.degreeId,degreeIds,'sesión.titulación');ref(x.courseId,courseIds,'sesión.curso');ref(x.subjectId,subIds,'sesión.asignatura');ref(x.roomId,roomIds,'sesión.aula');ref(x.slotId,slotIds,'sesión.franja');str(x.professorId,'docente',true);ref(x.professorId,profIds,'sesión.docente',true);en(x.day,days,'sesión.día');en(x.semesterId,['S1','S2'],'sesión.semestre');en(x.kind,['normal','gran_grupo','desdoblado'],'sesión.tipo');if(x.locked!==undefined)bool(x.locked,'sesión.bloqueada');ref(x.parallelRoomId,roomIds,'sesión.aula paralela',true);optionalText(x,['periodId','sharedOfferKey'],'sesión');const c=cm.get(x.courseId)!, sub=sm.get(x.subjectId)!;if(c.degreeId!==x.degreeId||sub.degreeId!==x.degreeId||sub.courseId!==x.courseId||sub.semesterId!==x.semesterId)fail(`Sesión incompatible ${x.id}`);if(sub.professorByKind?.[x.kind]!==undefined&&sub.professorByKind[x.kind]!==x.professorId)fail('Encargo por modalidad incompatible: '+x.id);if(x.periodId&&!c.semesters[x.semesterId].weekPeriods?.some((p:any)=>p.id===x.periodId))fail(`Periodo inexistente ${x.periodId}`);}
    // Reject prototype-related keys anywhere instead of modifying the input.
    const walk=(x:any)=>{if(x&&typeof x==='object'){for(const k of Object.keys(x)){if(['__proto__','constructor','prototype'].includes(k))fail(`Clave no permitida: ${k}`);walk(x[k]);}}};walk(raw);
    return {valid:true,data:raw as AppState};
  } catch(e){return {valid:false,error:e instanceof Error?e.message:String(e)};}
}
