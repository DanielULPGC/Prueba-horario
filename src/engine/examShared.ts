import type {AppState,ExamEntry,Subject} from '../types/schedule';

/** Asignaturas que varias titulaciones cursan en la misma clase (por ejemplo, Primaria y Doble Grado): su examen es el mismo. */
export function sharedOffers(state:AppState){
 const byId=new Map(state.subjects.map(s=>[s.id,s]));
 const byKey=new Map<string,Subject[]>();
 for(const s of state.subjects)if(s.sharedOfferKey)(byKey.get(s.sharedOfferKey)??byKey.set(s.sharedOfferKey,[]).get(s.sharedOfferKey)!).push(s);
 const keys=(subjectIds:string[])=>new Set(subjectIds.map(id=>byId.get(id)?.sharedOfferKey).filter((k):k is string=>!!k));
 const partners=(subjectIds:string[],degreeId:string)=>[...keys(subjectIds)].flatMap(k=>byKey.get(k)!).filter(s=>s.degreeId!==degreeId);
 return {
  /** Las mismas clases en otras titulaciones. */
  partners,
  /** Cursos a los que afecta el examen, incluidos los de otras titulaciones que comparten la clase. */
  affected:(subjects:Subject[])=>[...new Set([...subjects.map(s=>s.courseId),...[...keys(subjects.map(s=>s.id))].flatMap(k=>byKey.get(k)!).map(s=>s.courseId)])],
  /** Dos exámenes de titulaciones distintas que son el mismo. */
  sameExam:(a:ExamEntry,b:ExamEntry)=>{if(a.degreeId===b.degreeId||a.call!==b.call)return false;const k=keys(a.subjectIds);return [...keys(b.subjectIds)].some(x=>k.has(x));},
  keys,
 };
}
export type SharedOffers=ReturnType<typeof sharedOffers>;

/** Fecha, hora, aula y modalidad de un examen: lo que tienen en común los de una clase compartida. */
export function placeOf(e:ExamEntry):Partial<ExamEntry>&{date:string}{
 return {date:e.date,...(e.startHour!==undefined&&e.endHour!==undefined?{startHour:e.startHour,endHour:e.endHour}:e.hourText?{hourText:e.hourText}:{}),...(e.room?{room:e.room}:{}),...(e.roomId?{roomId:e.roomId}:{}),...(e.oral?{oral:true}:{})};
}

/** El mismo examen para las otras titulaciones de la clase que aún no lo tienen en esa convocatoria. */
export function mirrorExam(state:AppState,entry:ExamEntry,exams:ExamEntry[],offers:SharedOffers=sharedOffers(state)):ExamEntry[]{
 const done=new Set(exams.filter(e=>e.call===entry.call).flatMap(e=>e.subjectIds));
 const byDegree=new Map<string,Subject[]>();
 for(const s of offers.partners(entry.subjectIds,entry.degreeId))if(!done.has(s.id))(byDegree.get(s.degreeId)??byDegree.set(s.degreeId,[]).get(s.degreeId)!).push(s);
 const ids=new Set([entry.id,...exams.map(e=>e.id)]);
 return [...byDegree].map(([degreeId,subs])=>{
  const base=`${entry.id.slice(0,55)}-${degreeId.replace(/^deg-/,'').slice(0,18)}`;
  let id=base;for(let n=2;ids.has(id);n++)id=`${base}-${n}`;ids.add(id);
  const courseIds=[...new Set(subs.map(s=>s.courseId))];
  const groups=courseIds.map(id=>state.courses.find(c=>c.id===id)?.groupCode).filter((g):g is string=>!!g);
  return {id,degreeId,call:entry.call,...placeOf(entry),subjectName:entry.subjectName,subjectIds:subs.map(s=>s.id),courseIds,...(groups.length?{groups}:{}),source:entry.source};
 });
}
