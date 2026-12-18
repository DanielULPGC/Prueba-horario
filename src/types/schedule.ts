export type DayId = 'LUNES' | 'MARTES' | 'MIERCOLES' | 'JUEVES' | 'VIERNES';

export type SemesterId = 'S1' | 'S2';

export type RoomType = 'ordinaria' | 'informatica' | 'taller' | 'laboratorio' | 'seminario';

export type AvailabilityStatus = 'disponible' | 'preferente' | 'no_disponible';

export type SessionKind = 'normal' | 'gran_grupo' | 'desdoblado';

export type SubjectColorKey =
  | 'lavender'
  | 'cream'
  | 'mint'
  | 'peach'
  | 'ice'
  | 'sage'
  | 'olive'
  | 'pearl'
  | 'rose'
  | 'sky'
  | 'amber'
  | 'apricot'
  | 'cobalt';

export interface TimeSlot {
  id: string; // e.g., '8-10', '10-12', '12-14', '15-17', '17-19', '19-21'
  label: string;
  startHour: number;
  endHour: number;
  shift: 'manana' | 'tarde';
}

export interface SemesterConfig {
  id: SemesterId;
  name: string; // PRIMER SEMESTRE
  dateRange: string; // del 9 de septiembre al 22 de diciembre
  weeksLabel: string; // SEMANA 1-15
}

export interface NonTeachingPeriod {
  id: string;
  label: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  semesterId: SemesterId;
}

/** Cambio puntual de una asignatura en un día concreto del calendario (no altera el horario semanal). */
export interface SubjectDateChange {
  id: string;
  subjectId: string;
  date: string; // YYYY-MM-DD: día de clase habitual que se cancela o se traslada
  slotId?: string; // Franja de la clase, si la asignatura tiene más de una ese día
  kind: 'cancelled' | 'moved';
  toDate?: string; // YYYY-MM-DD, solo si kind = 'moved'
  toStartHour?: number; // Hora nueva (opcional); por defecto, la de la clase original
  toEndHour?: number;
  note?: string;
}

export type ExamCallId = 'special' | 'ord1' | 'ord2' | 'extra';

/** Un examen del calendario de exámenes de la Facultad (se importa del PDF por titulación). */
export interface ExamEntry {
  id: string;
  degreeId: string;
  call: ExamCallId;
  date: string; // YYYY-MM-DD
  subjectName: string; // Tal como figura en el PDF
  subjectIds: string[]; // Asignaturas de la aplicación a las que corresponde
  courseIds: string[]; // Cursos o grupos a los que afecta (se deducen de las asignaturas)
  groups?: string[]; // Grupos que indica el PDF (C, D… o 1, 2)
  startHour?: number;
  endHour?: number;
  hourText?: string; // Hora tal como figura en el PDF (p. ej. «*» cuando no se concreta)
  room?: string; // Aula tal como figura en el PDF
  oral?: boolean;
  section?: string; // Tabla del PDF (p. ej. «3º EDUCACIÓN PRIMARIA»)
  roomId?: string; // Aula de la aplicación, si se ha elegido o se ha reconocido
  source?: 'pdf' | 'manual' | 'auto'; // De dónde viene: importado del PDF, creado a mano o propuesto por la aplicación
}

export interface FacultyConfig {
  universityName: string;
  universityShort: string;
  facultyName: string;
  facultyAcronym: string;
  academicYear: string;
  activeDays: DayId[];
  timeSlots: TimeSlot[];
  semesters: Record<SemesterId, SemesterConfig>;
  nonTeachingPeriods?: NonTeachingPeriod[];
  subjectDateChanges?: SubjectDateChange[];
  exams?: ExamEntry[];
  examCalls?: Partial<Record<ExamCallId, { from: string; to: string }>>;
}

export interface Degree {
  id: string;
  name: string; // GRADO EDUCACIÓN SOCIAL
  shortName: string; // Educación Social
  code: string;
}

export interface WeekPeriod {
  id: string;
  title?: string; // Optional sub-table title (e.g. Doble Grado host group or optatives block)
  roomLabel?: string; // Optional sub-table room heading
  weeksLabel: string; // e.g. "SEMANA 1-6", "SEMANA 7-10", "SEMANA 8-14", "SEMANA 15"
  weeksSubLabel?: string; // e.g. "(del 9 de septiembre al 18 de octubre)"
  startWeek: number;
  endWeek: number;
  days: DayId[];
  slotIds: string[];
  footnote?: string;
}

export interface CourseSemesterSettings {
  enabled: boolean;
  days: DayId[];
  slotIds?: string[]; // Optional subset of timeSlots (e.g. morning 8-14, afternoon 15-21, or mixed)
  defaultRoomId: string;
  parallelRoomIds?: string[]; // If present and length > 1, renders sub-columns per day (e.g. 4º S1: AULA 0.5 y AULA 0.6)
  headerRoomLabel?: string; // Optional override, e.g. "AULAS 0.5 (Aulario del Obelisco) y 0.6 (Edificio FCEDU)"
  weeksLabel?: string; // Optional override, e.g. "SEMANA 1-10"
  weeksSubLabel?: string; // Optional date range under weeksLabel
  weekPeriods?: WeekPeriod[]; // Optional multi-period / multi-subtable schedule definitions within the same semester
  headerNote?: string; // Optional banner above table, e.g. "Semana 1-7: Prácticum II"
  postTableNote?: string; // Optional note below table, e.g. "Semana 11-15: Prácticum I"
  footnote?: string;
}

export interface CourseGroup {
  id: string;
  degreeId: string;
  yearNumber: number; // 1, 2, 3, 4
  groupCode?: string; // Optional group letter e.g. 'C', 'D', 'E', 'F'
  label: string; // PRIMERO, PRIMERO C, TERCERO C (MENCIÓN EDUCACIÓN FÍSICA)
  fullTitle: string; // PRIMERO DE EDUCACIÓN SOCIAL, 1ºC EDUCACIÓN PRIMARIA
  subtitle?: string; // Optional mention(s), e.g. "MENCIÓN EDUCACIÓN FÍSICA"
  semesters: Record<SemesterId, CourseSemesterSettings>;
}

export interface Room {
  id: string;
  name: string; // AULA A11
  shortName: string; // AULA 0.5
  building: string; // Aulario del Obelisco
  type: RoomType;
  capacity: number; // Plazas; 0 = sin registrar
}

export interface Professor {
  id: string;
  name: string;
  department: string;
  maxWeeklyHours: number;
  // Key format: `${dayId}__${slotId}` -> AvailabilityStatus (defaults to 'disponible')
  availability: Record<string, AvailabilityStatus>;
}

/** Expected block counts explicitly declared for a named course period. */
export interface PeriodBlockRequirement {
  academicYear:string;
  courseId:string;
  semesterId:SemesterId;
  periodId:string;
  startWeek:number;
  endWeek:number;
  counts:Record<SessionKind,number>;
  source:string;
}

export interface Subject {
  id: string;
  code?: string; // Código oficial ULPGC de la asignatura (ej. 46300, 40243, 43801)
  degreeId: string;
  courseId: string;
  semesterId: SemesterId;
  name: string;
  color: SubjectColorKey;
  periodBlockRequirements?: PeriodBlockRequirement[];
  sessionsPerWeek: number; // Standard 2 sessions of 2h = 4h/week
  requiredRoomType: RoomType;
  preferredRoomId?: string; // Specific workshop/special room when required
  desdobladoRoomId?: string; // Optional specific room used only during desdoble sessions (e.g. Aula taller de plástica)
  professorId: string;
  professorByKind?: Partial<Record<SessionKind,string>>; // Explicit planning assignment per teaching mode
  teamIds?: string[]; // Equipo docente
  isElective: boolean;
  isMention?: boolean; // Parallel mention option (e.g. Musical vs Inglés in 3ºE/4ºE)
  sharedOfferKey?: string; // Links identical cross-group elective sessions so they share 1 room & 1 professor without conflict
  preferredParallelRoomId?: string; // For parallel electives like 4º (AULA 0.5 or AULA 0.6)
  hasDesdoble: boolean;
  granGrupoSessions?: number; // e.g., 1
  desdobladoSessions?: number; // e.g., 2
  desdobleNote?: string;
  roomNote?: string; // e.g. "(aula informática)"
}

export interface ScheduledSession {
  id: string;
  degreeId: string;
  courseId: string;
  semesterId: SemesterId;
  subjectId: string;
  day: DayId;
  slotId: string;
  roomId: string;
  professorId: string;
  kind: SessionKind;
  parallelRoomId?: string; // Matches column in parallel-room courses
  sharedOfferKey?: string; // Same key across courses sharing a single physical elective/host session
  periodId?: string; // Matches WeekPeriod.id when a course defines multiple week-range sub-tables
  locked?: boolean;
}

export type ConflictSeverity = 'error' | 'warning';

export type ConflictType =
  | 'invalid_session'
  | 'shared_room_mismatch'
  | 'excess_sessions'
  | 'room_overlap'
  | 'professor_overlap'
  | 'group_overlap'
  | 'professor_unavailable'
  | 'professor_overload'
  | 'room_type_mismatch'
  | 'room_instability'
  | 'same_subject_same_day'
  | 'unassigned_sessions'
  | 'professor_unassigned'
  | 'shared_professor_mismatch'
  | 'professor_subject_mismatch'
  | 'professor_extreme_day';

export interface ConflictItem {
  id: string;
  type: ConflictType;
  severity: ConflictSeverity;
  semesterId: SemesterId;
  day?: DayId;
  slotId?: string;
  sessionIds: string[];
  courseId?: string;
  subjectId?: string;
  roomId?: string;
  professorId?: string;
  title: string;
  detail: string;
}

export interface ScheduleQualityMetrics {
  studentGaps: number; // Huecos muertos de 2h entre clases del mismo día (mañana + tarde)
  morningStudentGaps?: number; // Huecos muertos en turno de mañana (8-14)
  afternoonStudentGaps?: number; // Huecos muertos en turno de tarde (15-21)
  studentBuildingSwitches: number; // Cambios de edificio en bloques consecutivos (alumnado)
  profBuildingSwitches: number; // Cambios de edificio en bloques consecutivos (profesorado)
  roomInstabilityCount: number; // Asignaturas repartidas en >1 aula distinta
  preferredSlotsHit: number; // Sesiones en franjas preferentes del docente
  overloadedProfessors?: number; // Docentes que superan su maxWeeklyHours
  totalSessions: number;
  objectivePenalty: number; // Penalización compuesta CB-CTT (menor es mejor)
}

export type PriorityProfile = 'balanced' | 'students' | 'teachers' | 'rooms';

export interface GenerationOptions {
  priorityProfile?: PriorityProfile;
  scope: 'course' | 'degree' | 'faculty';
  semesterId: SemesterId;
  degreeId: string;
  courseId: string;
  respectLocked: boolean;
  avoidSameDayRepeat: boolean;
  preferDefaultRoom: boolean;
  respectProfessorPreferences: boolean;
  minimizeBuildingSwitches?: boolean;
  enforceProfessorMaxHours?: boolean;
  optimizeLocalSearch?: boolean;
  syncLinkedGroups?: boolean;
  multiStartRuns?: number;
  seed?: number;
}

export interface SolverProgress {
  phase: 'preparing' | 'csp' | 'local_search' | 'evaluating' | 'done';
  percent: number;
  message: string;
  nodesVisited?: number;
  bestPenalty?: number;
  improvements?: number;
}

export interface GenerationIssue {
  subjectId: string;
  subjectName: string;
  courseTitle: string;
  missingSessions: number;
  reason: string;
}

export interface TaskDomainDiagnostic {
  taskId: string;
  kind?: SessionKind;
  subjectIds: string[];
  requestedBlocks: number;
  code: 'NO_COMMON_TIME' | 'NO_COMMON_ROOM' | 'FIXED_MIRROR_INCOMPATIBLE' | 'DOMAIN_NONEMPTY';
  compatibleRoomCount: number;
  compatibleRoomIds?: string[]; // Static room domain
  admissibleRoomCount: number;
}

export interface IndependentCheck {
  code: string;
  sessionIds: string[];
  detail: string;
}

export interface IndependentValidationReport {
  violations: IndependentCheck[];
  unassignedProfessorSessions: number;
  checkedSessions: number;
  documentedPeriodGroupsChecked?:number;
  observedPeriodGroupsWithoutRequirement?:number;
}

export interface GenerationTransitionReport {
  violations: IndependentCheck[];
  missingBlocks: number;
  excessBlocks: number;
  checkedSubjects: number;
  preservedSessions: number;
  secondaryGroupsChecked?: number;
  baselineLinksChecked?: number;
}

export interface PendingTaskDiagnostic {
  taskId: string;
  subjectIds: string[];
  kind: SessionKind;
  missingSubjectIds: string[];
  reason: 'NO_COMMON_TIME' | 'NO_COMMON_ROOM' | 'FIXED_MIRROR_INCOMPATIBLE' | 'NO_POLICY_POSITION' | 'NO_DIRECT_POSITION' | 'DIRECT_SCREEN_POSITION' | 'PARTIAL_ATOMIC_TASK';
  compatibleRoomIds: string[];
  admissibleRoomCount: number;
  nominalPositions: number;
  policyPositions: number;
  directPositions: number;
  blockedBy: Record<string,number>;
}
export interface GenerationReport {
  timestamp: string;
  scopeLabel: string;
  totalRequested: number;
  totalPlaced: number;
  keptLocked: number;
  durationMs: number;
  issues: GenerationIssue[];
  remainingErrors: number;
  seedUsed?: number;
  localSearchImprovements?: number;
  repairMoves?: number;
  coordinatedRepair?: {transactions:number; branches:number; backtracks:number; committed:number; movedUnits:number; recoveredBlocks:number; skippedEmptyDomains:number; budgetExhausted:boolean};
  bestRunIndex?: number;
  metricsAfter?: ScheduleQualityMetrics;
  taskDomains?: TaskDomainDiagnostic[];
  pendingTasks?: PendingTaskDiagnostic[];
  pendingTaskReconciled?: boolean;
  independentValidation?: IndependentValidationReport;
  transitionValidation?: GenerationTransitionReport;
}

export interface ScenarioSnapshot {
  formatVersion?: 2;
  fullState?: AppState;
  id: string;
  name: string;
  createdAt: string;
  semesterId: SemesterId;
  notes?: string;
  sessions: ScheduledSession[];
}

export interface AppState {
  version: number;
  config: FacultyConfig;
  degrees: Degree[];
  courses: CourseGroup[];
  rooms: Room[];
  professors: Professor[];
  subjects: Subject[];
  sessions: ScheduledSession[];
}

export const DAY_LABELS: Record<DayId, string> = {
  LUNES: 'LUNES',
  MARTES: 'MARTES',
  MIERCOLES: 'MIÉRCOLES',
  JUEVES: 'JUEVES',
  VIERNES: 'VIERNES',
};

export const DAY_SHORT_LABELS: Record<DayId, string> = {
  LUNES: 'Lun',
  MARTES: 'Mar',
  MIERCOLES: 'Mié',
  JUEVES: 'Jue',
  VIERNES: 'Vie',
};

export const ROOM_TYPE_LABELS: Record<RoomType, string> = {
  ordinaria: 'Ordinaria',
  informatica: 'Aula informática',
  taller: 'Aula taller / Música',
  laboratorio: 'Laboratorio',
  seminario: 'Seminario',
};

export const SUBJECT_COLORS: Record<
  SubjectColorKey,
  { label: string; bg: string; border: string; text: string; swatch: string }
> = {
  lavender: {
    label: 'Lavanda',
    bg: '#DDD0F4',
    border: '#B89EE6',
    text: '#1E1433',
    swatch: '#D4C2F0',
  },
  cream: {
    label: 'Crema',
    bg: '#FFF1C2',
    border: '#E6CC7A',
    text: '#292007',
    swatch: '#FDE8A4',
  },
  mint: {
    label: 'Verde menta',
    bg: '#DEF2D0',
    border: '#B2D99B',
    text: '#14290A',
    swatch: '#CBEAB8',
  },
  peach: {
    label: 'Melocotón',
    bg: '#FCE2D0',
    border: '#E8B899',
    text: '#2E1608',
    swatch: '#F8D1B6',
  },
  ice: {
    label: 'Azul hielo',
    bg: '#DCEBF9',
    border: '#A7C9EA',
    text: '#0C2238',
    swatch: '#C5E0F6',
  },
  sage: {
    label: 'Verde salvia',
    bg: '#A6D28B',
    border: '#7EB460',
    text: '#102607',
    swatch: '#95C678',
  },
  olive: {
    label: 'Verde claro',
    bg: '#E8F3DC',
    border: '#C1DBAA',
    text: '#18290C',
    swatch: '#D9EBC7',
  },
  pearl: {
    label: 'Gris perla',
    bg: '#E9ECEF',
    border: '#C3CCD5',
    text: '#182028',
    swatch: '#DCE1E6',
  },
  rose: {
    label: 'Rosa suave',
    bg: '#F8DCE4',
    border: '#E0AEBC',
    text: '#2F101A',
    swatch: '#F3C7D4',
  },
  sky: {
    label: 'Celeste',
    bg: '#D4F1F4',
    border: '#98D4DC',
    text: '#092A2E',
    swatch: '#BCE8ED',
  },
  amber: {
    label: 'Ámbar',
    bg: '#FBD766',
    border: '#D9AE2E',
    text: '#2A1F03',
    swatch: '#F7C948',
  },
  apricot: {
    label: 'Naranja suave',
    bg: '#F4AE7A',
    border: '#D6864C',
    text: '#2B1304',
    swatch: '#EC9E64',
  },
  cobalt: {
    label: 'Azul institucional',
    bg: '#1572B6',
    border: '#0D5287',
    text: '#FFFFFF',
    swatch: '#1572B6',
  },
};
