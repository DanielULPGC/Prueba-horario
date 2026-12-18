import { useMemo, useState } from 'react';
import { Trash2 } from 'lucide-react';
import type { AppState, FacultyConfig, SemesterId } from '../types/schedule';
import { subjectClassDays } from '../engine/occurrences';
import { NOTE_MAX, dateText, describeChange, hourText, planDateChange, staleChanges } from '../engine/subjectDateChanges';

const input = 'px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg';
const card = 'bg-white border border-slate-200 rounded-xl p-5 space-y-3';

interface Props {
  state: AppState;
  semester: SemesterId;
  onApply: (patch: Partial<FacultyConfig>) => void;
  notify: (message: string) => void;
}

/** Cancelar o trasladar un día concreto de una asignatura, sin tocar el horario semanal. Se refleja en el .ics. */
export function SubjectDateChanges({ state, semester, onApply, notify }: Props) {
  const [courseId, setCourseId] = useState('');
  const [subjectId, setSubjectId] = useState('');
  const [day, setDay] = useState('');
  const [kind, setKind] = useState<'cancelled' | 'moved'>('cancelled');
  const [toDate, setToDate] = useState('');
  const [toStart, setToStart] = useState('');
  const [toEnd, setToEnd] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');

  const courses = useMemo(() => state.courses.filter((c) => c.semesters[semester].enabled && state.subjects.some((s) => s.courseId === c.id && s.semesterId === semester))
    .sort((a, b) => a.fullTitle.localeCompare(b.fullTitle, 'es')), [state, semester]);
  const subjects = useMemo(() => state.subjects.filter((s) => s.courseId === courseId && s.semesterId === semester && state.sessions.some((x) => x.subjectId === s.id))
    .sort((a, b) => a.name.localeCompare(b.name, 'es')), [state, courseId, semester]);
  const subject = subjects.find((s) => s.id === subjectId);
  const days = useMemo(() => (subject ? subjectClassDays(state, subject.id) : []), [state, subject]);
  const chosen = days.find((d) => `${d.date}|${d.session.slotId}` === day);
  const shared = !!subject?.sharedOfferKey && state.subjects.some((s) => s.id !== subject.id && s.sharedOfferKey === subject.sharedOfferKey && s.semesterId === semester);

  const changes = (state.config.subjectDateChanges ?? []).filter((c) => state.subjects.find((s) => s.id === c.subjectId)?.semesterId === semester)
    .sort((a, b) => a.date.localeCompare(b.date));
  const stale = useMemo(() => new Set(staleChanges(state).map((c) => c.id)), [state]);

  const reset = () => { setDay(''); setToDate(''); setToStart(''); setToEnd(''); setNote(''); setKind('cancelled'); setError(''); };
  const add = () => {
    if (!subject || !chosen) { setError('Elija el grupo, la asignatura y el día de clase.'); return; }
    const result = planDateChange(state, {
      subjectId: subject.id, date: chosen.date, slotId: chosen.session.slotId, kind,
      toDate: kind === 'moved' ? toDate : undefined, toStart: kind === 'moved' ? toStart : undefined, toEnd: kind === 'moved' ? toEnd : undefined, note,
    });
    if ('error' in result) { setError(result.error); return; }
    onApply({ subjectDateChanges: [...(state.config.subjectDateChanges ?? []), result.change] });
    notify('Cambio puntual guardado. Puede deshacerlo.');
    reset();
  };

  return (
    <section className={card} aria-labelledby="changes-title">
      <h3 id="changes-title" className="font-bold text-slate-900">Cambios puntuales de una asignatura</h3>
      <p className="text-sm text-slate-600">
        Cancele o traslade un día concreto de una asignatura (una visita, una huelga, un examen). El horario semanal no cambia: el cambio
        se refleja en el calendario .ics que se exporta. No se comprueban solapamientos del día nuevo con otras clases ni con el profesorado.
      </p>
      {changes.length === 0 ? <p className="text-sm text-slate-600">No hay cambios puntuales en este semestre.</p> : (
        <ul className="divide-y divide-slate-100">
          {changes.map((c) => (
            <li key={c.id} className="flex items-start justify-between gap-3 py-2 text-sm">
              <span className="min-w-0 break-words">
                {describeChange(state, c)}
                {stale.has(c.id) && <strong className="block text-amber-900">Esa fecha ya no es día de clase: el cambio no tiene efecto. Quítelo.</strong>}
              </span>
              <button type="button" aria-label={`Quitar el cambio: ${describeChange(state, c)}`} className="min-h-9 min-w-9 shrink-0 inline-flex items-center justify-center text-slate-600 hover:text-red-700"
                onClick={() => onApply({ subjectDateChanges: (state.config.subjectDateChanges ?? []).filter((x) => x.id !== c.id) })}>
                <Trash2 className="w-4 h-4" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="text-sm font-medium text-slate-700">Grupo
          <select className={`${input} block mt-1 w-full`} value={courseId} onChange={(e) => { setCourseId(e.target.value); setSubjectId(''); setDay(''); }}>
            <option value="">Elija un grupo</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.fullTitle}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">Asignatura
          <select className={`${input} block mt-1 w-full`} value={subjectId} disabled={!courseId} onChange={(e) => { setSubjectId(e.target.value); setDay(''); }}>
            <option value="">Elija una asignatura</option>
            {subjects.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700 sm:col-span-2">Día de clase
          <select className={`${input} block mt-1 w-full`} value={day} disabled={!subject} onChange={(e) => setDay(e.target.value)}>
            <option value="">{subject && days.length === 0 ? 'Esta asignatura no tiene fechas de clase' : 'Elija el día'}</option>
            {days.map((d) => <option key={`${d.date}|${d.session.slotId}`} value={`${d.date}|${d.session.slotId}`}>{dateText(d.date)} · {hourText(d.slot.startHour)}–{hourText(d.slot.endHour)}</option>)}
          </select>
        </label>
      </div>
      {shared && <p className="text-sm text-amber-900">Esta asignatura comparte clase con otros grupos: el cambio se aplica a todos.</p>}
      <fieldset className="flex flex-wrap gap-4 text-sm">
        <legend className="font-medium text-slate-700 mb-1">Qué ocurre ese día</legend>
        <label className="inline-flex items-center gap-2"><input type="radio" name="change-kind" checked={kind === 'cancelled'} onChange={() => setKind('cancelled')} /> No hay clase</label>
        <label className="inline-flex items-center gap-2"><input type="radio" name="change-kind" checked={kind === 'moved'} onChange={() => setKind('moved')} /> Se traslada a otro día</label>
      </fieldset>
      {kind === 'moved' && (
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-medium text-slate-700">Día nuevo<input type="date" className={`${input} block mt-1`} value={toDate} onChange={(e) => setToDate(e.target.value)} /></label>
          <label className="text-sm font-medium text-slate-700">Hora de inicio (opcional)<input type="time" className={`${input} block mt-1`} value={toStart} onChange={(e) => setToStart(e.target.value)} /></label>
          <label className="text-sm font-medium text-slate-700">Hora de fin (opcional)<input type="time" className={`${input} block mt-1`} value={toEnd} onChange={(e) => setToEnd(e.target.value)} /></label>
        </div>
      )}
      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium text-slate-700 grow min-w-[12rem]">Nota (opcional)
          <input className={`${input} block mt-1 w-full`} maxLength={NOTE_MAX} value={note} onChange={(e) => setNote(e.target.value)} />
        </label>
        <button type="button" onClick={add} className="min-h-10 px-4 text-sm font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E]">Añadir cambio</button>
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    </section>
  );
}
