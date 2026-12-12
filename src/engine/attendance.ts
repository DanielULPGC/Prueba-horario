import type { AttendanceRecord, CourseGroup, SessionKind, Subject, AppState, SemesterId, SharedAttendanceRecord, PeriodBlockRequirement } from '../types/schedule';

export type AttendanceBasis = 'verified' | 'estimated' | 'unknown';
export interface AttendanceResult { count: number | null; status: AttendanceBasis; source: string; }
/** Explicit attendance per offer and session kind wins over legacy cohort estimates.
 * Unknown is not zero; verified zero is a meaningful count. No deduction of overlap
 * between degree cohorts without evidence. A desdoble record is the maximum size
 * of any subgroup that can occupy a block of that kind, not total enrolment. */
export function isAttendanceRecord(value: unknown): value is AttendanceRecord {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const r=value as Record<string,unknown>;
  if (typeof r.source !== 'string' || !r.source.trim()) return false;
  if (r.status==='unknown') return r.count===undefined;
  return (r.status==='verified'||r.status==='estimated') && typeof r.count==='number' && Number.isSafeInteger(r.count) && r.count>=0;
}
export function resolveAttendance(course: CourseGroup | undefined, kind: SessionKind, subject?: Subject): AttendanceResult {
  const record=subject?.attendanceByKind?.[kind];
  if(record!==undefined){
    if(!isAttendanceRecord(record)||record.status==='unknown') return {count:null,status:'unknown',source:isAttendanceRecord(record)?record.source:'Registro inválido'};
    return {count:record.count!,status:record.status,source:record.source};
  }
  const enrolled=course?.enrolledStudents;
  if(typeof enrolled!=='number'||!Number.isSafeInteger(enrolled)||enrolled<=0) return {count:null,status:'unknown',source:'Sin matrícula positiva de grupo ni registro específico'};
  return {count:kind==='desdoblado'?Math.ceil(enrolled/2):subject?.isMention||subject?.isElective?Math.ceil(enrolled*.55):enrolled,status:'estimated',source:'Estimación de grupo heredada; regla '+(kind==='desdoblado'?'50 %':subject?.isMention||subject?.isElective?'55 %':'100 %')};
}


export type PhysicalMember = {course:CourseGroup|undefined; subject:Subject|undefined};
const integer=(n:unknown):n is number=>typeof n==='number'&&Number.isSafeInteger(n)&&n>=0;
const nonempty=(x:unknown):x is string=>typeof x==='string'&&Boolean(x.trim());
export function isSharedAttendanceRecord(value:unknown):value is SharedAttendanceRecord {
  if(!value||typeof value!=='object'||Array.isArray(value))return false;
  const r=value as SharedAttendanceRecord;
  if(!nonempty(r.id)||!nonempty(r.academicYear)||!nonempty(r.source)||!nonempty(r.sharedOfferKey)||!['S1','S2'].includes(r.semesterId)||!['normal','gran_grupo','desdoblado'].includes(r.kind)||!integer(r.startWeek)||!integer(r.endWeek)||r.startWeek<1||r.endWeek>15||r.startWeek>r.endWeek||!integer(r.uniqueCount)||!Array.isArray(r.members)||r.members.length<2)return false;
  if(r.members.some(m=>!m||!nonempty(m.subjectId)||!nonempty(m.courseId)||!nonempty(m.attendanceSource)||!integer(m.count))||new Set(r.members.map(m=>m.subjectId)).size!==r.members.length||new Set(r.members.map(m=>m.courseId)).size!==r.members.length)return false;
  const total=r.members.reduce((a,m)=>a+m.count,0);
  return Number.isSafeInteger(total)&&r.uniqueCount>=Math.max(...r.members.map(m=>m.count))&&r.uniqueCount<=total;
}
const memberKey=(r:SharedAttendanceRecord)=>JSON.stringify(r.members.map(m=>m.subjectId).sort());
export function sharedAttendanceStructureError(records:unknown):string|null {
  if(records===undefined)return null;
  if(!Array.isArray(records)||!records.every(isSharedAttendanceRecord))return 'Registro de matrícula conjunta inválido';
  const ids=new Set<string>();
  for(let i=0;i<records.length;i++){
    const r=records[i];if(ids.has(r.id))return 'Identificador de matrícula conjunta duplicado';ids.add(r.id);
    for(const q of records.slice(0,i))if(q.semesterId===r.semesterId&&q.sharedOfferKey===r.sharedOfferKey&&q.kind===r.kind&&memberKey(q)===memberKey(r)&&q.startWeek<=r.endWeek&&r.startWeek<=q.endWeek)return 'Registros conjuntos ambiguos para las mismas ofertas y semanas';
  }
  return null;
}
/** Changes to offer identity or its verified count invalidate the evidence; keep the
 * record for recovery rather than silently deleting it or making backups unreadable. */
export function sharedAttendanceStale(state:AppState,r:SharedAttendanceRecord):boolean {
  if(!isSharedAttendanceRecord(r)||r.academicYear!==state.config.academicYear)return true;
  const courses=new Set<string>();
  for(const m of r.members){
    const sub=state.subjects.find(s=>s.id===m.subjectId);
    if(!sub||sub.courseId!==m.courseId||sub.semesterId!==r.semesterId||sub.sharedOfferKey!==r.sharedOfferKey||courses.has(sub.courseId))return true;
    courses.add(sub.courseId);
    const course=state.courses.find(c=>c.id===sub.courseId);
    if(!course||course.degreeId!==sub.degreeId||!course.semesters[r.semesterId]?.enabled)return true;
    const a=resolveAttendance(course,r.kind,sub);
    if(a.status!=='verified'||a.count!==m.count||a.source!==m.attendanceSource)return true;
  }
  return false;
}
/** Count distinct physical participants only when documentary evidence exactly
 * matches the active offers, week, modality and current verified counts. Otherwise
 * retain the existing conservative sum; no deduction from partial matches. */
export function resolvePhysicalAttendance(state:AppState,semester:SemesterId,key:string|undefined,kind:SessionKind,week:number,members:PhysicalMember[]):{count:number; unknown:boolean; estimated:boolean; recordId?:string} {
  const byCourse=new Map<string,number>();
  let unknown=false,estimated=false;
  for(const m of members){const a=resolveAttendance(m.course,kind,m.subject);unknown ||= a.status==='unknown';estimated ||= a.status==='estimated';const id=m.course?.id??m.subject?.courseId??'';byCourse.set(id,Math.max(byCourse.get(id)??0,a.count??0));}
  const sum=[...byCourse.values()].reduce((a,b)=>a+b,0);
  const distinct=[...new Set(members.map(m=>m.subject?.id))];
  if(key&&distinct.length>=2&&distinct.every(Boolean)&&byCourse.size===distinct.length&&!unknown&&!estimated&&sharedAttendanceStructureError(state.sharedAttendance)===null){
    const signature=JSON.stringify(distinct.sort());
    const match=(state.sharedAttendance??[]).find(r=>r.semesterId===semester&&r.sharedOfferKey===key&&r.kind===kind&&r.startWeek<=week&&week<=r.endWeek&&memberKey(r)===signature);
    if(match&&!sharedAttendanceStale(state,match))return {count:match.uniqueCount,unknown:false,estimated:false,recordId:match.id};
  }
  return {count:sum,unknown,estimated};
}

export function periodRequirementStructureError(records:unknown):string|null {
  if(records===undefined)return null;
  if(!Array.isArray(records))return 'Requisitos de periodo: lista inválida';
  const ids=new Set<string>();
  for(const value of records){
    if(!value||typeof value!=='object'||Array.isArray(value))return 'Requisito de periodo inválido';
    const r=value as PeriodBlockRequirement;
    if(!nonempty(r.academicYear)||!nonempty(r.courseId)||!nonempty(r.periodId)||!nonempty(r.source)||!['S1','S2'].includes(r.semesterId)||!integer(r.startWeek)||!integer(r.endWeek)||r.startWeek<1||r.endWeek>15||r.startWeek>r.endWeek||!r.counts||typeof r.counts!=='object'||Array.isArray(r.counts)||Object.keys(r.counts).length!==3||!['normal','gran_grupo','desdoblado'].every(k=>integer(r.counts[k as SessionKind])))return 'Requisito de periodo inválido';
    if(ids.has(r.periodId))return 'Requisitos de periodo duplicados';ids.add(r.periodId);
  }
  return null;
}
