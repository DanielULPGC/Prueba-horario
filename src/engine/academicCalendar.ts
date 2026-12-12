import type {AppState, CourseGroup, SemesterId, ScheduledSession} from '../types/schedule';
export type WeekRange=[number,number];
export function parseTeachingWeeks(label:unknown):WeekRange|null {
 if(typeof label!=='string')return null;
 const m=/^\s*SEMANA(?:S)?\s+(\d{1,2})(?:\s*[-–—]\s*(\d{1,2}))?\s*$/i.exec(label);if(!m)return null;
 return checkedRange(Number(m[1]),Number(m[2]??m[1]));
}
function checkedRange(a:number,b:number):WeekRange|null{return Number.isInteger(a)&&Number.isInteger(b)&&a>=1&&b<=15&&a<=b?[a,b]:null;}
/** Nominal teaching weeks, not a calendar of actual dated attendance. Explicit periods win. */
export function resolveTeachingRange(course:CourseGroup|undefined,semester:SemesterId,periodId:string|undefined,semesterLabel='SEMANA 1-15'):WeekRange|null {
 const cfg=course?.semesters[semester];if(!cfg?.enabled)return null;
 if(periodId){const matches=(cfg.weekPeriods??[]).filter(p=>p.id===periodId);return matches.length===1?checkedRange(matches[0].startWeek,matches[0].endWeek):null;}
 if(cfg.weekPeriods?.length)return null;
 return parseTeachingWeeks(cfg.weeksLabel??semesterLabel);
}
export function sessionTeachingRange(state:AppState,s:ScheduledSession):WeekRange|null{return resolveTeachingRange(state.courses.find(c=>c.id===s.courseId),s.semesterId,s.periodId,state.config.semesters[s.semesterId].weeksLabel);}
export function sessionInTeachingWeek(state:AppState,s:ScheduledSession,week:number):boolean{const r=sessionTeachingRange(state,s);return Number.isInteger(week)&&!!r&&r[0]<=week&&week<=r[1];}
/** Resolve inherited semester labels in local read-only indexes for legacy callers. */
export function calendarCourseIndex(state:AppState):Map<string,CourseGroup>{return new Map(state.courses.map(c=>[c.id,{...c,semesters:{S1:{...c.semesters.S1,weeksLabel:c.semesters.S1.weeksLabel??state.config.semesters.S1.weeksLabel},S2:{...c.semesters.S2,weeksLabel:c.semesters.S2.weeksLabel??state.config.semesters.S2.weeksLabel}}}]));}
export function academicCalendarSummary(state:AppState,semester:SemesterId){
 const groups=state.courses.filter(c=>c.semesters[semester].enabled).map(c=>{const cfg=c.semesters[semester];const periods=cfg.weekPeriods?.length?cfg.weekPeriods.map(p=>({id:p.id,label:p.weeksLabel,range:resolveTeachingRange(c,semester,p.id,state.config.semesters[semester].weeksLabel)})):[{id:'',label:cfg.weeksLabel??state.config.semesters[semester].weeksLabel,range:resolveTeachingRange(c,semester,undefined,state.config.semesters[semester].weeksLabel)}];return {id:c.id,name:c.fullTitle,periods,notes:[cfg.headerNote,cfg.postTableNote,cfg.footnote].filter(Boolean)};});
 const rows=state.sessions.filter(s=>s.semesterId===semester);const ranges=rows.map(s=>({id:s.id,range:sessionTeachingRange(state,s)}));
 return {semester,groups,nonTeachingPeriods:(state.config.nonTeachingPeriods??[]).filter(p=>p.semesterId===semester),uncertainIds:ranges.filter(x=>!x.range).map(x=>x.id),weeks:Array.from({length:15},(_,i)=>({week:i+1,records:ranges.filter(x=>x.range&&x.range[0]<=i+1&&i+1<=x.range[1]).length}))};
}
