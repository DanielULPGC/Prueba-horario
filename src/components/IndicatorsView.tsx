import {useMemo,useState} from 'react';
import type {AppState,SemesterId} from '../types/schedule';
import {academicDashboard} from '../engine/academicDashboard';
import type {SemesterLedger} from '../engine/weeklyLedger';
import {button,card,DataTable,download,Field,field,SemesterWeek} from './weeklyShared';
import {currentWeek} from '../engine/teachingDates';

const num=(n:number)=>n.toLocaleString('es-ES',{maximumFractionDigits:2});
const percent=(part:number,whole:number)=>whole?num(100*part/whole)+' %':'No evaluable';
const cellLabels:Record<string,string>={teaching:'Docencia',reserved:'Reserva',maintenance:'Mantenimiento',unknown:'Incierta',free:'Sin registro'};

export function IndicatorsView({state,semester,onSemester,ledger,versions}:{state:AppState;semester:SemesterId;onSemester:(s:SemesterId)=>void;ledger?:SemesterLedger;versions:number}){
 const [week,setWeek]=useState(()=>currentWeek(state,semester)),[degree,setDegree]=useState('');
 const result=useMemo(()=>{try{return {report:academicDashboard(state,semester,week,ledger),error:''};}catch(e){return {report:null,error:e instanceof Error?e.message:String(e)};}},[state,semester,week,ledger]);
 const r=result.report;
 return <div className="space-y-4">
  <section className={card}>
   <header><h2 className="text-xl font-semibold text-[#005A8C]">Indicadores del horario</h2><p className="text-sm text-slate-600">Recuentos calculados a partir de los registros. No miden asistencia real ni certifican cumplimiento curricular.</p></header>
   <div className="grid gap-3 sm:grid-cols-3"><SemesterWeek state={state} semester={semester} onSemester={onSemester} week={week} onWeek={setWeek}/><Field label="Titulación del detalle"><select className={field} value={degree} onChange={e=>setDegree(e.target.value)}><option value="">Todas</option>{state.degrees.map(d=><option key={d.id} value={d.id}>{d.name}</option>)}</select></Field></div>
   {result.error&&<p role="alert" className="text-sm text-red-700">No se pudieron calcular: {result.error}</p>}
   {r&&<div className="grid grid-cols-2 gap-2 lg:grid-cols-3">{[
    ['Ofertas con sesiones',`${r.coverage.scheduledOffers} de ${r.coverage.offers}`,'Presencia en el horario, no completitud'],
    ['Ofertas sin docente',num(r.coverage.offers-r.coverage.assignedOffers),'Según el titular registrado'],
    ['Sesiones sin docente',num(r.coverage.records-r.coverage.assignedRecords),'Del semestre'],
    ['Hallazgos del validador',num(r.issueCount),'No equivale a número de sesiones'],
    ['Ocupación de aulas',percent(r.occupancy.occupiedMinutes,r.occupancy.availableMinutes),`Semana ${r.week}, sobre las franjas configuradas`],
    ['Versiones guardadas',num(versions),'En este navegador'],
   ].map(([label,value,detail])=><div key={label} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-slate-600">{label}</p><strong className="text-xl">{value}</strong><p className="text-[11px] text-slate-600">{detail}</p></div>)}</div>}
  </section>
  {r&&<>
   <section className={card}><h3 className="font-semibold">Cobertura por titulación</h3><DataTable label="Cobertura por titulación" headers={['Titulación','Ofertas','Con sesiones','Con titular','Sesiones','Con docente']} rows={r.degrees.map(d=>[d.name,d.offers,d.scheduledOffers,d.assignedOffers,d.records,d.assignedRecords])}/></section>
   <section className={card}><h3 className="font-semibold">Detalle por grupo</h3><DataTable label="Cobertura por grupo" headers={['Grupo','Ofertas','Con sesiones','Con titular','Sesiones','Con docente']} rows={r.groups.filter(g=>!degree||g.degreeId===degree).map(g=>[g.name,g.offers,g.scheduledOffers,g.assignedOffers,g.records,g.assignedRecords])}/></section>
   <section className={card}><h3 className="font-semibold">Calidad del semestre</h3><DataTable label="Indicadores de calidad" headers={['Indicador','Valor']} rows={[['Horas de huecos en turnos evaluables',num(r.quality.gapMinutes/60)],['Cambios de edificio',r.quality.buildingSwitches],['Turnos de grupo evaluados',r.quality.assessedGroupShifts],['Turnos de grupo excluidos',r.quality.excludedGroupShifts],['Sesiones no evaluables',r.quality.unassessedSessions],['Ofertas sin requisitos de periodo vigentes',r.quality.missingOffers],['Bloques pendientes según requisitos documentados',r.quality.documentedRows?r.quality.missingBlocks:'No evaluable'],['Bloques en exceso según requisitos documentados',r.quality.documentedRows?r.quality.excessBlocks:'No evaluable']]}/></section>
   <section className={card}><h3 className="font-semibold">Ocupación por edificio · semana {r.week}</h3><DataTable label="Ocupación por edificio" headers={['Edificio','Aulas','Horas ocupadas','Horas teóricas','Ocupación','Registros inciertos']} rows={r.occupancy.buildings.map(b=>[b.building,b.rooms,num(b.occupiedMinutes/60),num(b.availableMinutes/60),percent(b.occupiedMinutes,b.availableMinutes),b.uncertainCount])}/></section>
   <section className={card}><h3 className="font-semibold">Hallazgos del validador</h3><p className="text-xs">Asistencia: {r.attendance.verified} registros con cifra verificada, {r.attendance.estimated} estimada y {r.attendance.unknown} desconocida.</p><DataTable label="Hallazgos por código" headers={['Código','Hallazgos']} rows={r.issues.map(i=>[i.code,i.count])}/></section>
   <section className={card}><h3 className="font-semibold">Carga docente</h3><p className="text-xs">{r.coverage.registeredTeachers} docentes registrados, {r.coverage.activeTeachers} con sesiones en el semestre.</p><DataTable label="Carga docente" headers={['Docente','Horas del semestre','Pico semanal','Máximo configurado','Semanas sobre el límite','Registros inciertos']} rows={r.teachers.map(t=>[t.name,num(t.minutes/60),num(t.peakMinutes/60),t.limit||'Sin límite',t.overloadedWeeks,t.uncertain])}/></section>
   <section className={card}><h3 className="font-semibold">Incidencias y reservas</h3><p className="text-xs">{r.exceptional.incidents} incidencias y {r.exceptional.reservations} reservas en el semestre.</p>
    {r.exceptional.errors.length?<p role="alert" className="text-xs text-amber-800">No evaluable: {r.exceptional.errors.join('; ')}</p>:r.exceptional.cells&&<DataTable label="Estado de las franjas de aula" headers={['Estado','Combinaciones de aula y franja']} rows={Object.entries(r.exceptional.cells).map(([k,n])=>[cellLabels[k]??k,n])}/>}
    <button type="button" className={button} onClick={()=>download(JSON.stringify(r,null,2),`educ_indicadores_${r.semester}_semana${r.week}.json`)}>Descargar indicadores</button></section>
  </>}
 </div>;
}
