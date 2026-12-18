import { useState } from 'react';
import type { AppState, SemesterId } from '../types/schedule';
import { baseYearOf, buildCalendar, fitsAllWeeks, fromIso, parseSpanishDateRange, toIso } from '../engine/teachingDates';
import { semesterRangeText } from './CalendarView';
import { Dialog } from './Dialog';

export type NewCourse = { year: string; S1: string; S2: string };

const nextYear = (current: string) => {
  const base = baseYearOf(current);
  return base === null ? '' : `${base + 1}-${base + 2}`;
};
/** Propuesta: las mismas fechas 52 semanas después, para conservar el día de la semana. */
function proposal(state: AppState, semester: SemesterId): [string, string] {
  const base = baseYearOf(state.config.academicYear);
  if (base === null) return ['', ''];
  try {
    const range = parseSpanishDateRange(state.config.semesters[semester].dateRange, base, semester);
    if (!range) return ['', ''];
    const later = (d: Date) => toIso(new Date(d.getTime() + 364 * 86400000));
    return [later(range.start), later(range.end)];
  } catch { return ['', '']; }
}
const input = 'block w-full mt-1 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg';

export function NewCourseDialog({ state, onClose, onConfirm }: { state: AppState; onClose: () => void; onConfirm: (v: NewCourse) => Promise<void> }) {
  const [year, setYear] = useState(() => nextYear(state.config.academicYear));
  const [dates, setDates] = useState(() => ({ S1: proposal(state, 'S1'), S2: proposal(state, 'S2') }));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const check = (s: SemesterId) => {
    const result = semesterRangeText(year.trim(), s, dates[s][0], dates[s][1]);
    if ('error' in result) return result;
    return fitsAllWeeks(buildCalendar(fromIso(dates[s][0])!, fromIso(dates[s][1])!, []))
      ? result : { error: 'No caben las 15 semanas lectivas.' };
  };
  const S1 = check('S1'), S2 = check('S2');
  const problem = 'error' in S1 ? `Primer semestre: ${S1.error}` : 'error' in S2 ? `Segundo semestre: ${S2.error}` : '';
  const set = (s: SemesterId, i: 0 | 1, value: string) => setDates((d) => ({ ...d, [s]: i === 0 ? [value, d[s][1]] : [d[s][0], value] }));

  return (
    <Dialog onClose={() => !busy && onClose()} role="dialog" aria-modal="true" aria-labelledby="new-course-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <form className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl p-6 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if ('error' in S1 || 'error' in S2) return;
          setBusy(true); setError('');
          try { await onConfirm({ year: year.trim(), S1: S1.text, S2: S2.text }); }
          catch (err) { setError(err instanceof Error ? err.message : String(err)); setBusy(false); }
        }}>
        <h2 id="new-course-title" className="text-base font-bold text-slate-900">Preparar un curso nuevo</h2>
        <p className="text-sm text-slate-600">
          El horario actual se guarda como versión y sirve de punto de partida. Se quitan las incidencias, las reservas y los festivos, y se recalculan las fechas de los periodos.
        </p>
        <label className="block text-sm font-medium text-slate-700">Curso académico (por ejemplo, 2030-2031)
          <input className={`${input} font-mono`} value={year} onChange={(e) => setYear(e.target.value)} />
        </label>
        {(['S1', 'S2'] as const).map((s) => (
          <fieldset key={s} className="grid grid-cols-2 gap-3">
            <legend className="text-sm font-bold text-slate-900 pb-1">{s === 'S1' ? '1.er semestre' : '2.º semestre'}</legend>
            <label className="text-sm font-medium text-slate-700">Inicio<input type="date" className={input} value={dates[s][0]} onChange={(e) => set(s, 0, e.target.value)} /></label>
            <label className="text-sm font-medium text-slate-700">Fin<input type="date" className={input} value={dates[s][1]} onChange={(e) => set(s, 1, e.target.value)} /></label>
          </fieldset>
        ))}
        <p className="text-xs text-slate-600">Las fechas propuestas son orientativas: confírmelas con el calendario oficial. Después se abre «Pendientes» con los pasos que faltan: festivos, profesorado y comprobaciones.</p>
        {(error || problem) && <p role="alert" className="text-sm text-red-700">{error || problem}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancelar</button>
          <button type="submit" disabled={!!problem || busy} className="px-4 py-2 text-sm font-semibold text-white bg-[#005A8C] rounded-lg disabled:bg-slate-200 disabled:text-slate-600">
            {busy ? 'Preparando…' : 'Preparar curso'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
