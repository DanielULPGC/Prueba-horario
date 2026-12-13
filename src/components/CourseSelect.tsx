import type { AppState } from '../types/schedule';

/** Selector de grupo ordenado por titulación, con etiqueta visible. */
export function CourseSelect({ id, label, state, value, onChange, placeholder }: {
  id: string; label: string; state: AppState; value: string;
  onChange: (courseId: string) => void; placeholder: string;
}) {
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="block text-sm font-medium text-slate-700 mb-1">{label}</label>
      <select id={id} value={value} onChange={(e) => onChange(e.target.value)}
        className="w-full min-h-11 rounded-lg border border-slate-400 bg-white px-3 text-sm text-slate-900">
        <option value="">{placeholder}</option>
        {state.degrees.map((degree) => (
          <optgroup key={degree.id} label={degree.shortName}>
            {state.courses.filter((c) => c.degreeId === degree.id).map((c) => <option key={c.id} value={c.id}>{c.fullTitle}</option>)}
          </optgroup>
        ))}
      </select>
    </div>
  );
}
