import {resolveTeachingRange} from './academicCalendar';
import type {AppState,DayId,SemesterId,RoomType,ScheduledSession} from '../types/schedule';
import {validateState} from './stateValidation';
import {prepareRelocation,relocationCanApply} from './sessionRelocation';
type Interval={start:number;end:number};
export const unionMinutes=(rows:Interval[])=>{let end=-Infinity,total=0;for(const x of [...rows].sort((a,b)=>a.start-b.start||a.end-b.end)){total+=Math.max(0,x.end-Math.max(x.start,end));end=Math.max(end,x.end);}return total;};
const minutes=(t:{startHour:number;endHour:number})=>({start:Math.round(t.startHour*60),end:Math.round(t.endHour*60)});
const intersection=(a:Interval,b:Interval)=>({start:Math.max(a.start,b.start),end:Math.min(a.end,b.end)});
const intersects=(a:Interval,b:Interval)=>a.start<b.end&&b.start<a.end;
export type RoomFilter={building?:string;type?:RoomType;minimum?:number};
/** Occupancy observed in the schedule, not a reservation system. Unknown periods block a free claim. */
export function roomOccupancy(state:AppState,semester:SemesterId,week:number,filter:RoomFilter={}){
 const valid=validateState(state);if(!valid.valid)throw Error(valid.error);
 if(!['S1','S2'].includes(semester)||!Number.isInteger(week)||week<1||week>15)throw Error('Semana o semestre inválido.');
 if(filter.minimum!==undefined&&(!Number.isSafeInteger(filter.minimum)||filter.minimum<0))throw Error('Capacidad mínima inválida.');
 const slots=state.config.timeSlots,days=state.config.activeDays,slotMap=new Map(slots.map(t=>[t.id,minutes(t)])),courseMap=new Map(state.courses.map(c=>[c.id,c]));
 const window=slots.map(minutes),daily=unionMinutes(window),denominator=daily*days.length;
 const byRoom=new Map<string,{known:ScheduledSession[];uncertain:ScheduledSession[]}>();
 let outsideDays=0;
 for(const s of state.sessions.filter(s=>s.semesterId===semester)){
  const range=resolveTeachingRange(courseMap.get(s.courseId),semester,s.periodId,state.config.semesters[semester].weeksLabel);
  const uncertain=!range;
  if(range&&(week<range[0]||week>range[1]))continue;
  if(!days.includes(s.day))outsideDays++;
  const r=byRoom.get(s.roomId)??{known:[],uncertain:[]};(uncertain?r.uncertain:r.known).push(s);byRoom.set(s.roomId,r);
 }
 const rooms=state.rooms.filter(r=>(!filter.building||r.building===filter.building)&&(!filter.type||r.type===filter.type)&&r.capacity>=(filter.minimum??0)).map(room=>{
  const {known,uncertain}=byRoom.get(room.id)??{known:[],uncertain:[]};
  const cells=days.flatMap(day=>slots.map(t=>{
   const time=slotMap.get(t.id)!,rows=known.filter(s=>s.day===day&&intersects(slotMap.get(s.slotId)!,time)),unknown=uncertain.filter(s=>s.day===day&&intersects(slotMap.get(s.slotId)!,time));
   const occupiedMinutes=unionMinutes(rows.map(s=>intersection(slotMap.get(s.slotId)!,time)));
   return {day,slotId:t.id,occupiedMinutes,duration:time.end-time.start,sessionIds:rows.map(s=>s.id),uncertainIds:unknown.map(s=>s.id),status:unknown.length?'unknown' as const:occupiedMinutes?'occupied' as const:'free' as const};
  }));
  const occupiedMinutes=days.reduce((n,day)=>n+unionMinutes(known.filter(s=>s.day===day).map(s=>slotMap.get(s.slotId)!)),0);
  return {room,cells,occupiedMinutes,availableMinutes:denominator,utilization:denominator?occupiedMinutes/denominator:null,uncertainCount:uncertain.length};
 });
 const buildings=[...new Set(rooms.map(r=>r.room.building))].map(building=>{const rows=rooms.filter(r=>r.room.building===building),occupiedMinutes=rows.reduce((n,r)=>n+r.occupiedMinutes,0),availableMinutes=denominator*rows.length;return {building,rooms:rows.length,occupiedMinutes,availableMinutes,utilization:availableMinutes?occupiedMinutes/availableMinutes:null,uncertainCount:rows.reduce((n,r)=>n+r.uncertainCount,0)};});
 return {semester,week,days,slots,rooms,buildings,denominator,outsideDays,occupiedMinutes:rooms.reduce((n,r)=>n+r.occupiedMinutes,0),availableMinutes:denominator*rooms.length};
}
export function findFreeRooms(state:AppState,semester:SemesterId,week:number,day:DayId,slotId:string,filter:RoomFilter={}){
 const report=roomOccupancy(state,semester,week,filter);if(!report.days.includes(day)||!report.slots.some(t=>t.id===slotId))throw Error('Día o franja inválidos.');
 return report.rooms.filter(r=>r.cells.some(c=>c.day===day&&c.slotId===slotId&&c.status==='free')).sort((a,b)=>a.room.capacity-b.room.capacity||a.room.name.localeCompare(b.room.name));
}
/** Check a same-time move for all weeks and linked members, not merely the displayed week. */
export function checkRoomAlternative(state:AppState,sessionId:string,roomId:string){const s=state.sessions.find(s=>s.id===sessionId);if(!s)throw Error('Sesión inexistente.');const proposal=prepareRelocation(state,sessionId,{day:s.day,slotId:s.slotId,roomId});return {proposal,compatible:relocationCanApply(proposal,state)};}
