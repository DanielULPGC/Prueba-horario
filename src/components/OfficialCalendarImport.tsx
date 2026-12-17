import { useMemo, useRef, useState } from 'react';
import { FileUp } from 'lucide-react';
import type { AppState, FacultyConfig } from '../types/schedule';
import { parseOfficialCalendar, planCalendarImport, rangeLabel, type ParsedCalendar } from '../engine/officialCalendar';
import { readPdfLines } from '../utils/pdfText';

const card = 'bg-white border border-slate-200 rounded-xl p-5 space-y-3';
const STATUS = { new: 'se añadirá', existing: 'ya estaba', outside: 'fuera de las clases: no se guarda' } as const;

interface Props {
  state: AppState;
  onApply: (patch: Partial<FacultyConfig>) => void;
  notify: (message: string) => void;
}

/** Subida del calendario académico oficial de la ULPGC (PDF): vista previa y un único cambio que se puede deshacer. */
export function OfficialCalendarImport({ state, onApply, notify }: Props) {
  const [parsed, setParsed] = useState<ParsedCalendar | null>(null);
  const [fileName, setFileName] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  // Se recalcula con el estado actual: si algo cambia mientras se mira la vista previa, no se aplica un plan viejo.
  const plan = useMemo(() => (parsed ? planCalendarImport(state, parsed) : null), [state, parsed]);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true); setError(''); setParsed(null); setFileName(file.name);
    try {
      const lines = await readPdfLines(file);
      setParsed(parseOfficialCalendar(lines));
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se ha podido leer el PDF.');
    } finally {
      setBusy(false);
      if (input.current) input.current.value = '';
    }
  };
  const discard = () => { setParsed(null); setError(''); setFileName(''); };
  const apply = () => {
    if (!plan?.patch) return;
    onApply(plan.patch);
    notify('Calendario oficial aplicado. Puede deshacerlo.');
    discard();
  };

  return (
    <section className={card} aria-labelledby="official-title">
      <h3 id="official-title" className="font-bold text-slate-900">Calendario oficial de la ULPGC</h3>
      <p className="text-sm text-slate-600">
        Suba el PDF del calendario académico del curso (Grados). Se leerán las fechas de cada semestre y los periodos sin actividad,
        y verá lo que cambia antes de aplicarlo. El PDF se lee en este navegador y no se envía a ningún servidor.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <input ref={input} id="official-pdf" type="file" accept="application/pdf,.pdf" className="sr-only"
          onChange={(e) => void choose(e.target.files?.[0])} />
        <label htmlFor="official-pdf" className="min-h-10 inline-flex items-center gap-1.5 px-4 text-sm font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer focus-within:ring-2 focus-within:ring-[#005A8C]">
          <FileUp className="w-4 h-4" aria-hidden="true" /> {busy ? 'Leyendo…' : 'Subir el calendario oficial (PDF)'}
        </label>
        {fileName && <span className="text-sm text-slate-600 break-all">{fileName}</span>}
      </div>
      {error && <p role="alert" className="text-sm text-red-700">{error}</p>}

      {plan && (
        <div className="space-y-3 border-t border-slate-100 pt-3" aria-live="polite">
          <h4 className="font-semibold text-slate-900">Vista previa</h4>
          {plan.errors.length > 0 && (
            <ul role="alert" className="list-disc pl-5 text-sm text-red-700">{plan.errors.map((m) => <li key={m}>{m}</li>)}</ul>
          )}
          {plan.semesters.length > 0 && (
            <ul className="text-sm space-y-1">
              {plan.semesters.map((s) => (
                <li key={s.semester}>
                  <strong>{s.semester === 'S1' ? '1.er semestre' : '2.º semestre'}</strong>: {s.changed ? <>{s.previous || 'sin fechas'} → <strong>{s.text}</strong></> : <>{s.text} (ya coincide)</>}
                </li>
              ))}
            </ul>
          )}
          {plan.periods.length > 0 && (
            <ul className="text-sm space-y-1">
              {plan.periods.map((p) => (
                <li key={`${p.label}${p.startDate}`}><strong>{p.label}</strong>: {rangeLabel(p.startDate, p.endDate)} <span className="text-slate-600">({STATUS[p.status]})</span></li>
              ))}
            </ul>
          )}
          {plan.notes.length > 0 && <ul className="list-disc pl-5 text-sm text-slate-700">{plan.notes.map((m) => <li key={m}>{m}</li>)}</ul>}
          <p className="text-sm text-amber-900">
            El PDF no enumera los festivos nacionales, autonómicos ni locales (remite al BOE y al BOC): añádalos a mano abajo.
            Revise las fechas con el PDF antes de aplicar.
          </p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={apply} disabled={!plan.patch}
              className="min-h-10 px-4 text-sm font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] disabled:opacity-50 disabled:cursor-not-allowed">
              Aplicar al calendario
            </button>
            <button type="button" onClick={discard} className="min-h-10 px-4 text-sm font-semibold border border-slate-300 rounded-lg hover:bg-slate-50">Descartar</button>
          </div>
        </div>
      )}
    </section>
  );
}
