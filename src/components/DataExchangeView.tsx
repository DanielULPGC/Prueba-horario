import { detectConflicts } from '../engine/conflictDetector';
import {prepareGenericImport} from '../engine/importAdmission';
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
  exportJsonBackup,
  exportScheduleCsv,
  ParsedImportPreview,
  parseSpreadsheetFile,
  downloadGrid,
  validateImportedJsonState,
} from '../utils/excelCsv';

interface DataExchangeViewProps {
  state: AppState;
  semesterId: SemesterId;
  onImportJson: (state: AppState) => void;
  onApplyDocumentary:(candidate:AppState,base:AppState)=>void;
  onApplyGenericImport:(patch:ParsedImportPreview,base:AppState)=>void;
  onResetSeed: () => void;
  onNotify: (msg: string) => void;
}

export const DataExchangeView: React.FC<DataExchangeViewProps> = ({
  state,
  semesterId,
  onImportJson,
  onApplyDocumentary,
  onApplyGenericImport,
  onResetSeed,
  onNotify,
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
  const [icsTargetId, setIcsTargetId] = useState<string>(state.courses[0]?.id ?? '');
  const [confirmReset, setConfirmReset] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);

  const handleSpreadsheetChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const request=++parseRequest.current;
    setParseError(null);
    setPreview(null);setCandidate(null);setPreviewBase(null);
    try {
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
          : 'No se pudo leer el archivo seleccionado. Verifica que sea .xlsx o .csv válido.'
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
      onNotify('Solicitud de incorporación al estado de trabajo. Comprueba el resultado y los avisos de almacenamiento.');
    }catch(err){setParseError(err instanceof Error?err.message:String(err));setCandidate(null);}
  };

  const handleJsonChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setParseError(null);
    try {
      if (file.size > 5 * 1024 * 1024) {
        setParseError('El archivo JSON supera el límite de 5 MB.');
        return;
      }
      const text = await file.text();
      const raw = JSON.parse(text);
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
      {/* Row 1: Export Excel & CSV */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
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

        {/* Import Excel / CSV */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <Upload className="w-5 h-5 text-[#005A8C] shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Traspaso inteligente desde Excel (.xlsx) o CSV
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Lo más sencillo: elige un grupo, descarga su cuadrante, cámbialo en Excel y vuelve a subirlo. Un cuadrante semanal sustituye el horario de ese grupo; las listas (Aulas, Docentes, Asignaturas, Horarios) solo añaden. Antes de aplicar verás los cambios.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
            <div>
              <label htmlFor="import-course" className="block text-[11px] font-medium text-slate-600 mb-1">
                Grupo (para descargar su cuadrante o si el archivo no lo indica)
              </label>
              <select
                id="import-course"
                value={targetCourseId}
                onChange={(e) => {setTargetCourseId(e.target.value);parseRequest.current++;setPreview(null);setCandidate(null);}}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
              >
                <option value="">Sin grupo predeterminado</option>
                {state.courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullTitle}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="import-semester" className="block text-[11px] font-medium text-slate-600 mb-1">
                Semestre destino por defecto
              </label>
              <select
                id="import-semester"
                value={targetSemesterId}
                onChange={(e) => {setTargetSemesterId(e.target.value as SemesterId);parseRequest.current++;setPreview(null);setCandidate(null);}}
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-800"
              >
                <option value="S1">1er Semestre (S1)</option>
                <option value="S2">2º Semestre (S2)</option>
              </select>
            </div>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".xlsx,.csv"
            onChange={handleSpreadsheetChange}
            className="hidden"
          />

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] transition-colors whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Seleccionar archivo (.xlsx / .csv)
            </button>

            <button
              type="button"
              onClick={async () => {
                try {
                  await downloadImportTemplate();
                  onNotify('Plantilla Excel descargada.');
                } catch {
                  setParseError('No se pudo generar la plantilla Excel.');
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar plantilla
            </button>
            <button
              type="button"
              disabled={!targetCourseId}
              title={targetCourseId ? undefined : 'Elige primero un grupo'}
              onClick={() => { downloadGrid(state, targetCourseId, targetSemesterId).catch((err) => setParseError(err instanceof Error ? err.message : String(err))); }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg disabled:opacity-50"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar cuadrante del grupo
            </button>
          </div>

          {parseError && (
            <div className="p-3 rounded-lg border border-red-200 bg-red-50 text-xs text-red-800 flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0" />
              <span>{parseError}</span>
            </div>
          )}
        </section>
      </div>

      {/* Import Validation Preview */}
      {preview && (
        <section className="bg-white border border-[#005A8C]/40 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Vista previa de importación: {preview.fileName}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Formato:{' '}
                <strong className="text-slate-800">
                  {preview.detectedFormat === 'matrix'
                    ? 'Cuadrante semanal en matriz'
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
              {preview.rooms.map(r=><p key={'r'+r.id}>Aula: {r.name} · {r.capacity} plazas · {r.building}</p>)}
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
              Confirmar importación
            </button>
          </div>
        </section>
      )}

      {/* Row 2: iCalendar (.ics) Export */}
      <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
        <div className="flex items-start gap-3">
          <Calendar className="w-5 h-5 text-[#005A8C] shrink-0 mt-0.5" />
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Exportar calendario semanal (.ics)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Descarga el horario del {semesterId === 'S1' ? '1er Semestre' : '2º Semestre'} listo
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
              try { exportIcsCalendar(state, semesterId, { type: icsType, id: icsTargetId }); onNotify(`Calendario de borrador .ics (${semesterId}) descargado.`); } catch(e) { setParseError(e instanceof Error?e.message:String(e)); }
            }}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] disabled:opacity-50 transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Descargar borrador .ics ({semesterId})
          </button>
        </div>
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
              onClick={() => {
                exportJsonBackup(state);
                onNotify('Copia de seguridad JSON guardada.');
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Descargar respaldo JSON
            </button>
            <button
              type="button"
              onClick={() => jsonInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              Restaurar desde JSON
            </button>
          </div>

          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-red-700 bg-white border border-red-200 rounded-lg hover:bg-red-50 whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Restaurar facultad 26-27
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
                    'Datos oficiales de las 4 titulaciones (Social, Primaria, Infantil y Doble Grado 26-27) restaurados.'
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
