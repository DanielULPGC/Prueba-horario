import {useMemo,useState} from 'react';
import type {AppState,DayId,RoomType,SemesterId} from '../types/schedule';
import {DAY_LABELS,ROOM_TYPE_LABELS} from '../types/schedule';
import {reservationLabels,reservationWeek,searchReservationRooms,validateReservations,type ReservationKind,type ReservationRequest} from '../engine/roomReservations';
import {ledgerStatus,semesterAnchor} from '../engine/weeklyLedger';
import type {WeeklyStore} from '../store/useWeeklyLedgers';
import {button,card,DataTable,Field,field,LedgerBar,primary,SemesterWeek,weekOptions} from './weeklyShared';
import {currentWeek,weekLong,weekShort} from '../engine/teachingDates';

const statusLabels={free:'Sin registro',teaching:'Docencia',unknown:'Incierta',reserved:'Reserva',maintenance:'Bloqueo'} as const;
const statusStyles={free:'',teaching:'bg-[#005A8C]/15',unknown:'bg-amber-100',reserved:'bg-emerald-100',maintenance:'bg-slate-300'} as const;

export function ReservationsView({state,semester,onSemester,weekly,notify}:{state:AppState;semester:SemesterId;onSemester:(s:SemesterId)=>void;weekly:WeeklyStore;notify:(m:string)=>void}){
 const [week,setWeek]=useState(()=>currentWeek(state,semester)),[title,setTitle]=useState(''),[kind,setKind]=useState<ReservationKind>('meeting'),[start,setStart]=useState(()=>currentWeek(state,semester)),[end,setEnd]=useState(()=>currentWeek(state,semester));
 const [day,setDay]=useState<DayId>(state.config.activeDays[0]),[slotId,setSlotId]=useState(state.config.timeSlots[0]?.id??''),[attendees,setAttendees]=useState(''),[building,setBuilding]=useState(''),[type,setType]=useState('');
 const [found,setFound]=useState<{basis:unknown[];request:ReservationRequest;errors:string[];rooms:AppState['rooms']}|null>(null);
 const ledger=weekly.ledgers[semester],status=ledgerStatus(state,semester,ledger),incidents=ledger?.incidents??[],reservations=ledger?.reservations??[];
 const basis=[state,ledger,semester,title,kind,start,end,day,slotId,attendees,building,type];
 const results=found&&found.basis.every((x,i)=>x===basis[i])?found:null;
 const calendar=useMemo(()=>{if(status==='stale')return null;try{return reservationWeek(state,semester,week,reservations,incidents);}catch(e){return {errors:[e instanceof Error?e.message:String(e)],rooms:[]};}},[state,semester,week,ledger,status]);
 const roomName=(id:string)=>state.rooms.find(r=>r.id===id)?.name??id;
 const slotLabel=(id:string)=>state.config.timeSlots.find(t=>t.id===id)?.label??id;
 const shown=(calendar?.rooms??[]).filter(r=>(!building||r.room.building===building)&&(!type||r.room.type===type));
 const search=()=>{
  const request:ReservationRequest={id:`res-${crypto.randomUUID()}`,semester,startWeek:start,endWeek:end,day,slotId,kind,title:title.trim(),attendees:kind==='maintenance'?0:attendees.trim()?Number(attendees):0};
  const result=searchReservationRooms(state,semester,request,reservations,incidents,{building,type:(type||undefined) as RoomType|undefined});
  setFound({basis,request,errors:result.errors,rooms:result.rooms});
 };
 const reserve=(roomId:string)=>{
  if(!results)return;
  const next=[...reservations,{...results.request,roomId}],errors=validateReservations(state,semester,next,incidents);
  if(errors.length){window.alert(errors.join('\n'));return;}
  if(!window.confirm(`¿Registrar «${results.request.title}» en ${roomName(roomId)}?`))return;
  if(weekly.setSemester(semester,{anchor:semesterAnchor(state,semester),incidents,reservations:next})){setFound(null);setTitle('');notify('Reserva de trabajo registrada.');}
 };
 return <div className="space-y-4">
  <section className={card}>
   <header><h2 className="text-xl font-semibold text-[#005A8C]">Reservas de espacios</h2><p className="text-sm text-slate-600">Registro de trabajo para reuniones, seminarios, defensas o mantenimiento. El generador de horarios respeta lo anotado aquí. No sustituye al sistema institucional de reservas ni conoce actividades anotadas fuera de esta aplicación.</p></header>
   <LedgerBar state={state} semester={semester} weekly={weekly} notify={notify}/>
   <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
    <SemesterWeek state={state} semester={semester} onSemester={onSemester} week={week} onWeek={setWeek}/>
    <div className="sm:col-span-2"><Field label="Actividad"><input className={field} maxLength={200} value={title} onChange={e=>setTitle(e.target.value)}/></Field></div>
    <Field label="Tipo"><select className={field} value={kind} onChange={e=>setKind(e.target.value as ReservationKind)}>{Object.entries(reservationLabels).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field>
    <Field label="Desde la semana"><select className={field} value={start} onChange={e=>{const w=Number(e.target.value);setStart(w);if(end<w)setEnd(w);}}>{weekOptions(state,semester)}</select></Field>
    <Field label="Hasta la semana"><select className={field} value={end} onChange={e=>setEnd(Number(e.target.value))}>{weekOptions(state,semester)}</select></Field>
    <Field label="Asistentes (opcional)"><input className={field} type="number" min="0" step="1" disabled={kind==='maintenance'} value={kind==='maintenance'?'':attendees} onChange={e=>setAttendees(e.target.value)}/></Field>
    <Field label="Día"><select className={field} value={day} onChange={e=>setDay(e.target.value as DayId)}>{state.config.activeDays.map(d=><option key={d} value={d}>{DAY_LABELS[d]}</option>)}</select></Field>
    <Field label="Franja"><select className={field} value={slotId} onChange={e=>setSlotId(e.target.value)}>{state.config.timeSlots.map(t=><option key={t.id} value={t.id}>{t.label}</option>)}</select></Field>
    <Field label="Edificio"><select className={field} value={building} onChange={e=>setBuilding(e.target.value)}><option value="">Todos</option>{[...new Set(state.rooms.map(r=>r.building))].sort().map(b=><option key={b}>{b}</option>)}</select></Field>
    <Field label="Tipo de espacio"><select className={field} value={type} onChange={e=>setType(e.target.value)}><option value="">Todos</option>{Object.entries(ROOM_TYPE_LABELS).map(([k,v])=><option key={k} value={k}>{v}</option>)}</select></Field>
   </div>
   <button type="button" className={primary} disabled={status==='stale'||weekly.blocked} onClick={search}>Buscar aulas disponibles</button>
   <div aria-live="polite" className="space-y-2">{results&&(results.errors.length?<ul className="list-disc pl-5 text-xs text-red-700">{results.errors.map(e=><li key={e}>{e}</li>)}</ul>:<><p className="text-xs">{results.rooms.length} espacios sin incompatibilidad registrada en las semanas pedidas. Elige uno para reservarlo.</p><div className="flex flex-wrap gap-2">{results.rooms.map(r=><button key={r.id} type="button" className={button} onClick={()=>reserve(r.id)}>{r.name} · {r.building}{r.capacity ? ` · ${r.capacity} plazas` : ''}</button>)}</div></>)}</div>
  </section>
  <section className={card}>
   <h3 className="font-semibold">Ocupación de la semana {week}{weekLong(state,semester,week)&&` (${weekLong(state,semester,week)})`} · {DAY_LABELS[day]}</h3>
   {!calendar?<p className="text-sm text-amber-800">Revalida el registro para ver la ocupación.</p>:calendar.errors.length?<p role="alert" className="text-sm text-red-700">{calendar.errors.join(' · ')}</p>:
    <DataTable label="Ocupación por aula y franja" headers={['Aula',...state.config.timeSlots.map(t=>t.label)]} rows={shown.map(r=>[r.room.name,...state.config.timeSlots.map(t=>{const c=r.cells.find(c=>c.day===day&&c.slotId===t.id);return c?<span className={'block rounded px-1 '+statusStyles[c.status as keyof typeof statusStyles]}>{statusLabels[c.status as keyof typeof statusLabels]}</span>:'—';})])}/>}
  </section>
  <section className={card}>
   <h3 className="font-semibold">Reservas anotadas en {semester} ({reservations.length})</h3>
   {!reservations.length&&<p className="text-xs text-slate-600">No hay reservas registradas.</p>}
   {reservations.map(r=><div key={r.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 p-2 text-xs"><div><strong>{r.title} · {reservationLabels[r.kind]}</strong><p>{roomName(r.roomId)} · {DAY_LABELS[r.day]} {slotLabel(r.slotId)} · semanas {r.startWeek}–{r.endWeek}{weekShort(state,semester,r.startWeek)&&` (desde ${weekShort(state,semester,r.startWeek)} hasta ${weekShort(state,semester,r.endWeek)})`} {r.attendees ? ` · ${r.attendees} asistentes` : ''}</p></div><button type="button" className={button} disabled={weekly.blocked} onClick={()=>{if(ledger&&window.confirm(`¿Retirar la reserva «${r.title}»?`))weekly.setSemester(semester,{...ledger,reservations:reservations.filter(x=>x.id!==r.id)});}}>Retirar</button></div>)}
  </section>
 </div>;
}
