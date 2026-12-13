import {resolveTeachingRange} from './academicCalendar';
import { resolveAttendance, resolvePhysicalAttendance, sharedAttendanceStructureError, sharedAttendanceStale, periodRequirementStructureError } from './attendance';
import type { AppState, SemesterId, ScheduledSession, IndependentValidationReport } from '../types/schedule';

/** Independent calendar expansion, no imports from detector or solver.
 *  Checks the implemented weekly model; not a certification of academic data.
 */
export function validateScheduleIndependently(state: AppState, semester: SemesterId, options: {enforceRoomCapacity?:boolean; enforceProfessorMaxHours?:boolean; distinguishOccurrences?:boolean} = {}): IndependentValidationReport {
  const rows=state.sessions.filter(s=>s.semesterId===semester);
  const courses=new Map(state.courses.map(c=>[c.id,c]));
  const subjects=new Map(state.subjects.map(s=>[s.id,s]));
  const rooms=new Map(state.rooms.map(r=>[r.id,r]));
  const teachers=new Map(state.professors.map(p=>[p.id,p]));
  const times=new Map(state.config.timeSlots.map(t=>[t.id,t]));
  const result:IndependentValidationReport={violations:[],unassignedProfessorSessions:0,unknownAttendanceSessions:0,estimatedAttendanceSessions:0,verifiedAttendanceSessions:0,checkedSessions:rows.length};
  const seen=new Set<string>();
  function error(code:string, sessions:ScheduledSession[],detail:string) {
    const ids=sessions.map(s=>s.id).sort(); const key=JSON.stringify([code,ids,...(options.distinguishOccurrences?[detail]:[])]);
    if(!seen.has(key)){seen.add(key);result.violations.push({code,sessionIds:ids,detail});}
  }
  const sharedError=sharedAttendanceStructureError(state.sharedAttendance);
  if(sharedError)error('SHARED_ATTENDANCE_INVALID',[],sharedError);
  else for(const r of state.sharedAttendance??[])if(r.semesterId===semester&&sharedAttendanceStale(state,r))result.violations.push({code:'SHARED_ATTENDANCE_STALE',sessionIds:[],detail:`Registro ${r.id}: identidad o matrícula verificada modificada; no se aplica deducción.`});
  let documentedPeriodGroupsChecked=0;
  const observedGroups=new Set(rows.filter(s=>s.periodId).map(s=>JSON.stringify([s.subjectId,s.periodId])));
  const documentedGroups=new Set<string>();
  for(const sub of state.subjects.filter(s=>s.semesterId===semester)){
    const structural=periodRequirementStructureError(sub.periodBlockRequirements);
    if(structural){result.violations.push({code:'PERIOD_REQUIREMENT_INVALID',sessionIds:[],detail:`${sub.id}: ${structural}`});continue;}
    for(const req of sub.periodBlockRequirements??[]){
      const p=courses.get(sub.courseId)?.semesters[semester]?.weekPeriods?.find(p=>p.id===req.periodId);
      if(!p||req.academicYear!==state.config.academicYear||sub.courseId!==req.courseId||semester!==req.semesterId||p.startWeek!==req.startWeek||p.endWeek!==req.endWeek){result.violations.push({code:'PERIOD_REQUIREMENT_STALE',sessionIds:[],detail:`${sub.id}/${req.periodId}: contexto o semanas modificadas.`});continue;}
      documentedPeriodGroupsChecked++;
      documentedGroups.add(JSON.stringify([sub.id,req.periodId]));
      for(const kind of ['normal','gran_grupo','desdoblado'] as const){
        const relevant=rows.filter(s=>s.subjectId===sub.id&&s.periodId===req.periodId&&s.kind===kind);
        if(relevant.length!==req.counts[kind])result.violations.push({code:'PERIOD_DOCUMENTED_COUNT',sessionIds:relevant.map(s=>s.id),detail:`${sub.id}/${req.periodId}/${kind}: ${relevant.length} de ${req.counts[kind]} bloques declarados.`});
      }
    }
  }
  result.documentedPeriodGroupsChecked=documentedPeriodGroupsChecked;
  result.observedPeriodGroupsWithoutRequirement=[...observedGroups].filter(k=>!documentedGroups.has(k)).length;
  type Entry={s:ScheduledSession; from:number; to:number; choice:boolean; column:string; estimate:number; status: 'unknown'|'estimated'|'verified'};
  const weeks=new Map<number,Entry[]>();
  const appliedRecords=new Set<string>();
  const ids=new Set<string>();
  for(const s of rows){
    if(ids.has(s.id))error('DUPLICATE_ID',[s],'Identificador de sesión repetido'); ids.add(s.id);
    const c=courses.get(s.courseId), sub=subjects.get(s.subjectId), room=rooms.get(s.roomId), t=times.get(s.slotId), p=teachers.get(s.professorId);
    if(!c||!sub||!room||!t||(s.professorId&&!p)){error('INVALID_REFERENCE',[s],'Referencia ausente');continue;}
    const sem=c.semesters[semester]; const period=sem?.weekPeriods?.find(x=>x.id===s.periodId);
    if(!sem?.enabled||sub.courseId!==c.id||sub.degreeId!==c.degreeId||s.degreeId!==c.degreeId||sub.semesterId!==semester||(s.periodId&&!period)) {error('INVALID_CONTEXT',[s],'Contexto académico o periodo incompatible');continue;}
    if(sem.weekPeriods?.length&&!s.periodId)error('MISSING_PERIOD',[s],'Curso con periodos definidos; sesión sin periodo explícito');
    if(s.sharedOfferKey&&s.sharedOfferKey!==sub.sharedOfferKey)error('INVALID_SHARED_KEY',[s],'Clave compartida de sesión no coincide con la oferta');
    if(!state.config.activeDays.includes(s.day)||!(period?.days??sem.days).includes(s.day)||!((period?.slotIds??sem.slotIds??state.config.timeSlots.map(x=>x.id)).includes(s.slotId)))error('FORBIDDEN_TIME',[s],'Día o franja no autorizados');
    const from=Math.round(t.startHour*60),to=Math.round(t.endHour*60);
    if(!Number.isFinite(from)||!Number.isFinite(to)||from<0||to>1440||from>=to){error('INVALID_INTERVAL',[s],'Intervalo inválido');continue;}
    const range=resolveTeachingRange(c,semester,s.periodId,state.config.semesters[semester].weeksLabel);
    if(!range){error('INVALID_WEEKS',[s],'Periodo lectivo no evaluable');continue;}
    const [start,end]=range;
    if(!Number.isInteger(start)||!Number.isInteger(end)||start<1||end>15||start>end){error('INVALID_WEEKS',[s],'Semanas inválidas');continue;}
    if(sub.requiredRoomType!=='ordinaria'&&room.type!==sub.requiredRoomType)error('ROOM_TYPE',[s],'Tipo de aula incompatible');
    if(sub.professorByKind?.[s.kind]!==undefined&&sub.professorByKind[s.kind]!==s.professorId)error('TEACHING_ASSIGNMENT',[s],'Docente distinto al encargo explícito de la modalidad');
    if(!s.professorId)result.unassignedProfessorSessions++;
    if(p){for(const x of state.config.timeSlots)if(p.availability[`${s.day}__${x.id}`]==='no_disponible'&&from<x.endHour*60&&x.startHour*60<to)error('TEACHER_UNAVAILABLE',[s],'Disponibilidad docente incompatible');}
    const choice=Boolean(sub.isElective||sub.isMention);
    const attendance=resolveAttendance(c,s.kind,sub);
    if(attendance.status==='unknown')result.unknownAttendanceSessions++;
    else if(attendance.status==='estimated')result.estimatedAttendanceSessions++;
    else result.verifiedAttendanceSessions++;
    const estimate=attendance.count??0;
    const column=(sem.parallelRoomIds?.length??0)>1?(s.parallelRoomId??s.roomId):'single';
    const entry={s,from,to,choice,column,estimate,status:attendance.status};
    for(let w=start;w<=end;w++){const list=weeks.get(w)??[];list.push(entry);weeks.set(w,list);}
  }
  for(const [w,entries] of weeks){
    const dayEntries=new Map<string,Entry[]>();
    for(const e of entries){const list=dayEntries.get(e.s.day)??[];list.push(e);dayEntries.set(e.s.day,list);}
    const workload=new Map<string,Map<string,number>>();
    for(const day of dayEntries.values()){
      day.sort((a,b)=>a.from-b.from||a.to-b.to);
      for(let i=0;i<day.length;i++)for(let j=i+1;j<day.length&&day[j].from<day[i].to;j++){
        const a=day[i],b=day[j];const x=a.s,y=b.s;
        const sameOffer=Boolean(x.sharedOfferKey&&x.sharedOfferKey===y.sharedOfferKey&&x.kind===y.kind&&x.courseId!==y.courseId&&a.from===b.from&&a.to===b.to);
        if(sameOffer&&x.roomId!==y.roomId)error('SHARED_ROOM',[x,y],`Semana ${w}: aulas distintas`);
        if(sameOffer&&x.professorId&&y.professorId&&x.professorId!==y.professorId)error('SHARED_TEACHER',[x,y],`Semana ${w}: docentes distintos`);
        const physical=sameOffer&&x.roomId===y.roomId;
        if(x.roomId===y.roomId&&!physical)error('ROOM_OVERLAP',[x,y],`Semana ${w}: solapamiento de aula`);
        if(x.professorId&&x.professorId===y.professorId&&!physical)error('TEACHER_OVERLAP',[x,y],`Semana ${w}: solapamiento docente`);
        if(x.courseId===y.courseId&&a.column===b.column&&!(a.choice&&b.choice&&x.subjectId!==y.subjectId))error('GROUP_OVERLAP',[x,y],`Semana ${w}: solapamiento de grupo`);
      }
      const physical=new Map<string,Entry[]>();
      for(const e of day){const s=e.s;const k=JSON.stringify([s.roomId,e.from,e.to,s.kind,s.sharedOfferKey||s.id]);const a=physical.get(k)??[];a.push(e);physical.set(k,a);
        if(s.professorId){const m=workload.get(s.professorId)??new Map<string,number>();const key=JSON.stringify([s.day,s.roomId,e.from,e.to,s.kind,s.sharedOfferKey||s.id]);m.set(key,e.to-e.from);workload.set(s.professorId,m);}}
      if(options.enforceRoomCapacity!==false)for(const es of physical.values()){
        const first=es[0].s;
        const attendance=resolvePhysicalAttendance(state,semester,first.sharedOfferKey,first.kind,w,es.map(e=>({course:courses.get(e.s.courseId),subject:subjects.get(e.s.subjectId)})));
        if(attendance.recordId)appliedRecords.add(attendance.recordId);
        const n=attendance.count,cap=rooms.get(first.roomId)!.capacity;
        if(n>cap)error(es.every(e=>e.status==='verified')?'CAPACITY_VERIFIED':'CAPACITY_ESTIMATE',es.map(e=>e.s),`Semana ${w}: suma ${n} > ${cap} plazas (${es.every(e=>e.status==='verified')?'registros declarados verificados':es.some(e=>e.status==='unknown')?'componente conocido; faltan datos':'incluye estimaciones'})`);
      }
    }
    if(options.enforceProfessorMaxHours!==false)for(const [id,m] of workload){const max=teachers.get(id)?.maxWeeklyHours??0;const h=[...m.values()].reduce((a,b)=>a+b,0)/60;if(max>0&&h>max)error('TEACHER_LOAD',entries.filter(e=>e.s.professorId===id).map(e=>e.s),`Semana ${w}: ${h} h > ${max} h`);}
  }
  result.appliedSharedAttendanceIds=[...appliedRecords].sort();
  return result;
}

/** Separate transition audit: independently compares the before/after state.
 * Primary-period selections and continuation IDs are an explicit solver contract,
 * not an independent validation of their academic meaning. */
export function validateGenerationTransition(
  before: AppState,
  after: ScheduledSession[],
  options: import('../types/schedule').GenerationOptions,
  contract: {primaryPeriods: ReadonlyMap<string,string|undefined>; preservedIds: ReadonlySet<string>}
): import('../types/schedule').GenerationTransitionReport {
  const semester=options.semesterId;
  const baseScope=(x:{semesterId:string;degreeId:string;courseId:string})=>x.semesterId===semester &&
    (options.scope==='faculty'||(options.scope==='degree'?x.degreeId===options.degreeId:x.courseId===options.courseId));
  const linked=new Set<string>();
  if(options.syncLinkedGroups!==false&&options.scope!=='faculty')for(const x of [...before.subjects,...before.sessions])if(baseScope(x)&&x.sharedOfferKey)linked.add(x.sharedOfferKey);
  const inScope=(x:{semesterId:string;degreeId:string;courseId:string;sharedOfferKey?:string})=>x.semesterId===semester&&(baseScope(x)||Boolean(x.sharedOfferKey&&linked.has(x.sharedOfferKey)));
  const violations: import('../types/schedule').IndependentCheck[]=[];
  const fail=(code:string,sessionIds:string[],detail:string)=>violations.push({code,sessionIds,detail});
  const previous=new Map(before.sessions.map(x=>[x.id,x]));
  const current=new Map<string,ScheduledSession>();
  const canonical=(s:ScheduledSession)=>JSON.stringify(Object.fromEntries(Object.entries(s).sort(([a],[b])=>a.localeCompare(b))));
  let missingBlocks=0, excessBlocks=0, checkedSubjects=0, preservedSessions=0;
  for(const x of after){if(current.has(x.id))fail('TRANSITION_DUPLICATE_ID',[x.id],'Identificador repetido en el resultado');current.set(x.id,x);}
  for(const old of before.sessions){
    if(!inScope(old)||(options.respectLocked&&old.locked)||contract.preservedIds.has(old.id)){
      preservedSessions++;
      const x=current.get(old.id);
      if(!x||canonical(x)!==canonical(old))fail('PRESERVATION_CHANGED',[old.id],'Sesión ajena al ámbito, bloqueada o declarada de conservación modificada o ausente');
    }
  }
  const subjects=new Map(before.subjects.map(s=>[s.id,s]));
  const courses=new Map(before.courses.map(c=>[c.id,c]));
  for(const x of after){
    if(!inScope(x)&&(!previous.has(x.id)||inScope(previous.get(x.id)!)))fail('SCOPE_ADDITION',[x.id],'Sesión nueva o desplazada fuera del ámbito autorizado');
    if(inScope(x)&&!contract.preservedIds.has(x.id)){
      const sub=subjects.get(x.subjectId), course=courses.get(x.courseId);
      if(!sub||!inScope(sub)||!course?.semesters[semester]?.enabled)fail('SCOPE_SUBJECT',[x.id],'Asignatura nueva fuera del ámbito efectivo o deshabilitada');
      else if((x.periodId||undefined)!==(contract.primaryPeriods.get(x.subjectId)||undefined))fail('UNEXPECTED_PRIMARY_PERIOD',[x.id],'Periodo no incluido en el contrato de generación');
    }
  }
  for(const sub of before.subjects){
    if(!inScope(sub)||!courses.get(sub.courseId)?.semesters[semester]?.enabled)continue;
    checkedSubjects++;
    const period=contract.primaryPeriods.get(sub.id)||undefined;
    const rows=after.filter(s=>s.subjectId===sub.id&&s.semesterId===semester&&(s.periodId||undefined)===period);
    const required:Record<import('../types/schedule').SessionKind,number>=sub.hasDesdoble?{normal:0,gran_grupo:sub.granGrupoSessions??1,desdoblado:sub.desdobladoSessions??2}:{normal:Math.max(1,sub.sessionsPerWeek),gran_grupo:0,desdoblado:0};
    for(const kind of ['normal','gran_grupo','desdoblado'] as const){
      const actual=rows.filter(s=>s.kind===kind);
      if(actual.length<required[kind]){missingBlocks+=required[kind]-actual.length;fail('MISSING_KIND',actual.map(s=>s.id),`${sub.id} / ${period??'sin periodo'} / ${kind}: ${actual.length} de ${required[kind]}`);}
      if(actual.length>required[kind]){excessBlocks+=actual.length-required[kind];fail('EXCESS_KIND',actual.map(s=>s.id),`${sub.id} / ${period??'sin periodo'} / ${kind}: ${actual.length} de ${required[kind]}`);}
    }
  }
  // Baseline secondary coverage is derived from the actual before/after rows, not
  // the solver's preservedIds. It is not a claim about missing curricular periods.
  const secondary=new Map<string,ScheduledSession[]>();
  for(const x of before.sessions){
    if(!inScope(x)||!x.periodId||x.periodId===contract.primaryPeriods.get(x.subjectId))continue;
    const k=JSON.stringify([x.subjectId,x.periodId,x.kind]);const list=secondary.get(k)??[];list.push(x);secondary.set(k,list);
  }
  let secondaryGroupsChecked=0;
  for(const [k,rows] of secondary){
    secondaryGroupsChecked++;
    const [subjectId,periodId,kind]=JSON.parse(k);
    const actual=after.filter(s=>s.semesterId===semester&&s.subjectId===subjectId&&s.periodId===periodId&&s.kind===kind);
    if(actual.length!==rows.length)fail('SECONDARY_BASELINE_COUNT',actual.map(s=>s.id),`${subjectId}/${periodId}/${kind}: ${actual.length} frente a ${rows.length} bloques de referencia.`);
  }
  // Reconstruct physical shared pairs week by week from the input schedule and
  // require that their observed coincidence survives a proposed regeneration.
  const slots=new Map(before.config.timeSlots.map(s=>[s.id,s]));
  const physicalPairs=(sessions:ScheduledSession[])=>{
    const buckets=new Map<string,ScheduledSession[]>();
    for(const x of sessions){
      const sub=subjects.get(x.subjectId), t=slots.get(x.slotId), c=courses.get(x.courseId);
      if(x.semesterId!==semester||!x.sharedOfferKey||sub?.sharedOfferKey!==x.sharedOfferKey||!t||!c)continue;
      const range=resolveTeachingRange(c,semester,x.periodId,before.config.semesters[semester].weeksLabel);
      if(!range)continue;
      for(let w=range[0];w<=range[1];w++){
        const k=JSON.stringify([w,x.sharedOfferKey,x.kind,x.day,t.startHour,t.endHour,x.roomId]);const list=buckets.get(k)??[];list.push(x);buckets.set(k,list);
      }
    }
    const pairs=new Map<string,{count:number;ids:Set<string>}>();
    for(const [k,rows] of buckets){
      const [w,key,kind]=JSON.parse(k);const unique=[...new Map(rows.map(s=>[s.subjectId,s])).values()];
      for(let i=0;i<unique.length;i++)for(let j=i+1;j<unique.length;j++){
        const a=unique[i],b=unique[j];if(a.courseId===b.courseId||(!inScope(a)&&!inScope(b)))continue;
        const pair=JSON.stringify([key,kind,...[a.subjectId,b.subjectId].sort(),w]);const entry=pairs.get(pair)??{count:0,ids:new Set<string>()};entry.count++;entry.ids.add(a.id);entry.ids.add(b.id);pairs.set(pair,entry);
      }
    }
    return pairs;
  };
  const previousPairs=physicalPairs(before.sessions),currentPairs=physicalPairs(after);
  const lost=new Map<string,{weeks:string[];ids:Set<string>}>();
  for(const [k,v] of previousPairs){const n=currentPairs.get(k)?.count??0;if(n<v.count){const a=JSON.parse(k);const w=a.pop();const pair=JSON.stringify(a);const r=lost.get(pair)??{weeks:[],ids:new Set<string>()};r.weeks.push(`${w} (${n}/${v.count})`);for(const id of v.ids)r.ids.add(id);lost.set(pair,r);}}
  for(const [k,r] of lost)fail('BASELINE_SHARED_LINK_LOSS',[...r.ids],`${JSON.parse(k).join(' / ')}: coincidencias físicas de referencia perdidas en semanas ${r.weeks.join(', ')}.`);
  return {violations,missingBlocks,excessBlocks,checkedSubjects,preservedSessions,secondaryGroupsChecked,baselineLinksChecked:previousPairs.size};
}
