import type {AppState,ExamEntry} from '../types/schedule';

const removedFrom=<T extends {id:string}>(prev:T[],next:T[])=>{
 if(prev===next)return null;
 const kept=new Set(next.map(x=>x.id));
 const gone=new Set(prev.filter(x=>!kept.has(x.id)).map(x=>x.id));
 return gone.size?gone:null;
};

/**
 * Exámenes y cambios puntuales apuntan a titulaciones, asignaturas, cursos, franjas y aulas. Si un cambio borra alguno,
 * lo que dependía de él se borra en el mismo paso: un estado con referencias rotas no se puede guardar ni restaurar.
 * Un examen que ya venía sin asignatura (p. ej. de una copia antigua) se conserva y se avisa en «Incidencias».
 */
export function keepReferences(prev:AppState,next:AppState):AppState{
 if(prev===next)return next;
 let {exams,subjectDateChanges}=next.config;
 if(exams?.length){
  const degrees=new Set(next.degrees.map(d=>d.id));
  const subjects=removedFrom(prev.subjects,next.subjects),courses=removedFrom(prev.courses,next.courses),rooms=removedFrom(prev.rooms,next.rooms);
  const renamed=prev.rooms===next.rooms?new Map<string,[string,string]>():new Map(next.rooms.flatMap(r=>{const old=prev.rooms.find(x=>x.id===r.id);return old&&old.name!==r.name?[[r.id,[old.name,r.name]] as [string,[string,string]]]:[];}));
  if(subjects||courses||rooms||renamed.size||prev.degrees!==next.degrees||prev.config.exams!==exams){
   let changed=false;
   const list:ExamEntry[]=[];
   for(const e of exams){
    if(!degrees.has(e.degreeId)){changed=true;continue;}
    let x=e;
    if(subjects?.size&&x.subjectIds.some(id=>subjects.has(id))){
     const subjectIds=x.subjectIds.filter(id=>!subjects.has(id));
     if(!subjectIds.length){changed=true;continue;}
     x={...x,subjectIds};
    }
    if(courses&&x.courseIds.some(id=>courses.has(id)))x={...x,courseIds:x.courseIds.filter(id=>!courses.has(id))};
    if(x.roomId&&rooms?.has(x.roomId)){const {roomId:_id,room:_room,...rest}=x;x=rest;}
    const name=x.roomId?renamed.get(x.roomId):undefined;
    if(name&&x.room===name[0])x={...x,room:name[1]};
    if(x!==e)changed=true;
    list.push(x);
   }
   if(changed)exams=list;
  }
 }
 if(subjectDateChanges?.length&&(prev.subjects!==next.subjects||prev.config!==next.config)){
  const subjects=new Set(next.subjects.map(s=>s.id)),slots=new Set(next.config.timeSlots.map(t=>t.id));
  const list=subjectDateChanges.filter(c=>subjects.has(c.subjectId)&&(c.slotId===undefined||slots.has(c.slotId)));
  if(list.length!==subjectDateChanges.length)subjectDateChanges=list;
 }
 return exams===next.config.exams&&subjectDateChanges===next.config.subjectDateChanges?next:{...next,config:{...next.config,exams,subjectDateChanges}};
}

/** Qué se perdería al borrar un elemento, en palabras, para pedir confirmación. */
export function deletionSummary(state:AppState,kind:'degree'|'course'|'subject'|'room',id:string):string{
 const n=(count:number,one:string,many:string)=>count?[`${count} ${count===1?one:many}`]:[];
 const exams=state.config.exams??[];
 if(kind==='room'){
  const sessions=state.sessions.filter(s=>s.roomId===id||s.parallelRoomId===id).length,own=exams.filter(e=>e.roomId===id).length;
  const parts=[...n(sessions,'clase pasará al aula habitual del curso o a otra libre','clases pasarán al aula habitual de su curso o a otra ordinaria'),...n(own,'examen quedará sin aula','exámenes quedarán sin aula')];
  return parts.join(' y ');
 }
 const subjects=new Set(state.subjects.filter(s=>kind==='degree'?s.degreeId===id:kind==='course'?s.courseId===id:s.id===id).map(s=>s.id));
 const sessions=state.sessions.filter(s=>subjects.has(s.subjectId)).length;
 const lost=exams.filter(e=>(kind==='degree'&&e.degreeId===id)||(e.subjectIds.some(x=>subjects.has(x))&&e.subjectIds.every(x=>subjects.has(x)))).length;
 return [...(kind==='degree'?n(state.courses.filter(c=>c.degreeId===id).length,'curso','cursos'):[]),...(kind==='subject'?[]:n(subjects.size,'asignatura','asignaturas')),...n(sessions,'clase','clases'),...n(lost,'examen','exámenes')].join(', ');
}
