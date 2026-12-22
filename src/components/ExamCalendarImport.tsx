import { useMemo, useRef, useState } from 'react';
import { FileUp, Trash2 } from 'lucide-react';
import type { AppState, ExamCallId, FacultyConfig } from '../types/schedule';
import { EXAM_CALLS, EXAM_CALL_LABEL, parseExamLayout, type ParsedExams } from '../engine/examCalendar';
import { guessDegreeId, hourLabel, planExamImport, planExams, type PlannedExam } from '../engine/examPlan';
import { readPdfLayout } from '../utils/pdfText';

const card = 'bg-white border border-slate-200 rounded-xl p-5 space-y-3';
const btn = 'min-h-10 px-4 text-sm font-semibold border border-slate-300 rounded-lg hover:bg-slate-50';
const MAX_SHOWN = 60;
const dateLabel = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}`;

interface Loaded {
  id: string;
  name: string;
  parsed: ParsedExams;
  degreeId: string;
  manual: Record<string, string[]>;
  /** Filas que el usuario ha marcado o desmarcado; las demás se importan solo si la asignación es segura. */
  forced: Record<string, boolean>;
}

const signature = (p: ParsedExams) => JSON.stringify([p.degreeText, p.rows.map((r) => [r.call, r.date, r.subject, r.groups, r.hourText, r.room])]);

interface Props {
  state: AppState;
  onApply: (patch: Partial<FacultyConfig>) => void;
  notify: (message: string) => void;
}

/** Calendario de exámenes de la Facultad (un PDF por titulación): vista previa y un único cambio que se puede deshacer. */
export function ExamCalendarImport({ state, onApply, notify }: Props) {
  const [files, setFiles] = useState<Loaded[]>([]);
  const [errors, setErrors] = useState<string[]>([]);
  const [notes, setNotes] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [filterDegree, setFilterDegree] = useState('');
  const input = useRef<HTMLInputElement>(null);

  const subjectOptions = useMemo(() => {
    const course = new Map(state.courses.map((c) => [c.id, c.fullTitle]));
    return (degreeId: string) =>
      state.subjects.filter((s) => s.degreeId === degreeId)
        .map((s) => ({ id: s.id, label: `${s.name} · ${course.get(s.courseId) ?? s.courseId}` }))
        .sort((a, b) => a.label.localeCompare(b.label, 'es'));
  }, [state.subjects, state.courses]);

  // Se recalcula con el estado actual: si cambia algo mientras se mira la vista previa, no se aplica un plan viejo.
  const plans = useMemo(() => files.map((f) => {
    const planned = f.degreeId ? planExams(state, f.degreeId, f.parsed) : [];
    const skip = new Set(planned.filter((p) => (f.forced[p.key] ?? p.status === 'ok') === false).map((p) => p.key));
    return { planned, skip };
  }), [files, state]);

  const choose = async (list: FileList | null) => {
    if (!list || list.length === 0) return;
    setBusy(true);
    const found: Loaded[] = [];
    const errs: string[] = [];
    const info: string[] = [];
    const seen = new Set(files.map((f) => signature(f.parsed)));
    for (const file of Array.from(list)) {
      try {
        const parsed = parseExamLayout(await readPdfLayout(file));
        const sig = signature(parsed);
        if (seen.has(sig)) { info.push(`«${file.name}» es idéntico a otro PDF ya cargado y se ha omitido.`); continue; }
        seen.add(sig);
        found.push({ id: `${Date.now()}-${found.length}`, name: file.name, parsed, degreeId: guessDegreeId(state, parsed.degreeText) ?? '', manual: {}, forced: {} });
      } catch (e) {
        errs.push(`«${file.name}»: ${e instanceof Error ? e.message : 'no se ha podido leer el PDF.'}`);
      }
    }
    setFiles((cur) => [...cur, ...found]);
    setErrors(errs);
    setNotes(info);
    setBusy(false);
    if (input.current) input.current.value = '';
  };
  const patchFile = (id: string, fn: (f: Loaded) => Loaded) => setFiles((cur) => cur.map((f) => (f.id === id ? fn(f) : f)));
  const discard = () => { setFiles([]); setErrors([]); setNotes([]); };

  // Cambio conjunto: cada PDF se aplica sobre el resultado del anterior.
  const combined = useMemo(() => {
    let st = state;
    let patch: Partial<FacultyConfig> | null = null;
    const warnings: string[] = [];
    let imported = 0;
    files.forEach((f, i) => {
      if (!f.degreeId) return;
      const r = planExamImport(st, f.degreeId, f.parsed, plans[i].planned, f.manual, plans[i].skip);
      warnings.push(...r.warnings);
      if (r.patch) {
        imported += r.patch.exams!.filter((e) => e.degreeId === f.degreeId).length;
        patch = { ...(patch ?? {}), ...r.patch };
        st = { ...st, config: { ...st.config, ...r.patch } };
      }
    });
    return { patch: patch as Partial<FacultyConfig> | null, warnings: [...new Set(warnings)], imported };
  }, [files, plans, state]);

  const apply = () => {
    if (!combined.patch) return;
    onApply(combined.patch);
    notify(`Se han importado ${combined.imported} exámenes. Puede deshacerlo.`);
    discard();
  };

  const exams = state.config.exams ?? [];
  const degreeName = (id: string) => state.degrees.find((d) => d.id === id)?.shortName ?? id;
  const importedDegrees = [...new Set(exams.map((e) => e.degreeId))];
  const shown = exams.filter((e) => !filterDegree || e.degreeId === filterDegree);
  const removeExams = (pred: (id: string) => boolean) => onApply({ exams: exams.filter((e) => !pred(e.id)) });

  return (
    <section className={card} aria-labelledby="exams-title">
      <h3 id="exams-title" className="font-bold text-slate-900">Calendario de exámenes</h3>
      <p className="text-sm text-slate-600">
        Suba los PDF de exámenes de la Facultad (uno por titulación; puede elegir varios a la vez). Se leen las fechas, horas, aulas y grupos de cada
        convocatoria y se asocian a las asignaturas. Verá lo que se importa antes de aplicarlo, y los exámenes salen en las exportaciones del calendario (.ics).
        Los PDF se leen en este navegador y no se envían a ningún servidor.
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <input ref={input} id="exam-pdf" type="file" multiple accept="application/pdf,.pdf" className="sr-only" onChange={(e) => void choose(e.target.files)} />
        <label htmlFor="exam-pdf" className="min-h-10 inline-flex items-center gap-1.5 px-4 text-sm font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer focus-within:ring-2 focus-within:ring-[#005A8C]">
          <FileUp className="w-4 h-4" aria-hidden="true" /> {busy ? 'Leyendo…' : 'Subir calendarios de exámenes (PDF)'}
        </label>
      </div>
      {notes.length > 0 && <ul role="status" className="list-disc pl-5 text-sm text-slate-700">{notes.map((m) => <li key={m}>{m}</li>)}</ul>}
      {errors.length > 0 && <ul role="alert" className="list-disc pl-5 text-sm text-red-700">{errors.map((m) => <li key={m}>{m}</li>)}</ul>}

      {files.length > 0 && (
        <div className="space-y-4 border-t border-slate-100 pt-3" aria-live="polite">
          <h4 className="font-semibold text-slate-900">Vista previa</h4>
          {files.map((f, i) => {
            const { planned, skip } = plans[i];
            const attention = planned.filter((p) => p.status !== 'ok');
            const included = planned.filter((p) => !skip.has(p.key) && (f.manual[p.key]?.length || p.subjectIds.length) && p.row.date).length;
            const calls = EXAM_CALLS.filter((c) => f.parsed.calls[c]);
            return (
              <div key={f.id} className="rounded-lg border border-slate-200 p-3 space-y-2">
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <p className="font-semibold text-slate-900 break-all">{f.name}</p>
                    <p className="text-sm text-slate-600">{f.parsed.degreeText || 'Titulación no indicada'} · curso {f.parsed.academicYear || 'sin indicar'} · {f.parsed.rows.length} exámenes leídos</p>
                  </div>
                  <label className="text-sm font-medium text-slate-700">Titulación
                    <select className="block mt-1 min-h-10 border border-slate-300 rounded-lg px-2 text-sm" value={f.degreeId}
                      onChange={(e) => patchFile(f.id, (x) => ({ ...x, degreeId: e.target.value, manual: {}, forced: {} }))}>
                      <option value="">Elija la titulación…</option>
                      {state.degrees.map((d) => <option key={d.id} value={d.id}>{d.shortName}</option>)}
                    </select>
                  </label>
                </div>
                {calls.length > 0 && (
                  <ul className="text-sm text-slate-700 grid sm:grid-cols-2 gap-x-6">
                    {calls.map((c: ExamCallId) => <li key={c}><strong>{EXAM_CALL_LABEL[c]}</strong>: {dateLabel(f.parsed.calls[c]!.from)} a {dateLabel(f.parsed.calls[c]!.to)}</li>)}
                  </ul>
                )}
                {f.parsed.problems.length > 0 && (
                  <details className="text-sm text-amber-900">
                    <summary className="cursor-pointer min-h-6 font-semibold">{f.parsed.problems.length} aviso{f.parsed.problems.length === 1 ? '' : 's'} al leer el PDF</summary>
                    <ul className="list-disc pl-5 mt-1">{f.parsed.problems.map((m) => <li key={m}>{m}</li>)}</ul>
                  </details>
                )}
                {!f.degreeId ? (
                  <p role="alert" className="text-sm text-red-700">No se ha podido deducir la titulación: elíjala para continuar.</p>
                ) : (
                  <>
                    <p className="text-sm text-slate-800">
                      Se importarán <strong>{included}</strong> de {planned.length} exámenes.
                      {attention.length > 0 && <> {attention.length} necesitan que usted los revise (no se importan si no los marca).</>}
                    </p>
                    {attention.length > 0 && (
                      <details className="text-sm">
                        <summary className="cursor-pointer min-h-6 font-semibold">Revisar los exámenes dudosos o sin asignatura</summary>
                        <ul className="mt-2 divide-y divide-slate-100">
                          {attention.slice(0, MAX_SHOWN).map((p) => <AttentionRow key={p.key} p={p} f={f} options={subjectOptions(f.degreeId)} patchFile={patchFile} />)}
                        </ul>
                        {attention.length > MAX_SHOWN && <p className="text-slate-600 mt-1">… y {attention.length - MAX_SHOWN} más. Se dejan sin importar.</p>}
                      </details>
                    )}
                  </>
                )}
              </div>
            );
          })}
          {combined.warnings.length > 0 && <ul className="list-disc pl-5 text-sm text-amber-900">{combined.warnings.map((m) => <li key={m}>{m}</li>)}</ul>}
          <p className="text-sm text-slate-600">Una nueva importación sustituye los exámenes anteriores de esa titulación. Compruebe las fechas con el PDF antes de aplicar.</p>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={apply} disabled={!combined.patch}
              className="min-h-10 px-4 text-sm font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] disabled:opacity-50 disabled:cursor-not-allowed">
              Importar {combined.imported} exámenes
            </button>
            <button type="button" onClick={discard} className={btn}>Descartar</button>
          </div>
        </div>
      )}

      {exams.length > 0 && (
        <div className="space-y-2 border-t border-slate-100 pt-3">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h4 className="font-semibold text-slate-900">Exámenes del calendario ({exams.length})</h4>
            <div className="flex flex-wrap items-end gap-2">
              <label className="text-sm font-medium text-slate-700">Titulación
                <select className="block mt-1 min-h-10 border border-slate-300 rounded-lg px-2 text-sm" value={filterDegree} onChange={(e) => setFilterDegree(e.target.value)}>
                  <option value="">Todas</option>
                  {importedDegrees.map((d) => <option key={d} value={d}>{degreeName(d)}</option>)}
                </select>
              </label>
              {filterDegree && <button type="button" className={btn} onClick={() => { removeExams((id) => exams.find((e) => e.id === id)?.degreeId === filterDegree); setFilterDegree(''); notify('Exámenes quitados. Puede deshacerlo.'); }}>Quitar los de esta titulación</button>}
            </div>
          </div>
          <details className="text-sm">
            <summary className="cursor-pointer min-h-6 font-semibold">Ver el listado</summary>
            <ul className="mt-2 divide-y divide-slate-100">
              {shown.slice(0, 200).map((e) => (
                <li key={e.id} className="flex items-center justify-between gap-3 py-2">
                  <span>
                    <strong>{dateLabel(e.date)}</strong> · {hourLabel(e)} · {e.subjectName}{e.oral ? ' (oral)' : ''}
                    <span className="text-slate-600"> · {degreeName(e.degreeId)} · {EXAM_CALL_LABEL[e.call]}{e.groups?.length ? ` · grupo ${e.groups.join(', ')}` : ''}{e.room ? ` · ${e.room}` : ''}</span>
                  </span>
                  <button type="button" aria-label={`Quitar el examen de ${e.subjectName} del ${dateLabel(e.date)}`} className="min-h-9 min-w-9 shrink-0 inline-flex items-center justify-center text-slate-600 hover:text-red-700"
                    onClick={() => removeExams((id) => id === e.id)}><Trash2 className="w-4 h-4" aria-hidden="true" /></button>
                </li>
              ))}
            </ul>
            {shown.length > 200 && <p className="text-slate-600 mt-1">Se muestran los 200 primeros; filtre por titulación para ver el resto.</p>}
          </details>
        </div>
      )}
    </section>
  );
}

function AttentionRow({ p, f, options, patchFile }: { p: PlannedExam; f: Loaded; options: { id: string; label: string }[]; patchFile: (id: string, fn: (f: Loaded) => Loaded) => void }) {
  const chosen = f.manual[p.key] ?? p.subjectIds;
  const on = f.forced[p.key] ?? false;
  const r = p.row;
  return (
    <li className="py-2 space-y-1">
      <label className="flex items-start gap-2">
        <input type="checkbox" className="mt-1" checked={on} disabled={!chosen.length || !r.date}
          onChange={(e) => patchFile(f.id, (x) => ({ ...x, forced: { ...x.forced, [p.key]: e.target.checked } }))} />
        <span>
          <strong>{r.date ? dateLabel(r.date) : 'sin fecha'}</strong> · {r.subject}{r.oral ? ' (oral)' : ''}
          <span className="text-slate-600"> · {r.section}{r.groups.length ? ` · grupo ${r.groups.join(', ')}` : ''}</span>
          <span className="block text-amber-900">{p.reason}</span>
        </span>
      </label>
      <label className="block pl-6 text-slate-700">Asignatura
        <select className="block mt-1 min-h-9 w-full max-w-xl border border-slate-300 rounded-lg px-2 text-sm" value={chosen[0] ?? ''}
          onChange={(e) => patchFile(f.id, (x) => ({ ...x, manual: { ...x.manual, [p.key]: e.target.value ? [e.target.value] : [] }, forced: { ...x.forced, [p.key]: !!e.target.value } }))}>
          <option value="">Ninguna (no importar)</option>
          {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
        </select>
      </label>
    </li>
  );
}
