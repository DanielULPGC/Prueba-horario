import {resolveTeachingRange} from './academicCalendar';
import type {AppState,SemesterId} from '../types/schedule';
import {validateState} from './stateValidation';
import {periodCoverage} from './periodCompletion';
import {validateScheduleIndependently} from './independentValidator';

type Interval={start:number;end:number;building:string;ambiguous:boolean};
function unionMinutes(rows:Interval[]):number{
 let total=0,end=-1;for(const x of [...rows].sort((a,b)=>a.start-b.start||a.end-b.end)){total+=Math.max(0,x.end-Math.max(x.start,end));end=Math.max(end,x.end);}return total;
}
/** Week-expanded observed metrics; not student itineraries, real attendance,
 * holiday-adjusted teaching hours or a new objective for the global solver. */
export function weeklyQuality(state:AppState,semester:SemesterId){
 const check=validateState(state);if(!check.valid)throw new Error(check.error);
 const courses=new Map(state.courses.map(c=>[c.id,c])),subjects=new Map(state.subjects.map(s=>[s.id,s])),rooms=new Map(state.rooms.map(r=>[r.id,r])),slots=new Map(state.config.timeSlots.map(t=>[t.id,t]));
 const roomDays=new Map<string,Interval[]>(),groupShifts=new Map<string,Interval[]>();
 const append=(m:Map<string,Interval[]>,k:string,x:Interval)=>{const a=m.get(k)??[];a.push(x);m.set(k,a);};
 let unassessedSessions=0,logicalSessionMinutes=0;
 const coverage=new Map<string,number>();
 for(const s of state.sessions.filter(s=>s.semesterId===semester)){
  const c=courses.get(s.courseId)!,sub=subjects.get(s.subjectId)!,room=rooms.get(s.roomId)!,t=slots.get(s.slotId)!;const sem=c.semesters[semester],p=sem.weekPeriods?.find(p=>p.id===s.periodId);
  const range=resolveTeachingRange(c,semester,s.periodId,state.config.semesters[semester].weeksLabel);
  if(!range||!state.config.activeDays.includes(s.day)||!(p?.days??sem.days).includes(s.day)||!(p?.slotIds??sem.slotIds??state.config.timeSlots.map(t=>t.id)).includes(s.slotId)){unassessedSessions++;continue;}
  const x:Interval={start:Math.round(t.startHour*60),end:Math.round(t.endHour*60),building:room.building,ambiguous:Boolean((sem.parallelRoomIds?.length??0)>1||sub.isElective||sub.isMention||s.kind==='desdoblado')};
  for(let week=range[0];week<=range[1];week++){
   logicalSessionMinutes+=x.end-x.start;
   const k=JSON.stringify([s.subjectId,s.kind,week]);coverage.set(k,(coverage.get(k)??0)+(x.end-x.start));
   append(roomDays,JSON.stringify([week,s.day,s.roomId]),x);append(groupShifts,JSON.stringify([week,s.day,s.courseId,t.shift]),x);
  }
 }
 let gapMinutes=0,buildingSwitches=0,excludedGroupShifts=0,assessedGroupShifts=0;
 for(const rows of groupShifts.values()){
  const sorted=[...rows].sort((a,b)=>a.start-b.start||a.end-b.end);
  // No invented student itineraries for optional, parallel, split or conflicting rows.
  if(sorted.some((x,i)=>x.ambiguous||!x.building||(i>0&&sorted[i-1].end>x.start))){excludedGroupShifts++;continue;}
  assessedGroupShifts++;
  for(let i=1;i<sorted.length;i++){const a=sorted[i-1],b=sorted[i];gapMinutes+=b.start-a.end;if(a.building!==b.building)buildingSwitches++;}
 }
 const requirements=periodCoverage(state,semester),current=requirements.filter(r=>r.current);
 const documentedOffers=new Set(current.map(r=>r.subjectId));
 const missingOffers=state.subjects.filter(s=>s.semesterId===semester&&!documentedOffers.has(s.id)).length;
 const observedGroups=new Set(state.sessions.filter(s=>s.semesterId===semester).map(s=>JSON.stringify([s.subjectId,s.periodId??null])));
 const documentedGroups=new Set(current.map(r=>JSON.stringify([r.subjectId,r.periodId])));
 const observedWithoutRequirements=[...observedGroups].filter(k=>!documentedGroups.has(k)).length;
 return {semester,roomOccupiedMinutes:[...roomDays.values()].reduce((n,r)=>n+unionMinutes(r),0),logicalSessionMinutes,gapMinutes,buildingSwitches,assessedGroupShifts,excludedGroupShifts,unassessedSessions,missingOffers,observedWithoutRequirements,documentedRows:current.length,staleRows:requirements.length-current.length,missingBlocks:current.reduce((n,r)=>n+(r.missing??0),0),excessBlocks:current.reduce((n,r)=>n+(r.excess??0),0),coverage:[...coverage].sort(([a],[b])=>a.localeCompare(b))};
}
/** Comparison may describe observations, but never rank incomplete/unequal scope
 * as a proven improvement. Equal observed coverage is not curricular completeness. */
export function compareWeeklyQuality(a:AppState,b:AppState,semester:SemesterId){
 const before=weeklyQuality(a,semester),after=weeklyQuality(b,semester);
 const catalogues=['config','degrees','courses','rooms','professors','subjects','sharedAttendance'] as const;
 const sameContext=catalogues.every(k=>JSON.stringify(a[k])===JSON.stringify(b[k]));
 const sameCoverage=JSON.stringify(before.coverage)===JSON.stringify(after.coverage);
 const sameExclusions=before.excludedGroupShifts===after.excludedGroupShifts&&before.assessedGroupShifts===after.assessedGroupShifts;
 const hardBefore=validateScheduleIndependently(a,semester),hardAfter=validateScheduleIndependently(b,semester);
 const comparable=sameContext&&sameCoverage&&sameExclusions&&before.excludedGroupShifts===0&&after.excludedGroupShifts===0&&before.unassessedSessions===0&&after.unassessedSessions===0&&hardBefore.violations.length===0&&hardAfter.violations.length===0;
 return {before,after,sameContext,sameCoverage,sameExclusions,comparable,claim:'Comparación descriptiva de cobertura observada; no certifica completitud curricular ni itinerarios individuales.'};
}
