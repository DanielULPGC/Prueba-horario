import {teamOf} from './teachingTeam';
import type {AppState,SemesterId,ScheduledSession,Subject} from '../types/schedule';
import {validateState} from './stateValidation';
import {validateScheduleIndependently} from './independentValidator';
import {weeklyQuality} from './weeklyQuality';
import {roomOccupancy} from './roomOccupancy';
import {teacherProfile} from './teacherPlanning';
import {reservationWeek} from './roomReservations';
import {ledgerStatus,type SemesterLedger} from './weeklyLedger';

/** Lectura sin efectos. Cuenta registros, no personas ni cumplimiento curricular. */
export function academicDashboard(st:AppState,semester:SemesterId,week:number,ledger?:SemesterLedger){
 if(!Number.isInteger(week)||week<1||week>15)throw new Error('Semana no válida.');
 const check=validateState(st);if(!check.valid)throw new Error(check.error);
 const rows=st.sessions.filter(s=>s.semesterId===semester),offers=st.subjects.filter(s=>s.semesterId===semester);
 const withSessions=new Set(rows.map(s=>s.subjectId)),teacherIds=new Set(st.professors.map(p=>p.id));
 const counts=(ss:ScheduledSession[],oo:Subject[])=>({records:ss.length,offers:oo.length,scheduledOffers:oo.filter(o=>withSessions.has(o.id)).length,assignedOffers:oo.filter(o=>teamOf(o).some(id=>teacherIds.has(id))).length,assignedRecords:ss.filter(s=>teacherIds.has(s.professorId)||!s.professorId&&teamOf(st.subjects.find(o=>o.id===s.subjectId)).some(id=>teacherIds.has(id))).length});
 const valid=validateScheduleIndependently(st,semester),quality=weeklyQuality(st,semester),occupancy=roomOccupancy(st,semester,week);
 const byCode=new Map<string,number>();for(const v of valid.violations)byCode.set(v.code,(byCode.get(v.code)??0)+1);
 const issues=[...byCode].map(([code,count])=>({code,count})).sort((a,b)=>b.count-a.count||a.code.localeCompare(b.code));
 const teachers=st.professors.filter(p=>rows.some(s=>s.professorId===p.id)).map(p=>{const x=teacherProfile(st,semester,p.id);return {id:p.id,name:p.name,minutes:x.totalMinutes,peakMinutes:x.maxMinutes,overloadedWeeks:x.overloadedWeeks,uncertain:x.uncertain.length,limit:p.maxWeeklyHours};});
 const degrees=st.degrees.map(d=>({id:d.id,name:d.name,...counts(rows.filter(s=>s.degreeId===d.id),offers.filter(o=>o.degreeId===d.id))}));
 const groups=st.courses.filter(c=>c.semesters[semester].enabled).map(c=>({id:c.id,name:c.fullTitle,degreeId:c.degreeId,...counts(rows.filter(s=>s.courseId===c.id),offers.filter(o=>o.courseId===c.id))}));
 const status=ledgerStatus(st,semester,ledger),incidents=ledger?.incidents??[],reservations=ledger?.reservations??[];
 const exceptional={incidents:incidents.length,reservations:reservations.length,weekIncidents:null as number|null,weekReservations:null as number|null,cells:null as Record<string,number>|null,errors:[] as string[]};
 if(status==='stale')exceptional.errors=['El registro semanal es anterior a los últimos cambios del horario; revalídalo.'];
 else try{
  const result=reservationWeek(st,semester,week,reservations,incidents);
  if(result.errors.length)throw new Error(result.errors.join('; '));
  const cells:Record<string,number>={teaching:0,reserved:0,maintenance:0,unknown:0,free:0};
  for(const room of result.rooms)for(const c of room.cells)cells[c.status]++;
  exceptional.cells=cells;exceptional.weekIncidents=incidents.filter(i=>i.week===week||i.recoveryWeek===week).length;exceptional.weekReservations=reservations.filter(r=>r.startWeek<=week&&week<=r.endWeek).length;
 }catch(e){exceptional.errors=[e instanceof Error?e.message:String(e)];}
 return {format:'educ-indicators-v1',semester,week,coverage:{...counts(rows,offers),registeredTeachers:st.professors.length,activeTeachers:teachers.length},issues,issueCount:valid.violations.length,quality,occupancy,degrees,groups,teachers,exceptional};
}
export type Dashboard=ReturnType<typeof academicDashboard>;
