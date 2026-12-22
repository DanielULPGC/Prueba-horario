import { useMemo, useState } from 'react';
import { Download, FileSpreadsheet, Printer } from 'lucide-react';
import type { AppState, ExamCallId, FacultyConfig } from '../types/schedule';
import { ExamCalendarImport } from './ExamCalendarImport';
import { ExamPlanner } from './ExamPlanner';
import { ExamDocument } from './ExamDocument';
import { EXAM_CALLS, EXAM_CALL_LABEL } from '../engine/examCalendar';
import { buildExamDocument, type ExamDocFilter } from '../engine/examDocument';
import { exportExamsExcel, exportExamsIcs } from '../utils/excelCsv';

const card = 'bg-white border border-slate-200 rounded-xl p-5 space-y-3';
const select = 'block mt-1 min-h-10 border border-slate-300 rounded-lg px-2 text-sm';

interface Props {
  state: AppState;
  onUpdateConfig: (patch: Partial<FacultyConfig>) => void;
  notify: (message: string) => void;
}

/** Apartado propio del calendario de exámenes: importar los PDF, revisar el listado y descargar los exámenes en .ics. */
export function ExamsView({ state, onUpdateConfig, notify }: Props) {
  const exams = state.config.exams ?? [];
  const [kind, setKind] = useState<'degree' | 'course' | 'professor'>('degree');
  const [target, setTarget] = useState('');
  const [error, setError] = useState('');

  // Solo se ofrecen los destinos que tienen algún examen.
  const options = useMemo(() => {
    if (kind === 'degree') {
      const ids = new Set(exams.map((e) => e.degreeId));
      return state.degrees.filter((d) => ids.has(d.id)).map((d) => ({ id: d.id, label: d.shortName }));
    }
    if (kind === 'course') {
      const ids = new Set(exams.flatMap((e) => e.courseIds));
      return state.courses.filter((c) => ids.has(c.id)).map((c) => ({ id: c.id, label: c.fullTitle }));
    }
    const subjectIds = new Set(exams.flatMap((e) => e.subjectIds));
    const people = new Set<string>();
    for (const s of state.subjects) {
      if (!subjectIds.has(s.id)) continue;
      if (s.professorId) people.add(s.professorId);
      (s.teamIds ?? []).forEach((id) => people.add(id));
      state.sessions.filter((x) => x.subjectId === s.id && x.professorId).forEach((x) => people.add(x.professorId));
    }
    return state.professors.filter((p) => people.has(p.id)).map((p) => ({ id: p.id, label: p.name }));
  }, [kind, exams, state.degrees, state.courses, state.subjects, state.professors, state.sessions]);
  const chosen = options.some((o) => o.id === target) ? target : (options[0]?.id ?? '');

  // Documento para PDF y Excel.
  const docDegrees = state.degrees.filter((d) => exams.some((e) => e.degreeId === d.id));
  const [docDegree, setDocDegree] = useState('');
  const [docCall, setDocCall] = useState<ExamCallId | 'all'>('all');
  const [docCourse, setDocCourse] = useState('');
  const [docError, setDocError] = useState('');
  const degreeId = docDegrees.some((d) => d.id === docDegree) ? docDegree : (docDegrees[0]?.id ?? '');
  const docCourses = state.courses.filter((c) => c.degreeId === degreeId && exams.some((e) => e.degreeId === degreeId && e.courseIds.includes(c.id)));
  const courseId = docCourses.some((c) => c.id === docCourse) ? docCourse : '';
  const filter: ExamDocFilter = useMemo(() => ({ degreeId, call: docCall, ...(courseId ? { courseId } : {}) }), [degreeId, docCall, courseId]);
  const doc = useMemo(() => buildExamDocument(state, filter), [state, filter]);
  const confirmed = () => doc.conflicts === 0 || window.confirm(`El calendario tiene ${doc.conflicts} ${doc.conflicts === 1 ? 'conflicto' : 'conflictos'} sin resolver. ¿Continuar igualmente como borrador?`);
  const toExcel = async () => {
    setDocError('');
    if (!confirmed()) return;
    try { await exportExamsExcel(state, filter); notify('Excel de exámenes descargado (borrador).'); }
    catch (e) { setDocError(e instanceof Error ? e.message : 'No se ha podido generar el Excel.'); }
  };
  const toPdf = () => { if (confirmed()) window.print(); };

  const download = () => {
    setError('');
    try { exportExamsIcs(state, { type: kind, id: chosen }); notify('Calendario de exámenes descargado (borrador).'); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se ha podido generar el calendario.'); }
  };

  return (
    <>
    <ExamDocument state={state} doc={doc} />
    <div className="no-print space-y-5 max-w-6xl">
      <div>
        <h2 className="text-xl font-bold text-slate-900">Exámenes</h2>
        <p className="text-sm text-slate-600">Calendario de exámenes de las cuatro convocatorias del curso {state.config.academicYear}: se crea y se edita aquí o se importa de los PDF de la Facultad.</p>
      </div>
      <ExamPlanner state={state} onUpdateConfig={onUpdateConfig} notify={notify} />
      <ExamCalendarImport state={state} onApply={onUpdateConfig} notify={notify} />
      <section className={card} aria-labelledby="exams-doc-title">
        <h3 id="exams-doc-title" className="font-bold text-slate-900">Documento de exámenes (PDF y Excel)</h3>
        <p className="text-sm text-slate-600">Tablas por convocatoria y curso, con fecha, hora, asignatura, grupos y aula. No incluye docentes. Sale marcado como borrador.</p>
        {exams.length === 0 ? <p className="text-sm text-amber-900">Todavía no hay exámenes en el calendario.</p> : (
          <>
            <div className="flex flex-wrap items-end gap-3">
              <label className="text-sm font-medium text-slate-700">Titulación
                <select className={select} value={degreeId} onChange={(e) => { setDocDegree(e.target.value); setDocCourse(''); }}>
                  {docDegrees.map((d) => <option key={d.id} value={d.id}>{d.shortName}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">Convocatoria
                <select className={select} value={docCall} onChange={(e) => setDocCall(e.target.value as typeof docCall)}>
                  <option value="all">Todas</option>
                  {EXAM_CALLS.map((c) => <option key={c} value={c}>{EXAM_CALL_LABEL[c]}</option>)}
                </select>
              </label>
              <label className="text-sm font-medium text-slate-700">Curso o grupo
                <select className={`${select} max-w-xs`} value={courseId} onChange={(e) => setDocCourse(e.target.value)}>
                  <option value="">Todos</option>
                  {docCourses.map((c) => <option key={c.id} value={c.id}>{c.fullTitle}</option>)}
                </select>
              </label>
              <button type="button" onClick={toPdf} disabled={!doc.total}
                className="min-h-10 inline-flex items-center gap-1.5 px-4 text-sm font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] disabled:opacity-50">
                <Printer className="w-4 h-4" aria-hidden="true" /> Imprimir o guardar en PDF
              </button>
              <button type="button" onClick={() => void toExcel()} disabled={!doc.total}
                className="min-h-10 inline-flex items-center gap-1.5 px-4 text-sm font-semibold text-slate-800 border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-50">
                <FileSpreadsheet className="w-4 h-4" aria-hidden="true" /> Descargar Excel
              </button>
            </div>
            <p className="text-sm text-slate-700" aria-live="polite">
              {doc.total === 0 ? 'No hay exámenes con esa selección.' : `${doc.total} ${doc.total === 1 ? 'examen' : 'exámenes'}${doc.unconfirmed ? `, ${doc.unconfirmed} con la hora por confirmar` : ''}${doc.conflicts ? `, ${doc.conflicts} ${doc.conflicts === 1 ? 'conflicto' : 'conflictos'} sin resolver` : ''}.`}
            </p>
          </>
        )}
        {docError && <p role="alert" className="text-sm text-red-700">{docError}</p>}
      </section>
      <section className={card} aria-labelledby="exams-export-title">
        <h3 id="exams-export-title" className="font-bold text-slate-900">Descargar los exámenes (.ics)</h3>
        <p className="text-sm text-slate-600">
          Un calendario solo con exámenes, para una titulación, un curso o un docente. Los exámenes también salen en las exportaciones de horario de cada curso y docente.
        </p>
        {exams.length === 0 ? <p className="text-sm text-amber-900">Todavía no hay exámenes en el calendario.</p> : (
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm font-medium text-slate-700">Para
              <select className={select} value={kind} onChange={(e) => { setKind(e.target.value as typeof kind); setTarget(''); }}>
                <option value="degree">Una titulación</option>
                <option value="course">Un curso o grupo</option>
                <option value="professor">Un docente</option>
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">Destino
              <select className={`${select} max-w-xs`} value={chosen} onChange={(e) => setTarget(e.target.value)}>
                {options.map((o) => <option key={o.id} value={o.id}>{o.label}</option>)}
              </select>
            </label>
            <button type="button" onClick={download} disabled={!chosen}
              className="min-h-10 inline-flex items-center gap-1.5 px-4 text-sm font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] disabled:opacity-50">
              <Download className="w-4 h-4" aria-hidden="true" /> Descargar .ics
            </button>
          </div>
        )}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </section>
    </div>
    </>
  );
}
