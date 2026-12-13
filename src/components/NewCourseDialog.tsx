import { useState } from 'react';
import type { AppState } from '../types/schedule';
import { Dialog } from './Dialog';

export type NewCourse = { year: string; S1: string; S2: string };

const nextYear = (current: string) => {
  const m = /^(\d{4})-(\d{4})$/.exec(current);
  return m ? `${Number(m[1]) + 1}-${Number(m[2]) + 1}` : '';
};
const input = 'w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg';

export function NewCourseDialog({ state, onClose, onConfirm }: { state: AppState; onClose: () => void; onConfirm: (v: NewCourse) => Promise<void> }) {
  const [year, setYear] = useState(() => nextYear(state.config.academicYear));
  const [S1, setS1] = useState(state.config.semesters.S1.dateRange);
  const [S2, setS2] = useState(state.config.semesters.S2.dateRange);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const m = /^(\d{4})-(\d{4})$/.exec(year.trim());
  const valid = !!m && Number(m[2]) === Number(m[1]) + 1 && !!S1.trim() && !!S2.trim();

  return (
    <Dialog onClose={() => !busy && onClose()} role="dialog" aria-modal="true" aria-labelledby="new-course-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
      <form className="w-full max-w-md max-h-[90vh] overflow-y-auto bg-white border border-slate-200 rounded-xl shadow-xl p-6 space-y-4"
        onSubmit={async (e) => {
          e.preventDefault();
          if (!valid) return;
          setBusy(true); setError('');
          try { await onConfirm({ year: year.trim(), S1: S1.trim(), S2: S2.trim() }); }
          catch (err) { setError(err instanceof Error ? err.message : String(err)); setBusy(false); }
        }}>
        <h2 id="new-course-title" className="text-base font-bold text-slate-900">Preparar un curso nuevo</h2>
        <p className="text-sm text-slate-600">
          El horario actual se guarda como versión y sirve de punto de partida. Se quitan las incidencias, las reservas y los festivos del curso anterior.
        </p>
        <label className="block text-sm font-medium text-slate-700">Curso académico (por ejemplo, 2030-2031)
          <input className={`${input} mt-1 font-mono`} value={year} onChange={(e) => setYear(e.target.value)} />
        </label>
        <label className="block text-sm font-medium text-slate-700">Fechas del primer semestre
          <input className={`${input} mt-1`} value={S1} onChange={(e) => setS1(e.target.value)} />
        </label>
        <label className="block text-sm font-medium text-slate-700">Fechas del segundo semestre
          <input className={`${input} mt-1`} value={S2} onChange={(e) => setS2(e.target.value)} />
        </label>
        <p className="text-xs text-slate-600">Después, añada los festivos y revise las fechas de los periodos en «Titulaciones y cursos».</p>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={busy} className="px-4 py-2 text-sm border border-slate-300 rounded-lg">Cancelar</button>
          <button type="submit" disabled={!valid || busy} className="px-4 py-2 text-sm font-semibold text-white bg-[#005A8C] rounded-lg disabled:bg-slate-200 disabled:text-slate-600">
            {busy ? 'Preparando…' : 'Preparar curso'}
          </button>
        </div>
      </form>
    </Dialog>
  );
}
