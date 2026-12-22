import type {AppState,SemesterId} from '../types/schedule';
import {fitsAllWeeks,outdatedDates,semesterCalendar} from './teachingDates';
import {teamOf} from './teachingTeam';
import {describeChange,staleChanges} from './subjectDateChanges';

export type PendingTarget='calendar'|'professors'|'conflicts'|'exams';
/** Un paso de la guía del curso. done = null: opcional, no se puede saber si está hecho. */
export type Check={id:string;title:string;detail:string;done:boolean|null;target:PendingTarget;action:string;items:string[]};
const SEMESTERS:SemesterId[]=['S1','S2'];
const semName=(s:SemesterId)=>s==='S1'?'1.er semestre':'2.º semestre';
export const MAX_LISTED=40;

/** Asignaturas que tienen clase y ningún docente (ni equipo, ni persona en sus sesiones). */
export function subjectsWithoutTeacher(state:AppState):string[]{
 const withClass=new Set<string>(),withPerson=new Set<string>();
 for(const x of state.sessions){withClass.add(x.subjectId);if(x.professorId)withPerson.add(x.subjectId);}
 const courses=new Map(state.courses.map(c=>[c.id,c.fullTitle]));
 return state.subjects.filter(s=>withClass.has(s.id)&&!withPerson.has(s.id)&&teamOf(s).length===0)
  .map(s=>`${s.semesterId} · ${s.name} · ${courses.get(s.courseId)??s.courseId}`).sort((a,b)=>a.localeCompare(b,'es'));
}

/** Guía del curso: lo que falta antes de repartir el horario. Todo se calcula del estado, sin guardar nada. */
export function courseChecks(state:AppState,conflictErrors:number):Check[]{
 const out:Check[]=[];
 out.push({id:'official',title:'Calendario oficial de la ULPGC (PDF)',done:null,target:'calendar',action:'Abrir Calendario',items:[],
  detail:'Opcional. Al subir el PDF se rellenan las fechas de cada semestre y las vacaciones. Los festivos del BOE y del BOC no vienen en él.'});

 const exams=state.config.exams??[];
 out.push({id:'exams',title:'Calendario de exámenes',done:exams.length>0?true:null,target:'exams',action:'Abrir Exámenes',items:[],
  detail:exams.length>0?`${exams.length} exámenes en el calendario; se descargan en PDF, Excel o .ics.`:'Opcional. Créelos en la aplicación o suba los PDF de cada titulación y saldrán en las exportaciones del calendario (.ics).'});

 const bad=SEMESTERS.filter(s=>{const c=semesterCalendar(state,s);return !c||!fitsAllWeeks(c);});
 out.push({id:'range',title:'Fechas de los semestres',done:bad.length===0,target:'calendar',action:'Abrir Calendario',items:[],
  detail:bad.length===0?'Las fechas se leen y caben las 15 semanas lectivas.':`Revise ${bad.map(semName).join(' y ')}: las fechas no se leen o no caben las 15 semanas lectivas.`});

 const holidays=SEMESTERS.map(s=>(state.config.nonTeachingPeriods??[]).filter(p=>p.semesterId===s).length);
 out.push({id:'holidays',title:'Festivos y días sin clase',done:holidays.every(n=>n>0),target:'calendar',action:'Abrir Calendario',items:[],
  detail:`1.er semestre: ${holidays[0]}. 2.º semestre: ${holidays[1]}.${holidays.every(n=>n>0)?'':' Añada los que falten; cópielos del calendario académico oficial.'}`});

 const outdated=outdatedDates(state);
 out.push({id:'periods',title:'Fechas de los periodos',done:outdated.length===0,target:'calendar',action:'Abrir Calendario',items:[],
  detail:outdated.length===0?'Coinciden con el calendario.':`${outdated.length} fecha${outdated.length===1?'':'s'} de periodos no coinciden con el calendario. Se actualizan desde «Calendario».`});

 const noTeacher=subjectsWithoutTeacher(state);
 out.push({id:'teachers',title:'Profesorado de cada asignatura',done:noTeacher.length===0,target:'professors',action:'Abrir Docentes',
  items:noTeacher.slice(0,MAX_LISTED).concat(noTeacher.length>MAX_LISTED?[`… y ${noTeacher.length-MAX_LISTED} más`]:[]),
  detail:noTeacher.length===0?'Todas las asignaturas con clase tienen docente.':`${noTeacher.length} asignatura${noTeacher.length===1?'':'s'} con clase y sin docente. Puede dejarlas así y completarlas después.`});

 out.push({id:'conflicts',title:'Solapamientos del horario',done:conflictErrors===0,target:'conflicts',action:'Abrir Conflictos',items:[],
  detail:conflictErrors===0?'Sin solapamientos detectados.':`${conflictErrors} solapamiento${conflictErrors===1?'':'s'} por revisar.`});

 if((state.config.subjectDateChanges??[]).length>0){
  const stale=staleChanges(state);
  out.push({id:'changes',title:'Cambios puntuales de asignaturas',done:stale.length===0,target:'calendar',action:'Abrir Calendario',items:stale.map(c=>describeChange(state,c)),
   detail:stale.length===0?'Todos los cambios puntuales caen en un día de clase.':`${stale.length} cambio${stale.length===1?'':'s'} sin efecto: esa fecha ya no es día de clase. Quítelos desde «Calendario».`});
 }
 return out;
}
export const pendingCount=(checks:Check[])=>checks.filter(c=>c.done===false).length;
