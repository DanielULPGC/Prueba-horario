import {TeacherImportPanel} from './components/TeacherImportPanel';
import {teacherImportCanApply} from './engine/teacherImport';
import {FacultyOptimizationPanel} from './components/FacultyOptimizationPanel';
import {facultyCanApply} from './engine/facultyOptimization';
import {ScheduleAlternativesPanel} from './components/ScheduleAlternativesPanel';
import {TeacherPlanningPanel} from './components/TeacherPlanningPanel';
import {teacherAssignmentCanApply} from './engine/teacherPlanning';
import {StudentOptimizationPanel} from './components/StudentOptimizationPanel';
import {RoomOccupancyView} from './components/RoomOccupancyView';
import {RelocationAssistant} from './components/RelocationAssistant';
import {prepareRelocation,relocationCanApply} from './engine/sessionRelocation';
import { Fragment, Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CalendarClock,
  CalendarRange,
  ClipboardCheck,
  CalendarPlus,
  History,
  Building2,
  CalendarDays,
  Download,
  FileSpreadsheet,
  FileText,
  GraduationCap,
  Menu,
  Redo2,
  Sparkles,
  Undo2,
  Users,
  X,
  Home,
  ListChecks,
  CircleHelp,
} from 'lucide-react';
import { teamOf } from './engine/teachingTeam';
import { useScheduleStore } from './store/useScheduleStore';
import { detectConflicts } from './engine/conflictDetector';
import { generateAutomatedSchedule } from './engine/schedulerSolver';
import { createGenerationDraft, draftCanApply, type GenerationDraft } from './engine/generationDraft';
import type { SolverWorkerResponse } from './engine/solverWorker';
import { excludeRooms } from './engine/generationLimits';
import { validateReservations } from './engine/roomReservations';
import { ledgerStatus, semesterAnchor } from './engine/weeklyLedger';
import {
  GenerationOptions,
  SemesterId,
  SolverProgress,
} from './types/schedule';
import { ExternalNavTarget, TimetableWorkspace } from './components/TimetableWorkspace';
import type { CatalogSection } from './components/CatalogsView';
import { QuickSearchModal, QuickSearchSelection } from './components/QuickSearchModal';
import { triggerDownload } from './utils/excelCsv';
import { encodeFullBackup, type FullBackup } from './engine/fullBackup';
import { useBackupReminder } from './store/useBackupReminder';
import { deletionSummary } from './engine/references';
import { validateState } from './engine/stateValidation';
import { MAX_VERSIONS } from './engine/versionHistory';
import { BrandLogo } from './components/BrandLogo';
import { NewCourseDialog, type NewCourse } from './components/NewCourseDialog';
import { HomeView } from './components/HomeView';
import { PendingView } from './components/PendingView';
import { courseChecks, pendingCount } from './engine/pendingItems';
import { useWeeklyLedgers } from './store/useWeeklyLedgers';
import { useVersions } from './store/useVersions';
import type { Version } from './engine/versionHistory';
import { Dialog } from './components/Dialog';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CalendarView } from './components/CalendarView';
import { ExamsView } from './components/ExamsView';

const AutoGenerateModal = lazy(() =>
  import('./components/AutoGenerateModal').then((m) => ({ default: m.AutoGenerateModal }))
);
const CatalogsView = lazy(() =>
  import('./components/CatalogsView').then((m) => ({ default: m.CatalogsView }))
);
const HelpView = lazy(() => import('./components/HelpView').then((m) => ({ default: m.HelpView })));
const ConflictsView = lazy(() =>
  import('./components/ConflictsView').then((m) => ({ default: m.ConflictsView }))
);
const DataExchangeView = lazy(() =>
  import('./components/DataExchangeView').then((m) => ({ default: m.DataExchangeView }))
);
const IncidentsView = lazy(() =>
  import('./components/IncidentsView').then((m) => ({ default: m.IncidentsView }))
);
const ReservationsView = lazy(() =>
  import('./components/ReservationsView').then((m) => ({ default: m.ReservationsView }))
);
const VersionsView = lazy(() =>
  import('./components/VersionsView').then((m) => ({ default: m.VersionsView }))
);
const IndicatorsView = lazy(() =>
  import('./components/IndicatorsView').then((m) => ({ default: m.IndicatorsView }))
);
const InstitutionalPdfView = lazy(() =>
  import('./components/InstitutionalPdfView').then((m) => ({ default: m.InstitutionalPdfView }))
);
const ScenarioComparatorModal = lazy(() =>
  import('./components/ScenarioComparatorModal').then((m) => ({
    default: m.ScenarioComparatorModal,
  }))
);

type NavSection =
  | 'home'
  | 'pending'
  | 'timetable'
  | 'degrees'
  | 'subjects'
  | 'rooms'
  | 'occupancy'
  | 'incidents'
  | 'reservations'
  | 'versions'
  | 'indicators'
  | 'professors'
  | 'conflicts'
  | 'data'
  | 'pdf'
  | 'calendar'
  | 'exams'
  | 'help';

export default function App() {
  const store = useScheduleStore();
  const { state } = store;
  const weekly = useWeeklyLedgers();
  const versionHistory = useVersions();

  const [activeNav, setActiveNav] = useState<NavSection>('home');
  const [teacherFile, setTeacherFile] = useState<File | null>(null);
  const [semesterId, setSemesterId] = useState<SemesterId>('S1');
  const [degreeId, setDegreeId] = useState<string>(state.degrees[0]?.id ?? 'deg-edsoc');
  const [courseId, setCourseId] = useState<string>(state.courses[0]?.id ?? 'course-edsoc-1');
  const [externalNavTarget, setExternalNavTarget] = useState<ExternalNavTarget | null>(null);
  const [showAutoGenModal, setShowAutoGenModal] = useState(false);
  const [showQuickSearch, setShowQuickSearch] = useState(false);
  const [showScenarioModal, setShowScenarioModal] = useState(false);
  const [showNewCourse, setShowNewCourse] = useState(false);
  const [draft, setDraft] = useState<GenerationDraft | null>(null);
  const latestState = useRef(state);
  latestState.current = state;
  const [isSolverRunning, setIsSolverRunning] = useState(false);
  const [solverProgress, setSolverProgress] = useState<SolverProgress | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const draftReservations = useRef('[]');

  const [toastUndo, setToastUndo] = useState(false);
  const [toastId, setToastId] = useState(0);
  const toastDepth = useRef(-1);
  // Con «Deshacer» a la vista, el aviso dura más: es el margen para corregir un error.
  const showToast = (msg: string, withUndo = false) => {
    setToastMessage(msg);
    setToastUndo(withUndo);
    setToastId((n) => n + 1);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, withUndo ? 9000 : 3800);
  };
  // El «Deshacer» del aviso vale solo para el cambio que lo originó: si luego cambia otra cosa, el aviso se retira
  // para que nadie deshaga por error un cambio distinto del que describe.
  useEffect(() => { toastDepth.current = store.undoDepth; }, [toastId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (toastUndo && store.undoDepth !== toastDepth.current) { setToastUndo(false); setToastMessage(null); }
  }, [store.undoDepth]); // eslint-disable-line react-hooks/exhaustive-deps
  const doUndo = () => {
    if (!store.canUndo || isSolverRunning) return;
    store.undo();
    showToast('Cambio deshecho.');
  };
  const doRedo = () => {
    if (!store.canRedo || isSolverRunning) return;
    store.redo();
    showToast('Cambio rehecho.');
  };

  useEffect(() => { window.scrollTo(0, 0); }, [activeNav]);

  // Global keyboard shortcut Ctrl/Cmd + K for Quick Search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShowQuickSearch((open) => !open);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Ctrl/Cmd + Z deshace y Ctrl/Cmd + Mayús + Z (o Ctrl + Y) rehace, salvo al escribir en un campo
  // o con un diálogo abierto: allí manda el deshacer propio del campo.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey) return;
      const key = e.key.toLowerCase();
      if (key !== 'z' && key !== 'y') return;
      const el = e.target as HTMLElement | null;
      if (el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))) return;
      if (document.querySelector('[role="dialog"],[aria-modal="true"]')) return;
      e.preventDefault();
      if (key === 'y' || e.shiftKey) doRedo(); else doUndo();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  // Terminate any active background worker on unmount
  useEffect(() => {
    return () => {
      if (workerRef.current) {
        workerRef.current.terminate();
        workerRef.current = null;
      }
    };
  }, []);

  // Live conflict detection across the entire faculty (both semesters)
  const allConflicts = useMemo(() => detectConflicts(state), [state]);
  const errorCount = useMemo(
    () => allConflicts.filter((c) => c.severity === 'error').length,
    [allConflicts]
  );

  // Ensure active degree & course stay valid after deletions or imports
  const validDegreeId = state.degrees.some((d) => d.id === degreeId)
    ? degreeId
    : state.degrees[0]?.id ?? '';
  const degreeCourses = state.courses.filter((c) => c.degreeId === validDegreeId);
  const validCourseId = degreeCourses.some((c) => c.id === courseId)
    ? courseId
    : degreeCourses[0]?.id ?? state.courses[0]?.id ?? '';

  const reviewSolverResult = (result: ReturnType<typeof generateAutomatedSchedule>, base: typeof state, options: GenerationOptions) => {
    try {
      setDraft(createGenerationDraft(base, options, result));
      showToast('Propuesta calculada. Revisa el horario antes de aplicar.');
    } catch (error) {
      showToast(`No se pudo preparar la propuesta: ${error instanceof Error ? error.message : String(error)}`);
    }
  };
  const warnExcluded = (result: ReturnType<typeof generateAutomatedSchedule>, semester: SemesterId, excluded: string[]) => {
    const left = result.sessions.filter((s) => s.semesterId === semester && excluded.includes(s.roomId)).length;
    if (left) window.alert(`Atención: ${left} clases siguen en aulas que has excluido. Están fijadas, son de un periodo de continuidad o quedan fuera del ámbito elegido; cámbialas a mano.`);
  };
  const applyReviewedDraft = () => {
    if (!draft || !draftCanApply(draft, latestState.current)) {showToast('Propuesta no aplicable. Genera de nuevo o resuelve las incidencias.');return;}
    const semester = draft.options.semesterId, ledger = weekly.ledgers[semester];
    if (JSON.stringify(ledger?.reservations ?? []) !== draftReservations.current) {showToast('Las reservas han cambiado desde el cálculo. Genera de nuevo.');return;}
    if (!window.confirm('¿Aplicar al horario de trabajo la propuesta revisada? Puedes deshacer esta operación.')) return;
    // Un registro que solo tiene reservas sigue siendo válido si la propuesta las respeta.
    if (ledger && !ledger.incidents.length && ledgerStatus(draft.base, semester, ledger) === 'current') {
      const next = { ...draft.base, sessions: draft.result.sessions };
      if (!validateReservations(next, semester, ledger.reservations).length) weekly.setSemester(semester, { ...ledger, anchor: semesterAnchor(next, semester) });
    }
    store.replaceSessionsIfCurrent(draft.base, draft.result.sessions);
    setDraft(null);
    showToast('Aplicación solicitada; se conserva el historial para deshacer.');
  };

  const restoreVersion = (version: Version) => {
    if (weekly.blocked) {showToast('El registro semanal está protegido; no se puede recuperar la versión.');return;}
    if (!window.confirm(`¿Sustituir el horario, las incidencias y las reservas por «${version.name}»? El horario se puede deshacer; las incidencias y reservas, no.`)) return;
    if (!weekly.replaceAll(structuredClone(version.weekly))) return;
    store.importFullState(structuredClone(version.state));
    setDraft(null);
    showToast('Versión recuperada.');
  };

  const backup = useBackupReminder([state, weekly.ledgers], state.professors.length > 0 || (state.config.exams?.length ?? 0) > 0);
  /** Borrar un elemento arrastra lo que depende de él: se dice cuánto antes de hacerlo. */
  const confirmDelete = (kind: 'degree' | 'course' | 'subject' | 'room', id: string, name: string | undefined, remove: (id: string) => void) => {
    if (kind === 'room' && state.rooms.length === 1) return showToast('Debe quedar al menos un aula.');
    const extra = deletionSummary(state, kind, id);
    if (extra && !window.confirm(`¿Eliminar «${name ?? id}»? ${kind === 'room' ? `${extra}.` : `También se eliminarán: ${extra}.`} Podrá deshacerlo con «Deshacer».`)) return;
    remove(id);
    showToast(`Se ha eliminado «${name ?? id}».`, true);
  };
  const downloadFullBackup = () => {
    const check = validateState(state);
    if (!check.valid && !window.confirm(`El horario tiene un dato incoherente (${check.error}) y la aplicación no podría restaurar esta copia. Pulse «Deshacer» hasta que desaparezca el aviso. ¿Descargarla igualmente?`)) return;
    const content = encodeFullBackup({ state, weekly: weekly.ledgers, versions: versionHistory.versions, scenarios: store.scenarios });
    triggerDownload(new Blob([content], { type: 'application/json;charset=utf-8' }), `copia_completa_educ_${new Date().toISOString().slice(0, 10)}.json`);
    backup.done();
    showToast(weekly.blocked || versionHistory.error ? 'Copia descargada, pero hay datos protegidos o ilegibles que no incluye.' : 'Copia completa descargada.');
  };

  const restoreFullBackup = async (copy: FullBackup) => {
    if (weekly.blocked) throw new Error('El registro semanal está protegido; no se puede restaurar la copia.');
    const known = new Set(versionHistory.versions.map((v) => v.id));
    const missing = copy.versions.filter((v) => !known.has(v.id));
    const extra = missing.slice(0, Math.max(0, MAX_VERSIONS - versionHistory.versions.length));
    const left = missing.length - extra.length;
    if (!window.confirm(`¿Sustituir el horario, las incidencias y las reservas por los de la copia? Se añadirán ${extra.length} versiones guardadas${left ? ` (${left} no caben)` : ''}. Las versiones actuales se conservan.`)) return;
    for (const version of extra) await versionHistory.add(version);
    if (!weekly.replaceAll(structuredClone(copy.weekly))) throw new Error('No se pudo guardar el registro semanal; el horario no se ha cambiado.');
    store.importFullState(structuredClone(copy.state));
    store.mergeScenarios(copy.scenarios);
    setDraft(null);
    showToast('Copia completa restaurada.');
  };

  const startNewCourse = async ({ year, S1, S2 }: NewCourse) => {
    if (weekly.blocked) throw new Error('El registro semanal está protegido; no se puede preparar el curso.');
    await versionHistory.add({ id: `v-${crypto.randomUUID()}`, name: `Curso ${state.config.academicYear || 'anterior'}`, note: 'Guardada al preparar un curso nuevo.', created: new Date().toISOString(), state: structuredClone(state), weekly: structuredClone(weekly.ledgers) });
    if (!weekly.replaceAll({})) throw new Error('No se pudo vaciar el registro semanal; el curso no se ha cambiado.');
    const { S1: first, S2: second } = state.config.semesters;
    store.updateConfig({ academicYear: year, nonTeachingPeriods: [], subjectDateChanges: [], exams: [], examCalls: {}, semesters: { S1: { ...first, dateRange: S1 }, S2: { ...second, dateRange: S2 } } }, 'all');
    setDraft(null);
    setShowNewCourse(false);
    setSemesterId('S1');
    setActiveNav('pending');
    showToast(`Curso ${year} preparado. Siga los pasos de «Pendientes».`);
  };

  const handleCancelAutoGenerate = () => {
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }
    setIsSolverRunning(false);
    setSolverProgress(null);
    showToast('Cálculo automático cancelado.');
  };

  const handleRunAutoGenerate = (options: GenerationOptions, excludedRoomIds: string[]) => {
    setDraft(null);
    const reservations = weekly.ledgers[options.semesterId]?.reservations ?? [];
    draftReservations.current = JSON.stringify(reservations);
    const runHere = () => generateAutomatedSchedule(state, options, undefined, reservations, excludeRooms(excludedRoomIds));
    if (workerRef.current) {
      workerRef.current.terminate();
      workerRef.current = null;
    }

    try {
      const worker = new Worker(new URL('./engine/solverWorker.ts', import.meta.url), {
        type: 'module',
      });
      workerRef.current = worker;
      setIsSolverRunning(true);
      setSolverProgress({
        phase: 'csp',
        percent: 5,
        message: 'Iniciando motor CB-CTT en segundo plano...',
      });

      worker.onmessage = (event: MessageEvent<SolverWorkerResponse>) => {
        if(workerRef.current !== worker) return;
        const msg = event.data;
        if (msg.type === 'progress') {
          setSolverProgress(msg.progress);
        } else if (msg.type === 'result') {
          worker.terminate();
          if (workerRef.current === worker) workerRef.current = null;
          setIsSolverRunning(false);
          setSolverProgress(null);
          reviewSolverResult(msg.result, state, options);
          warnExcluded(msg.result, options.semesterId, excludedRoomIds);
        } else if (msg.type === 'error') {
          worker.terminate();
          if (workerRef.current === worker) workerRef.current = null;
          setIsSolverRunning(false);
          setSolverProgress(null);
          showToast(`Error en el optimizador: ${msg.error}`);
        }
      };

      worker.onerror = () => {
        if(workerRef.current !== worker) return;
        worker.terminate();
        if (workerRef.current === worker) workerRef.current = null;
        // Graceful fallback to synchronous execution if Worker fails to load
        const result = runHere();
        warnExcluded(result, options.semesterId, excludedRoomIds);
        setIsSolverRunning(false);
        setSolverProgress(null);
        reviewSolverResult(result, state, options);
      };

      worker.postMessage({ state, options, reservations, excludedRoomIds });
    } catch {
      const result = runHere();
      warnExcluded(result, options.semesterId, excludedRoomIds);
      setIsSolverRunning(false);
      setSolverProgress(null);
      reviewSolverResult(result, state, options);
    }
  };

  const handleQuickSearchSelect = (selection: QuickSearchSelection) => {
    setActiveNav('timetable');
    if (selection.type === 'course') {
      setDegreeId(selection.degreeId);
      setCourseId(selection.courseId);
      setExternalNavTarget({ mode: 'course', nonce: Date.now() });
    } else if (selection.type === 'room') {
      setExternalNavTarget({ mode: 'room', roomId: selection.roomId, nonce: Date.now() });
    } else if (selection.type === 'professor') {
      setExternalNavTarget({
        mode: 'professor',
        professorId: selection.professorId,
        nonce: Date.now(),
      });
    } else if (selection.type === 'subject') {
      setSemesterId(selection.semesterId);
      setDegreeId(selection.degreeId);
      setCourseId(selection.courseId);
      setExternalNavTarget({
        mode: 'course',
        highlightSubjectId: selection.subjectId,
        nonce: Date.now(),
      });
    }
  };

  const handleUpdateCourseFootnote = (cId: string, semId: SemesterId, footnote: string) => {
    const crs = state.courses.find((c) => c.id === cId);
    if (!crs) return;
    store.upsertCourse({
      ...crs,
      semesters: {
        ...crs.semesters,
        [semId]: {
          ...crs.semesters[semId],
          footnote: footnote || undefined,
        },
      },
    });
    showToast('Nota al pie actualizada.');
  };

  const checks = useMemo(() => courseChecks(state, errorCount), [state, errorCount]);
  const pendingTotal = pendingCount(checks);

  const navItems: {
    id: NavSection;
    label: string;
    group: string;
    icon: typeof CalendarDays;
    count?: number;
    isAlert?: boolean;
  }[] = [
    { id: 'home', label: 'Inicio', group: '', icon: Home },
    { id: 'pending', label: 'Pendientes', group: '', icon: ListChecks, count: pendingTotal },
    { id: 'help', label: 'Ayuda', group: '', icon: CircleHelp },
    { id: 'timetable', label: 'Cuadrante', group: 'Horario', icon: CalendarDays },
    { id: 'conflicts', label: 'Conflictos', group: 'Horario', icon: AlertTriangle, count: errorCount, isAlert: errorCount > 0 },
    { id: 'occupancy', label: 'Ocupación de aulas', group: 'Horario', icon: CalendarDays },
    { id: 'indicators', label: 'Indicadores', group: 'Horario', icon: BarChart3 },
    { id: 'calendar', label: 'Calendario', group: 'Horario', icon: CalendarRange },
    { id: 'exams', label: 'Exámenes', group: 'Horario', icon: ClipboardCheck, count: (state.config.exams ?? []).length || undefined },
    { id: 'incidents', label: 'Incidencias', group: 'Cada semana', icon: CalendarClock },
    { id: 'reservations', label: 'Reservas', group: 'Cada semana', icon: CalendarPlus },
    { id: 'degrees', label: 'Titulaciones y cursos', group: 'Datos', icon: GraduationCap },
    { id: 'subjects', label: 'Asignaturas', group: 'Datos', icon: BookOpen, count: state.subjects.length },
    { id: 'rooms', label: 'Aulas', group: 'Datos', icon: Building2, count: state.rooms.length },
    { id: 'professors', label: 'Docentes', group: 'Datos', icon: Users, count: state.professors.length },
    { id: 'pdf', label: 'Documento PDF', group: 'Documentos y copias', icon: FileText },
    { id: 'data', label: 'Excel y respaldo', group: 'Documentos y copias', icon: FileSpreadsheet },
    { id: 'versions', label: 'Versiones', group: 'Documentos y copias', icon: History },
  ];

  const activeSectionLabel =
    navItems.find((n) => n.id === activeNav)?.label ?? 'Cuadrante';

  const activeDegree = state.degrees.find((d) => d.id === validDegreeId);

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      <a href="#contenido" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:bg-white focus:border focus:border-slate-400 focus:rounded-lg focus:px-4 focus:py-2 focus:text-sm">Saltar al contenido</a>
      {/* Sidebar Desktop (256px) */}
      <aside className="no-print hidden md:flex md:flex-col w-64 shrink-0 bg-white border-r border-slate-200 sticky top-0 h-screen">
        {/* Brand Wordmark */}
        <div className="h-16 px-6 flex items-center border-b border-slate-200">
          <button
            type="button"
            onClick={() => setActiveNav('home')}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap"
          >
            Gestor Horario <span className="text-[#005A8C]">eDUC</span>
          </button>
        </div>

        {/* Navigation Links */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Navegación principal">
          {navItems.map((item, index) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <Fragment key={item.id}>
              {item.group && item.group !== navItems[index - 1]?.group && (
                <p className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{item.group}</p>
              )}
              <button
                type="button"
                onClick={() => setActiveNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex items-center justify-between gap-2 px-3 py-2 text-[13px] font-medium rounded-lg transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#005A8C]/10 text-[#005A8C] font-semibold'
                    : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100/80'
                }`}
              >
                <span className="flex items-center gap-2.5 truncate">
                  <Icon className="w-4 h-4 shrink-0" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.count !== undefined && item.count > 0 && (
                  <span
                    className={`font-mono tabular-nums text-[11px] ${
                      item.isAlert ? 'text-red-700 font-bold' : 'text-slate-600'
                    }`}
                  >
                    {item.count}
                  </span>
                )}
              </button>
              </Fragment>
            );
          })}
        </nav>

        {/* Quiet Institutional Footer */}
        <div className="px-6 py-4 border-t border-slate-200 text-[11px] text-slate-500 space-y-0.5">
          <BrandLogo className="w-full h-auto mb-2" />
          <div>
            {store.storageWarning?.startsWith('Cambios no') ? 'Cambios sin guardar' : 'Guardado local activo'}
            {store.storageUsageKb > 0 && (
              <span className="font-mono tabular-nums text-slate-500">
                {' '}· {store.storageUsageKb} kB
              </span>
            )}
          </div>
          <div>{backup.last ? `Última copia: ${new Date(backup.last).toLocaleDateString('es-ES')}` : 'Sin copias registradas'}</div>
        </div>
      </aside>

      {/* Mobile Navigation Overlay */}
      {mobileMenuOpen && (
        <Dialog onClose={() => setMobileMenuOpen(false)} role="dialog" aria-modal="true" aria-label="Menú" className="no-print fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative w-64 max-w-[80vw] bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-slate-200">
              <span className="text-sm font-bold text-slate-900">
                Gestor Horario <span className="text-[#005A8C]">eDUC</span>
              </span>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="p-2 text-slate-500"
                aria-label="Cerrar menú"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item, index) => {
                const Icon = item.icon;
                const active = activeNav === item.id;
                return (
                  <Fragment key={item.id}>
                  {item.group && item.group !== navItems[index - 1]?.group && (
                    <p className="px-3 pt-3 pb-1 text-[10px] font-semibold uppercase tracking-wide text-slate-500">{item.group}</p>
                  )}
                  <button
                    type="button"
                    aria-current={active ? 'page' : undefined}
                    onClick={() => {
                      setActiveNav(item.id);
                      setMobileMenuOpen(false);
                    }}
                    className={`w-full flex items-center justify-between min-h-11 px-3 py-2.5 text-sm font-medium rounded-lg ${
                      active
                        ? 'bg-[#005A8C]/10 text-[#005A8C] font-semibold'
                        : 'text-slate-600'
                    }`}
                  >
                    <span className="flex items-center gap-2.5">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    {item.count !== undefined && item.count > 0 && (
                      <span
                        className={`font-mono tabular-nums text-[11px] ${
                          item.isAlert ? 'text-red-700 font-bold' : 'text-slate-600'
                        }`}
                      >
                        {item.count}
                      </span>
                    )}
                  </button>
                  </Fragment>
                );
              })}
            </nav>
          </aside>
        </Dialog>
      )}

      {/* Main Content Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (Contextual Breadcrumb + max 2 primary single-line actions) */}
        <header className="no-print h-16 bg-white border-b border-slate-200 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="md:hidden p-2 -ml-1 text-slate-600 hover:bg-slate-100 rounded-lg"
              aria-label="Abrir navegación"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="flex items-center gap-2 text-xs sm:text-sm min-w-0">
              <span className="text-slate-500 hidden sm:inline truncate">
                {state.config.facultyAcronym}
              </span>
              <span className="text-slate-300 hidden sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="font-bold text-slate-900 truncate">{activeSectionLabel}</h1>
              {activeNav === 'timetable' && activeDegree && (
                <>
                  <span className="text-slate-300 hidden lg:inline" aria-hidden="true">
                    /
                  </span>
                  <span className="text-slate-500 hidden lg:inline truncate">
                    {activeDegree.shortName}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <div className="flex items-center gap-1" role="group" aria-label="Historial de cambios">
              <button
                type="button"
                onClick={doUndo}
                disabled={!store.canUndo || isSolverRunning}
                title={store.canUndo ? `Deshacer el último cambio (Ctrl+Z). Hasta ${store.undoDepth} disponibles` : 'No hay cambios que deshacer'}
                aria-label="Deshacer"
                className="inline-flex items-center gap-1.5 min-h-9 px-2.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white"
              >
                <Undo2 className="w-4 h-4" aria-hidden="true" />
                <span className="hidden lg:inline">Deshacer</span>
              </button>
              <button
                type="button"
                onClick={doRedo}
                disabled={!store.canRedo || isSolverRunning}
                title={store.canRedo ? 'Rehacer el cambio deshecho (Ctrl+Mayús+Z)' : 'No hay cambios que rehacer'}
                aria-label="Rehacer"
                className="inline-flex items-center gap-1.5 min-h-9 px-2.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 disabled:opacity-40 disabled:hover:bg-white"
              >
                <Redo2 className="w-4 h-4" aria-hidden="true" />
                <span className="hidden lg:inline">Rehacer</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => setActiveNav('pdf')}
              className="hidden sm:inline-block px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap shrink-0"
            >
              Exportar PDF
            </button>
            <button
              type="button"
              onClick={() => setShowAutoGenModal(true)}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] transition-colors whitespace-nowrap shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5" />
              Generar horario
            </button>
          </div>
        </header>

        {/* Main Viewport */}
        <main id="contenido" tabIndex={-1} className="flex-1 min-w-0 p-3 sm:p-6 max-w-[1440px] w-full mx-auto print:p-0 print:max-w-none space-y-5">
          {store.storageWarning && (
            <div className="no-print bg-amber-50 border border-amber-300 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 text-xs text-amber-900">
                <AlertTriangle className="w-4 h-4 text-amber-700 shrink-0" />
                <span>{store.storageWarning}</span>
              </div>
              {store.recoveryRaw!==null && <button type="button" className="text-xs underline" onClick={()=>{const url=URL.createObjectURL(new Blob([store.recoveryRaw!],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download='respaldo_original_recuperacion.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}}>Descargar datos originales conservados</button>}
              <button
                type="button"
                onClick={downloadFullBackup}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100/60 whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Descargar copia completa
              </button>
            </div>
          )}

          {!store.storageWarning && backup.days !== null && (
            <div role="status" className="no-print bg-amber-50 border border-amber-300 rounded-xl px-5 py-3 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-amber-900">
                Lleva {backup.days} días con cambios que no están en ninguna copia. Todo se guarda solo en este navegador: si se borran sus datos, se pierde.
              </p>
              <div className="flex flex-wrap gap-2">
                <button type="button" onClick={downloadFullBackup} className="min-h-10 inline-flex items-center gap-1.5 px-3 text-sm font-semibold text-amber-900 bg-white border border-amber-300 rounded-lg hover:bg-amber-100">
                  <Download className="w-4 h-4" aria-hidden="true" /> Descargar copia completa
                </button>
                <button type="button" onClick={backup.later} className="min-h-10 px-3 text-sm font-semibold text-amber-900 underline">Recordar mañana</button>
              </div>
            </div>
          )}

          {activeNav === 'pending' && <PendingView state={state} checks={checks} onNavigate={setActiveNav} onNewCourse={() => setShowNewCourse(true)} />}
          {activeNav === 'home' && (
            <HomeView
              state={state}
              semester={semesterId}
              onSemester={setSemesterId}
              errors={allConflicts.filter((c) => c.severity === 'error' && c.semesterId === semesterId).length}
              onOpenGroup={(id) => {
                const course = state.courses.find((c) => c.id === id);
                if (!course) return;
                setDegreeId(course.degreeId);
                setCourseId(course.id);
                setExternalNavTarget({ mode: 'course', nonce: Date.now() });
                setActiveNav('timetable');
              }}
              onNavigate={setActiveNav}
              onGenerate={() => setShowAutoGenModal(true)}
              onBackup={downloadFullBackup}
              onNewCourse={() => setShowNewCourse(true)}
              pending={pendingTotal}
            />
          )}

          {activeNav === 'timetable' && (
            <>
            <TimetableWorkspace
              state={state}
              semesterId={semesterId}
              degreeId={validDegreeId}
              courseId={validCourseId}
              conflicts={allConflicts}
              canUndo={store.canUndo}
              canRedo={store.canRedo}
              scenariosCount={store.scenarios.length}
              externalNavTarget={externalNavTarget}
              onChangeSemester={setSemesterId}
              onChangeDegree={setDegreeId}
              onChangeCourse={setCourseId}
              onSaveSession={(ses, propagateShared, syncSubjectProf) => {
                store.upsertSession(ses, propagateShared, syncSubjectProf);
                showToast(
                  propagateShared
                    ? 'Bloque guardado y sincronizado con los grupos compartidos.'
                    : syncSubjectProf
                    ? 'Bloque guardado y docente titular actualizado en la asignatura.'
                    : 'Bloque horario guardado.'
                );
              }}
              onDeleteSession={(id, deleteShared) => {
                store.deleteSession(id, deleteShared);
                showToast(
                  deleteShared
                    ? 'Bloque eliminado en todos los grupos compartidos.'
                    : 'Bloque horario eliminado.'
                );
              }}
              onToggleLock={store.toggleSessionLock}
              onMoveOrSwapSession={(sid, day, slotId, pRoomId, periodId, mode, propagateShared) => {
                const base=latestState.current, source=base.sessions.find(s=>s.id===sid);
                if(!source)return;
                if(periodId!==undefined&&periodId!==source.periodId){showToast('No se puede arrastrar a otro periodo lectivo.');return;}
                const targetRoom=pRoomId??source.roomId;
                const occupants=base.sessions.filter(s=>s.id!==sid&&s.courseId===source.courseId&&s.semesterId===source.semesterId&&s.day===day&&s.slotId===slotId&&s.periodId===source.periodId&&(!pRoomId||(s.parallelRoomId??s.roomId)===pRoomId));
                if(mode==='swap'&&occupants.length>1){showToast('Hay varias sesiones en destino. Usa el asistente para elegir el intercambio.');return;}
                const swap=mode==='swap'?occupants[0]:undefined;
                const p=prepareRelocation(base,sid,{day,slotId,roomId:swap?.roomId??targetRoom},swap?.id);
                if(!relocationCanApply(p,base)){showToast(p.reasons[0]??'Cambio no disponible.');return;}
                if(!window.confirm(`¿Reubicar ${p.ids.length} registro(s) manteniendo sus periodos y vínculos?`))return;
                store.replaceSessionsIfCurrent(base,p.sessions);
                showToast('Reubicación solicitada. Puedes deshacerla.');
              }}
              onUndo={() => {
                store.undo();
                showToast('Cambio deshecho.');
              }}
              onRedo={() => {
                store.redo();
                showToast('Cambio rehecho.');
              }}
              onUpdateCourseFootnote={handleUpdateCourseFootnote}
              onOpenConflicts={() => setActiveNav('conflicts')}
              onOpenAutoGenerate={() => setShowAutoGenModal(true)}
              onOpenQuickSearch={() => setShowQuickSearch(true)}
              onOpenScenarios={() => setShowScenarioModal(true)}
            />
            <details className="no-print bg-white border border-slate-200 rounded-xl p-4"><summary className="cursor-pointer font-semibold text-sm text-[#005A8C]">Asistente de reubicación · cambiar aula, franja o intercambiar</summary><div className="mt-3"><RelocationAssistant key={'reubicacion-'+validCourseId+'-'+semesterId} state={state} rows={state.sessions.filter(s=>s.courseId===validCourseId&&s.semesterId===semesterId)} onCommit={p=>{if(relocationCanApply(p,latestState.current)){store.replaceSessionsIfCurrent(p.base,p.sessions);showToast('Cambio solicitado. Puedes deshacerlo.');}else showToast('El horario ha cambiado; comprueba de nuevo.');}}/></div></details>
            <StudentOptimizationPanel key={'alumnado-'+validCourseId+'-'+semesterId} state={state} semester={semesterId} courseId={validCourseId} onCommit={p=>{if(relocationCanApply(p,latestState.current)){store.replaceSessionsIfCurrent(p.base,p.sessions);showToast('Mejora aplicada. Puedes deshacerla.');}else showToast('El horario ha cambiado; repite la búsqueda.');}}/>
            <ScheduleAlternativesPanel key={'alternativas-'+validCourseId+'-'+semesterId} state={state} semester={semesterId} courseId={validCourseId} onCommit={p=>{if(relocationCanApply(p,latestState.current)){store.replaceSessionsIfCurrent(p.base,p.sessions);showToast('Alternativa aplicada. Puedes deshacerla.');}else showToast('El horario ha cambiado; repite la búsqueda.');}}/>
            <FacultyOptimizationPanel state={state} semester={semesterId} onCommit={r=>{if(facultyCanApply(r,latestState.current)){store.replaceSessionsIfCurrent(r.base,r.sessions);showToast('Conjunto aplicado. Puedes deshacerlo.');}else showToast('El horario ha cambiado; repite la búsqueda.');}}/>
            </>
          )}

          <ErrorBoundary key={activeNav}>
          <Suspense
            fallback={
              <div className="bg-white border border-slate-200 rounded-xl px-6 py-10 text-center text-xs text-slate-500">
                Cargando sección...
              </div>
            }
          >
            {activeNav === 'professors' && <TeacherImportPanel state={state} incoming={teacherFile} onIncomingRead={()=>setTeacherFile(null)} onCommit={p=>{if(teacherImportCanApply(p,latestState.current)){store.applyDocumentary(p.candidate,p.base);showToast('Lote docente incorporado.',true);return true;}showToast('El horario ha cambiado; comprueba de nuevo.');return false;}} canUndo={store.canUndo&&!isSolverRunning} onUndo={doUndo} onClearAll={()=>{store.clearProfessors();showToast('Profesorado y equipos quitados.',true);}}/>}
            {activeNav === 'professors' && <TeacherPlanningPanel state={state} semester={semesterId} onSemester={setSemesterId} onCommit={p=>{if(teacherAssignmentCanApply(p,latestState.current)){store.applyDocumentary(p.candidate,p.base);showToast('Asignación solicitada. Puedes deshacerla.');}else showToast('El horario ha cambiado; comprueba de nuevo.');}}/>}
            {(activeNav === 'degrees' ||
              activeNav === 'subjects' ||
              activeNav === 'rooms' ||
              activeNav === 'professors') && (
              <CatalogsView
                section={activeNav as CatalogSection}
                state={state}
                semesterId={semesterId}
                onUpdateConfig={store.updateConfig}
                onUpsertDegree={(d) => {
                  store.upsertDegree(d);
                  showToast('Titulación guardada.');
                }}
                onDeleteDegree={(id) => confirmDelete('degree', id, state.degrees.find((d) => d.id === id)?.name, store.deleteDegree)}
                onUpsertCourse={(c) => {
                  store.upsertCourse(c);
                  showToast('Curso guardado.');
                }}
                onDeleteCourse={(id) => confirmDelete('course', id, state.courses.find((c) => c.id === id)?.fullTitle, store.deleteCourse)}
                onUpsertRoom={(r) => {
                  store.upsertRoom(r);
                  showToast('Aula guardada.');
                }}
                onDeleteRoom={(id) => confirmDelete('room', id, state.rooms.find((r) => r.id === id)?.name, store.deleteRoom)}
                onUpsertProfessor={(p) => {
                  store.upsertProfessor(p);
                }}
                onDeleteProfessor={(id)=>{const prof=state.professors.find(x=>x.id===id);if(!prof)return;const subjects=state.subjects.filter(x=>teamOf(x).includes(id)).length;const sessions=state.sessions.filter(x=>x.professorId===id).length;if(!window.confirm(`¿Eliminar a ${prof.name}? Se quitará de ${subjects} asignatura(s) y de ${sessions} sesión(es). Podrá deshacerlo con «Deshacer».`))return;store.deleteProfessor(id);showToast(`${prof.name} eliminado/a.`,true);}}
                onUpsertSubject={(s, replaced) => {
                  store.upsertSubject(s, replaced);
                  showToast('Asignatura guardada.');
                }}
                onDeleteSubject={(id) => confirmDelete('subject', id, state.subjects.find((s) => s.id === id)?.name, store.deleteSubject)}
              />
            )}

            {activeNav === 'incidents' && <IncidentsView key={semesterId} state={state} semester={semesterId} onSemester={setSemesterId} weekly={weekly} initialCourseId={validCourseId} notify={showToast}/>}
            {activeNav === 'reservations' && <ReservationsView key={semesterId} state={state} semester={semesterId} onSemester={setSemesterId} weekly={weekly} notify={showToast}/>}
            {activeNav === 'calendar' && <CalendarView key={`${semesterId}|${state.config.academicYear}|${state.config.semesters[semesterId].dateRange}`} state={state} semester={semesterId} onSemester={setSemesterId} onUpdateConfig={store.updateConfig} onUpdateDates={store.updatePeriodDates} onNewCourse={() => setShowNewCourse(true)} notify={showToast}/>}
            {activeNav === 'exams' && <ExamsView state={state} onUpdateConfig={store.updateConfig} notify={showToast}/>}
            {activeNav === 'indicators' && <IndicatorsView state={state} semester={semesterId} onSemester={setSemesterId} ledger={weekly.ledgers[semesterId]} versions={versionHistory.versions.length}/>}
            {activeNav === 'help' && <HelpView onNavigate={setActiveNav} />}
            {activeNav === 'versions' && <VersionsView state={state} weekly={weekly.ledgers} history={versionHistory} onRestore={restoreVersion} notify={showToast}/>}
            {activeNav === 'occupancy' && <RoomOccupancyView key={semesterId} state={state} semester={semesterId} onSemester={setSemesterId} onCommit={p=>{if(relocationCanApply(p,latestState.current)){store.replaceSessionsIfCurrent(p.base,p.sessions);showToast('Cambio de aula solicitado. Puedes deshacerlo.');}else showToast('El horario ha cambiado; comprueba de nuevo.');}}/>}
            {activeNav === 'conflicts' && (
              <ConflictsView
                state={state}
                conflicts={allConflicts}
                onJumpToCourse={(sem, deg, crs) => {
                  setSemesterId(sem);
                  setDegreeId(deg);
                  setCourseId(crs);
                  setActiveNav('timetable');
                }}
                onUpdateSession={(ses) => {
                  store.upsertSession(ses, true);
                  showToast('Sesión reubicada en hueco libre.');
                }}
                onOpenScenarios={() => setShowScenarioModal(true)}
                onNotify={showToast}
              />
            )}

            {activeNav === 'data' && (
              <DataExchangeView
                state={state}
                semesterId={semesterId}
                onImportJson={store.importFullState}
                onBackup={downloadFullBackup}
                onRestoreFull={restoreFullBackup}
                onApplyGenericImport={store.applyGenericImport}
                onApplyDocumentary={store.applyDocumentary}
                onResetSeed={store.resetToSeed}
                onUndo={() => { store.undo(); showToast('Cambio deshecho.'); }}
                onNotify={showToast}
                onTeacherFile={(file) => { setTeacherFile(file); setActiveNav('professors'); }}
              />
            )}

            {activeNav === 'pdf' && (
              <InstitutionalPdfView
                state={state}
                initialDegreeId={validDegreeId}
                onBack={() => setActiveNav('timetable')}
              />
            )}
          </Suspense>
          </ErrorBoundary>
        </main>
      </div>

      {/* Auto-Generate Modal (Background Web Worker) */}
      {showAutoGenModal && (
        <ErrorBoundary overlay>
        <Suspense fallback={null}>
          <AutoGenerateModal
            state={state}
            semesterId={semesterId}
            degreeId={validDegreeId}
            courseId={validCourseId}
            lastReport={draft?.result.report ?? null}
            draft={draft}
            onApplyDraft={applyReviewedDraft}
            isRunning={isSolverRunning}
            progress={solverProgress}
            canUndo={store.canUndo}
            onRun={handleRunAutoGenerate}
            reservationCounts={{ S1: weekly.ledgers.S1?.reservations.length ?? 0, S2: weekly.ledgers.S2?.reservations.length ?? 0 }}
            onCancel={handleCancelAutoGenerate}
            onClearScope={(sc, sem, deg, crs, keepLocked) => {
              if(!window.confirm("¿Vaciar las sesiones del ámbito seleccionado? Esta operación se puede deshacer.")) return;
              store.clearSessionsByScope(sc, sem, deg, crs, keepLocked);
              setDraft(null);
              showToast('Sesiones del ámbito seleccionado vaciadas.');
            }}
            onUndo={() => {
              store.undo();
              setDraft(null);
              showToast('Cambio deshecho.');
            }}
            onClose={() => {
              if (!isSolverRunning) setShowAutoGenModal(false);
            }}
          />
        </Suspense>
        </ErrorBoundary>
      )}

      {showNewCourse && <NewCourseDialog state={state} onClose={() => setShowNewCourse(false)} onConfirm={startNewCourse} />}

      {/* Global Quick Search Modal (Ctrl/Cmd + K) */}
      {showQuickSearch && (
        <QuickSearchModal
          state={state}
          onSelect={handleQuickSearchSelect}
          onClose={() => setShowQuickSearch(false)}
        />
      )}

      {/* Scenario Comparator Modal (Escenario A vs B) */}
      {showScenarioModal && (
        <ErrorBoundary overlay>
        <Suspense fallback={null}>
          <ScenarioComparatorModal
            state={state}
            semesterId={semesterId}
            scenarios={store.scenarios}
            onSaveScenario={store.saveScenario}
            onDeleteScenario={store.deleteScenario}
            onRestoreScenario={(id) => {
              const ok = store.restoreScenario(id);
              if (ok) showToast('Escenario aplicado (puedes deshacer si lo necesitas).');
              else showToast('Escenario no aplicado: referencias inválidas o escenario inexistente.');
              return ok;
            }}
            onClose={() => setShowScenarioModal(false)}
          />
        </Suspense>
        </ErrorBoundary>
      )}

      {/* Subtle Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="no-print fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-medium px-4 py-2.5 rounded-lg shadow-lg"
        >
          {toastMessage}
          {toastUndo && store.canUndo && (
            <button type="button" onClick={doUndo} className="ml-3 underline font-semibold min-h-6">Deshacer</button>
          )}
        </div>
      )}
    </div>
  );
}
