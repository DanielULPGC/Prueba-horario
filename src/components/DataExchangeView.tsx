import {readWorkbook} from '../utils/readWorkbook';
import {isTeacherFile} from '../engine/teacherImport';
import { detectConflicts } from '../engine/conflictDetector';
import {prepareGenericImport} from '../engine/importAdmission';
import { CourseSelect } from './CourseSelect';
import {PeriodCompletionEditor} from './PeriodCompletionEditor';
import {DocumentaryEditor} from './DocumentaryEditor';
import React, { useRef, useState } from 'react';
import {
  AlertTriangle,
  Calendar,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  RotateCcw,
  Upload,
} from 'lucide-react';
import { AppState, SemesterId } from '../types/schedule';
import {
  downloadImportTemplate,
  exportFullExcel,
  exportIcsCalendar,
  exportScheduleCsv,
  ParsedImportPreview,
  parseSpreadsheetFile,
  downloadGrid,
  validateImportedJsonState,
} from '../utils/excelCsv';
import { ExportChanges } from './ExportChanges';
import { recordExport } from '../utils/exportBaseline';
import { decodeFullBackup, isFullBackup, MAX_FULL_BACKUP, type FullBackup } from '../engine/fullBackup';

interface DataExchangeViewProps {
  state: AppState;
  semesterId: SemesterId;
  onImportJson: (state: AppState) => void;
  onBackup: () => void;
  onRestoreFull: (copy: FullBackup) => Promise<void>;
  onApplyDocumentary:(candidate:AppState,base:AppState)=>void;
  onApplyGenericImport:(patch:ParsedImportPreview,base:AppState)=>void;
  onResetSeed: () => void;
  onNotify: (msg: string) => void;
  onUndo: () => void;
  onTeacherFile: (file: File) => void;
}

export const DataExchangeView: React.FC<DataExchangeViewProps> = ({
  state,
  semesterId,
  onImportJson,
  onBackup,
  onRestoreFull,
  onApplyDocumentary,
  onApplyGenericImport,
  onResetSeed,
  onNotify,
  onUndo,
  onTeacherFile,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const jsonInputRef = useRef<HTMLInputElement | null>(null);
  const [preview, setPreview] = useState<ParsedImportPreview | null>(null);
  const [previewBase, setPreviewBase] = useState<AppState|null>(null);
  const [candidate, setCandidate] = useState<AppState|null>(null);
  const parseRequest=useRef(0);
  const [targetCourseId, setTargetCourseId] = useState<string>('');
  const [targetSemesterId, setTargetSemesterId] = useState<SemesterId>(semesterId);
  const [icsType, setIcsType] = useState<'course' | 'professor'>('course');
  const [exportTick, setExportTick] = useState(0);
  const [icsTargetId, setIcsTargetId] = useState<string>(state.courses[0]?.id ?? '');
  const [confirmReset, setConfirmReset] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [applied, setApplied] = useState<string | null>(null);

  const handleSpreadsheetChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const request=++parseRequest.current;
    setParseError(null);setApplied(null);
    setPreview(null);setCandidate(null);setPreviewBase(null);
    try {
      // Los listados de profesorado van a su sitio: la pantalla Docentes.
      // Word solo sirve para profesorado: se envía allí, donde se explica cualquier problema del documento.
      if (/\.docx$/i.test(file.name)) {
        if (request === parseRequest.current) onTeacherFile(file);
        return;
      }
      if (file.size <= 1024 * 1024 && await readWorkbook(file).then(isTeacherFile).catch(() => false)) {
        if (request === parseRequest.current) onTeacherFile(file);
        return;
      }
      const parsed = await parseSpreadsheetFile(file, state, {
        fallbackCourseId: targetCourseId || undefined,
        fallbackSemesterId: targetSemesterId,
      });
      if(request!==parseRequest.current)return;
      setPreview(parsed);setPreviewBase(state);
      setCandidate(prepareGenericImport(state,parsed));
    } catch (err) {
      if(request!==parseRequest.current)return;
      setParseError(
        err instanceof Error
          ? err.message
          : 'No se pudo leer el archivo seleccionado. Verifica que sea .xlsx, .xls o .csv válido (los .docx solo se admiten para profesorado).'
      );
    } finally {
      e.target.value = '';
    }
  };

  const isGrid = preview?.removedSessionIds !== undefined;
  const removedIds = new Set(preview?.removedSessionIds ?? []);
  const newConflicts = (() => {
    if (!isGrid || !candidate || !previewBase) return [];
    const key = (c: { type: string; sessionIds: string[]; detail: string }) => JSON.stringify([c.type, [...c.sessionIds].sort(), c.detail]);
    const known = new Set(detectConflicts(previewBase).filter((c) => c.severity === 'error').map(key));
    return detectConflicts(candidate).filter((c) => c.severity === 'error' && !known.has(key(c)));
  })();

  const handleApplyImport = () => {
    if(!preview||!candidate||!previewBase)return;
    if(state!==previewBase){setParseError('La vista previa ha quedado obsoleta. Vuelve a leer el archivo.');setCandidate(null);return;}
    const message=isGrid?`Se sustituirá el horario de ${preview.targets?.join('; ')}: entran ${preview.sessions.length} clases y salen ${removedIds.size}.${newConflicts.length?` Aparecen ${newConflicts.length} conflictos nuevos.`:''} Puedes deshacerlo. ¿Confirmar?`:'Se incorporarán únicamente altas nuevas al horario de trabajo. ¿Confirmar?';
    if(!window.confirm(message))return;
    try{
      prepareGenericImport(state,preview);
      onApplyGenericImport(preview,previewBase);
      setPreview(null);setCandidate(null);setPreviewBase(null);
      setApplied(isGrid?`Horario actualizado: ${preview.targets?.join('; ')}.`:'Registros añadidos.');
    }catch(err){setParseError(err instanceof Error?err.message:String(err));setCandidate(null);}
  };

  const handleJsonChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    try {
      if (file.size > MAX_FULL_BACKUP) {
        setParseError('El archivo supera el límite de 32 MB.');
        return;
      }
      const raw = JSON.parse(await file.text());
      if (isFullBackup(raw)) {
        try { await onRestoreFull(decodeFullBackup(raw)); }
        catch (err) { setParseError(err instanceof Error ? err.message : String(err)); }
        return;
      }
      if (file.size > 5 * 1024 * 1024) {
        setParseError('El archivo de horario supera el límite de 5 MB.');
        return;
      }
      const result = validateImportedJsonState(raw);
      if (!result.valid || !result.data) {
        setParseError(result.error ?? 'El archivo JSON no es válido.');
        return;
      }
      if(!window.confirm("El respaldo sustituirá el estado de trabajo completo. Descarga primero una copia del estado actual. ¿Continuar?"))return;
      onImportJson(result.data);
      onNotify('Respaldo JSON admitido en la sesión de trabajo. Comprueba los avisos de almacenamiento.');
    } catch {
      setParseError('Error al leer el archivo JSON.');
    } finally {
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      <input ref={fileInputRef} type="file" accept=".xlsx,.xls,.csv,.docx" onChange={handleSpreadsheetChange} className="hidden" />

      <section className="bg-white border border-slate-200 border-t-4 border-t-[#005A8C] rounded-xl p-5 sm:p-7 space-y-5" aria-labelledby="excel-title">
        <div>
          <h2 id="excel-title" className="text-xl font-bold text-slate-900">Cambiar un horario con Excel</h2>
          <p className="text-sm text-slate-600">Antes de aplicar nada verá qué entra, qué sale y si aparecen conflictos.</p>
        </div>
        <ol className="space-y-5">
          <li>
            <h3 className="text-sm font-bold text-slate-900 mb-2">1. Elija el grupo</h3>
            <div className="flex flex-col sm:flex-row gap-3">
              <CourseSelect id="import-course" label="Grupo" state={state} value={targetCourseId} placeholder="Elija titulación y grupo"
                onChange={(value) => { setTargetCourseId(value); parseRequest.current++; setPreview(null); setCandidate(null); }} />
              <div>
                <label htmlFor="import-semester" className="block text-sm font-medium text-slate-700 mb-1">Semestre</label>
                <select id="import-semester" value={targetSemesterId}
                  onChange={(e) => { setTargetSemesterId(e.target.value as SemesterId); parseRequest.current++; setPreview(null); setCandidate(null); }}
                  className="w-full min-h-11 rounded-lg border border-slate-400 bg-white px-3 text-sm text-slate-900">
                  <option value="S1">1.er semestre</option>
                  <option value="S2">2.º semestre</option>
                </select>
              </div>
            </div>
          </li>
          <li>
            <h3 className="text-sm font-bold text-slate-900 mb-2">2. Descargue su cuadrante y modifíquelo</h3>
            <button type="button" disabled={!targetCourseId} onClick={() => { downloadGrid(state, targetCourseId, targetSemesterId).then(() => { recordExport(state, { semester: targetSemesterId, type: 'course', id: targetCourseId }); setExportTick((t) => t + 1); onNotify('Cuadrante descargado.'); }).catch((err) => setParseError(err instanceof Error ? err.message : String(err))); }} className="inline-flex items-center gap-1.5 min-h-11 px-4 text-sm font-medium text-slate-800 bg-white border border-slate-400 rounded-lg hover:bg-slate-50 disabled:text-slate-500 disabled:border-slate-300">
              <Download className="w-4 h-4" />
              Descargar cuadrante del grupo
            </button>
            {!targetCourseId && <p className="mt-1 text-sm text-slate-600">Para descargarlo, elija antes un grupo.</p>}
          </li>
          <li>
            <h3 className="text-sm font-bold text-slate-900 mb-2">3. Súbalo</h3>
            <button type="button" onClick={() => fileInputRef.current?.click()} className="inline-flex items-center gap-1.5 min-h-11 px-4 text-sm font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E]">
              <Upload className="w-4 h-4" />
              Subir archivo Excel o CSV
            </button>
          </li>
        </ol>
        {parseError && (
          <div role="alert" className="p-3 rounded-lg border border-red-200 bg-red-50 text-sm text-red-800 flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{parseError}</span>
          </div>
        )}
        {applied && (
          <div role="status" className="p-3 rounded-lg border border-emerald-300 bg-emerald-50 text-sm text-emerald-900 flex flex-wrap items-center gap-3">
            <span className="font-semibold">{applied}</span>
            <button type="button" className="underline font-semibold min-h-6" onClick={() => { onUndo(); setApplied(null); }}>Deshacer</button>
          </div>
        )}
        <details className="border-t border-slate-100 pt-3">
          <summary className="cursor-pointer text-sm font-semibold text-slate-700">Añadir aulas, docentes o asignaturas en lista</summary>
          <div className="pt-2 space-y-2">
            <p className="text-sm text-slate-600">Las listas solo añaden registros. Súbalas con el botón del paso 3.</p>
            <button type="button" className="inline-flex items-center gap-1.5 min-h-11 px-4 text-sm font-medium text-slate-800 bg-white border border-slate-400 rounded-lg hover:bg-slate-50 disabled:text-slate-500 disabled:border-slate-300" onClick={async () => { try { await downloadImportTemplate(); onNotify('Plantilla Excel descargada.'); } catch { setParseError('No se pudo generar la plantilla Excel.'); } }}>
              <Download className="w-4 h-4" />
              Descargar plantilla
            </button>
          </div>
        </details>
      </section>

      {/* Import Validation Preview */}
      {preview && (
        <section className="bg-white border border-[#005A8C]/40 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Revise los cambios: {preview.fileName}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Formato:{' '}
                <strong className="text-slate-800">
                  {preview.detectedFormat === 'matrix'
                    ? 'Cuadrante semanal'
                    : preview.detectedFormat === 'mixed'
                    ? 'Mixto (tabular + matriz)'
                    : 'Tabular estructurado'}
                </strong>{' '}
                · Aulas: <strong className="font-mono">{preview.rooms.length}</strong> · Docentes:{' '}
                <strong className="font-mono">{preview.professors.length}</strong> · Asignaturas:{' '}
                <strong className="font-mono">{preview.subjects.length}</strong> · Sesiones:{' '}
                <strong className="font-mono">{preview.sessions.length}</strong>
              </p>
            </div>

            <span className="text-xs font-medium text-slate-600">{isGrid ? `Sustituye el horario de ${preview.targets?.join('; ')} · se mantienen ${preview.keptSessions} · salen ${removedIds.size}` : 'Solo altas · sin sobrescritura'}</span>
          </div>

          {newConflicts.length > 0 && (
            <div role="alert" className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800">
              <p className="font-semibold">Conflictos nuevos: {newConflicts.length}</p>
              <ul className="list-disc pl-5">{newConflicts.slice(0, 5).map((c, i) => <li key={i}>{c.detail}</li>)}</ul>
            </div>
          )}

          {state!==previewBase && <p className="text-xs text-red-800" role="alert">Vista previa obsoleta. Vuelve a seleccionar el archivo.</p>}
          {preview.warnings.length > 0 && (
            <div className="p-3.5 rounded-lg border border-amber-200 bg-amber-50/70 space-y-1 text-xs text-amber-900">
              <div className="font-semibold flex items-center gap-1.5">
                <AlertTriangle className="w-3.5 h-3.5" />
                Avisos de lectura ({preview.warnings.length})
              </div>
              <ul className="list-disc pl-5 space-y-0.5 max-h-40 overflow-auto">
                {preview.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </div>
          )}

          <details className="text-xs border rounded p-2">
            <summary className="cursor-pointer font-semibold">Detalle de los cambios</summary>
            <div className="max-h-64 overflow-auto mt-2 space-y-1">
              {previewBase?.sessions.filter(s=>removedIds.has(s.id)).map(s=><p key={'x'+s.id}>Sale: {previewBase.subjects.find(x=>x.id===s.subjectId)?.name??s.subjectId} · {s.day} · {s.slotId}</p>)}
              {preview.rooms.map(r=><p key={'r'+r.id}>Aula: {r.name}{r.capacity ? ` · ${r.capacity} plazas` : ''} · {r.building}</p>)}
              {preview.professors.map(p=><p key={'p'+p.id}>Docente: {p.name} · {p.department} · {p.maxWeeklyHours} h</p>)}
              {preview.subjects.map(s=><p key={'o'+s.id}>Oferta: {s.name} · {s.courseId} · {s.semesterId} · {s.sessionsPerWeek} bloques</p>)}
              {preview.sessions.map(s=><p key={'s'+s.id}>Sesión: {state.subjects.find(x=>x.id===s.subjectId)?.name??preview.subjects.find(x=>x.id===s.subjectId)?.name??s.subjectId} · {s.courseId} · {s.semesterId} · {s.day} · {s.slotId} · {s.roomId} · {s.kind} · {s.periodId??'sin periodo'}</p>)}
            </div>
          </details>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => {setPreview(null);setCandidate(null);setPreviewBase(null);parseRequest.current++;}}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleApplyImport}
              disabled={
                !candidate || state!==previewBase || (preview.rooms.length === 0 &&
                preview.professors.length === 0 &&
                preview.subjects.length === 0 &&
                preview.sessions.length === 0 && removedIds.size === 0)
              }
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] disabled:opacity-50"
            >
              <CheckCircle2 className="w-3.5 h-3.5" />
              Aplicar cambios
            </button>
          </div>
        </section>
      )}

      {/* Exportar */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <FileSpreadsheet className="w-5 h-5 text-[#005A8C] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Exportar datos en Excel y CSV
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Descarga vistas de borrador en Excel o CSV, con identificadores y estado de los controles. No son respaldos restaurables. Para restaurar todos los datos utiliza JSON.
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-600 flex flex-wrap gap-x-3 gap-y-1 pt-1">
            <span>
              <strong className="font-mono tabular-nums text-slate-900">
                {state.sessions.length}
              </strong>{' '}
              sesiones
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono tabular-nums text-slate-900">
                {state.subjects.length}
              </strong>{' '}
              asignaturas
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono tabular-nums text-slate-900">
                {state.rooms.length}
              </strong>{' '}
              aulas
            </span>
            <span aria-hidden="true">·</span>
            <span>
              <strong className="font-mono tabular-nums text-slate-900">
                {state.professors.length}
              </strong>{' '}
              docentes
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={async () => {
                try {
                  await exportFullExcel(state);
                  onNotify('Archivo Excel (.xlsx) descargado.');
                } catch {
                  setParseError('No se pudo generar el archivo Excel.');
                }
              }}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Exportar Excel (.xlsx)
            </button>

            <button
              type="button"
              onClick={() => {
                try { exportScheduleCsv(state, semesterId); onNotify(`CSV de borrador (${semesterId}) descargado.`); } catch(e) { setParseError(e instanceof Error?e.message:String(e)); }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <FileText className="w-3.5 h-3.5" />
              CSV ({semesterId})
            </button>

            <button
              type="button"
              onClick={() => {
                try { exportScheduleCsv(state); onNotify('CSV de borrador (ambos semestres) descargado.'); } catch(e) { setParseError(e instanceof Error?e.message:String(e)); }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              CSV completo
            </button>
          </div>
        </section>

      {/* Row 2: iCalendar (.ics) Export */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Calendar className="w-5 h-5 text-[#005A8C] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Exportar calendario semanal (.ics)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Descarga el horario del {semesterId === 'S1' ? '1.er semestre' : '2.º semestre'} listo
              para importar en Google Calendar, Outlook o Apple Calendar (zona horaria Atlantic/Canary).
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 pt-1">
          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
            <button
              type="button"
              onClick={() => {
                setIcsType('course');
                setIcsTargetId(state.courses[0]?.id ?? '');
              }}
              className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                icsType === 'course' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Por curso
            </button>
            <button
              type="button"
              onClick={() => {
                setIcsType('professor');
                setIcsTargetId(state.professors[0]?.id ?? '');
              }}
              className={`px-3 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                icsType === 'professor' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
              }`}
            >
              Por docente
            </button>
          </div>

          <select
            aria-label="Seleccionar destinatario para exportar calendario"
            value={icsTargetId}
            onChange={(e) => setIcsTargetId(e.target.value)}
            className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 max-w-[320px]"
          >
            {icsType === 'course' ? (
              state.courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.fullTitle}
                </option>
              ))
            ) : state.professors.length === 0 ? (
              <option value="">No hay docentes registrados en el catálogo</option>
            ) : (
              state.professors.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))
            )}
          </select>

          <button
            type="button"
            disabled={!icsTargetId}
            onClick={() => {
              if (!icsTargetId) return;
              try { exportIcsCalendar(state, semesterId, { type: icsType, id: icsTargetId }); recordExport(state, { semester: semesterId, type: icsType, id: icsTargetId }); setExportTick((t) => t + 1); onNotify(`Calendario de borrador .ics (${semesterId}) descargado.`); } catch(e) { setParseError(e instanceof Error?e.message:String(e)); }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Descargar borrador .ics ({semesterId})
          </button>
        </div>
        <ExportChanges state={state} target={icsTargetId ? { semester: semesterId, type: icsType, id: icsTargetId } : null} tick={exportTick} />
      </section>

      {/* Row 3: Local Storage Backup & Reset */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div>
          <h2 className="text-sm font-bold text-slate-900">
            Almacenamiento local y copia de seguridad completa (JSON)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Los cambios se intentan guardar en este navegador; comprueba los avisos de persistencia y conserva copias externas.
            El respaldo JSON conserva también los recuentos conjuntos y los requisitos de periodos declarados, cuando existan. Estos registros requieren fuente documental; no se trasladan mediante Excel o CSV. La restauración no acredita la validez institucional del horario. No incluye las incidencias, las reservas ni el historial de versiones: descárgalos desde sus secciones.
          </p>
        </div>

        <input
          ref={jsonInputRef}
          type="file"
          accept=".json"
          onChange={handleJsonChange}
          className="hidden"
        />

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={onBackup}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar copia completa
            </button>
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Restaurar una copia
            </button>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar datos iniciales
            </button>
          ) : (
            <div className="flex items-center gap-2">
              <span className="text-xs text-red-700 font-medium">
                ¿Restaurar todos los datos iniciales?
              </span>
              <button
                type="button"
                onClick={() => {
                  onResetSeed();
                  setConfirmReset(false);
                  onNotify(
                    'Datos iniciales de las cuatro titulaciones restaurados.'
                  );
                }}
                className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-lg hover:bg-red-700 whitespace-nowrap"
              >
                Sí, restaurar
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-lg whitespace-nowrap"
              >
                Cancelar
              </button>
            </div>
          )}
        </div>
      </section>

      <details>
        <summary className="cursor-pointer text-xs font-semibold text-slate-700 py-2">Opciones avanzadas: conciliación documental y periodos</summary>
        <div className="space-y-4 pt-2">
          <DocumentaryEditor state={state} onApply={onApplyDocumentary}/>
          <PeriodCompletionEditor state={state} onApply={onApplyDocumentary}/>
        </div>
      </details>
    </div>
  );
};
