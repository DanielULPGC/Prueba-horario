import {
  AppState,
  CourseGroup,
  Degree,
  FacultyConfig,
  Professor,
  Room,
  ScheduledSession,
  Subject,
} from '../types/schedule';

import {
  primariaCourses,
  primariaProfessors,
  primariaRooms,
  primariaSessions,
  primariaSubjects,
} from './primariaSeedData';

import {
  infantilCourses,
  infantilProfessors,
  infantilRooms,
  infantilSessions,
  infantilSubjects,
} from './infantilSeedData';

import {
  dobleGradoCourses,
  dobleGradoHostHints,
  dobleGradoSessions,
  dobleGradoSubjects,
} from './dobleGradoSeedData';

import { resolveUlpgcSubjectCode } from './ulpgcSubjectCodes';

export const STORAGE_SCHEMA_VERSION = 6;

/**
 * Identifica los IDs de la plantilla ficticia antigua (v1-v4) para limpiarlos
 * automáticamente al migrar a v5 sin perder docentes reales añadidos por coordinación.
 */
export function isLegacyInventedProfessorId(id: string): boolean {
  return /^(prof-\d{1,2}|prof-ep-[a-z0-9]+|prof-ei-[a-z0-9]+)$/.test(id);
}

const defaultConfig: FacultyConfig = {
  universityName: 'Universidad de Las Palmas de Gran Canaria',
  universityShort: 'ULPGC',
  facultyName: 'FACULTAD DE CIENCIAS DE LA EDUCACIÓN',
  facultyAcronym: 'eDUC',
  academicYear: '2026-2027',
  activeDays: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'],
  timeSlots: [
    { id: '8-10', label: '8-10', startHour: 8, endHour: 10, shift: 'manana' },
    { id: '10-12', label: '10-12', startHour: 10, endHour: 12, shift: 'manana' },
    { id: '12-14', label: '12-14', startHour: 12, endHour: 14, shift: 'manana' },
    { id: '15-17', label: '15-17', startHour: 15, endHour: 17, shift: 'tarde' },
    { id: '17-19', label: '17-19', startHour: 17, endHour: 19, shift: 'tarde' },
    { id: '19-21', label: '19-21', startHour: 19, endHour: 21, shift: 'tarde' },
  ],
  semesters: {
    S1: {
      id: 'S1',
      name: 'PRIMER SEMESTRE',
      dateRange: 'del 9 de septiembre al 22 de diciembre',
      weeksLabel: 'SEMANA 1-15',
    },
    S2: {
      id: 'S2',
      name: 'SEGUNDO SEMESTRE',
      dateRange: 'del 1 de febrero al 21 de mayo',
      weeksLabel: 'SEMANA 1-15',
    },
  },
  nonTeachingPeriods: [
    {
      id: 'nt-s1-hispanidad',
      label: 'Fiesta Nacional de España',
      startDate: '2026-10-12',
      endDate: '2026-10-12',
      semesterId: 'S1',
    },
    {
      id: 'nt-s1-difuntos',
      label: 'Todos los Santos (festivo trasladado)',
      startDate: '2026-11-02',
      endDate: '2026-11-02',
      semesterId: 'S1',
    },
    {
      id: 'nt-s1-puente-dic',
      label: 'Inmaculada Concepción',
      startDate: '2026-12-08',
      endDate: '2026-12-08',
      semesterId: 'S1',
    },
    {
      id: 'nt-s2-carnaval',
      label: 'Martes de Carnaval (Las Palmas de G.C.)',
      startDate: '2027-02-09',
      endDate: '2027-02-09',
      semesterId: 'S2',
    },
    {
      id: 'nt-s2-semana-santa',
      label: 'Vacaciones de Semana Santa',
      startDate: '2027-03-22',
      endDate: '2027-03-28',
      semesterId: 'S2',
    },
  ],
};

const degrees: Degree[] = [
  {
    id: 'deg-edsoc',
    name: 'GRADO EDUCACIÓN SOCIAL',
    shortName: 'Educación Social',
    code: 'GES',
  },
  {
    id: 'deg-edpri',
    name: 'GRADO EDUCACIÓN PRIMARIA',
    shortName: 'Educación Primaria',
    code: 'GEP',
  },
  {
    id: 'deg-edinf',
    name: 'GRADO EDUCACIÓN INFANTIL',
    shortName: 'Educación Infantil',
    code: 'GEI',
  },
  {
    id: 'deg-doble',
    name: 'DOBLE GRADO EDUCACIÓN INFANTIL Y EDUCACIÓN PRIMARIA',
    shortName: 'Doble Grado EI + EP',
    code: 'DGEIP',
  },
];

const rooms: Room[] = [
  {
    id: 'room-a11',
    name: 'AULA A11',
    shortName: 'AULA A11',
    building: 'Aulario del Obelisco',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-a15',
    name: 'AULA A15',
    shortName: 'AULA A15',
    building: 'Aulario del Obelisco',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-25',
    name: 'AULA 2.5',
    shortName: 'AULA 2.5',
    building: 'Aulario de la Facultad de Ciencias de la Educación',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-05',
    name: 'AULA 0.5',
    shortName: 'AULA 0.5',
    building: 'Aulario del Obelisco',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-06',
    name: 'AULA 0.6',
    shortName: 'AULA 0.6',
    building: 'Edificio FCEDU',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-inf1',
    name: 'Aula Informática',
    shortName: 'Aula Informática',
    building: 'Edificio FCEDU',
    type: 'informatica',
    capacity: 0,
  },
  {
    id: 'room-a12',
    name: 'AULA A12',
    shortName: 'AULA A12',
    building: 'Aulario del Obelisco',
    type: 'ordinaria',
    capacity: 0,
  },
  ...primariaRooms,
  ...infantilRooms,
];

const professors: Professor[] = [...primariaProfessors, ...infantilProfessors];

const MORNING_SLOTS = ['8-10', '10-12', '12-14'];

const courses: CourseGroup[] = [
  {
    id: 'course-edsoc-1',
    degreeId: 'deg-edsoc',
    yearNumber: 1,
    label: 'PRIMERO',
    fullTitle: 'PRIMERO DE EDUCACIÓN SOCIAL',
    semesters: {
      S1: {
        enabled: true,
        days: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES'],
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a11',
      },
      S2: {
        enabled: true,
        days: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES'],
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a11',
        footnote:
          'Los desdobles comienzan el 16 de febrero y finalizan el 29 de abril. En el periodo que no hay desdobles la asignatura se impartirá los jueves de 8 a 10.',
      },
    },
  },
  {
    id: 'course-edsoc-2',
    degreeId: 'deg-edsoc',
    yearNumber: 2,
    label: 'SEGUNDO',
    fullTitle: 'SEGUNDO DE EDUCACIÓN SOCIAL',
    semesters: {
      S1: {
        enabled: true,
        days: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES'],
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a15',
      },
      S2: {
        enabled: true,
        days: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES'],
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a15',
      },
    },
  },
  {
    id: 'course-edsoc-3',
    degreeId: 'deg-edsoc',
    yearNumber: 3,
    label: 'TERCERO',
    fullTitle: 'TERCERO DE EDUCACIÓN SOCIAL',
    semesters: {
      S1: {
        enabled: true,
        days: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES'],
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-25',
      },
      S2: {
        enabled: true,
        days: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES'],
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-25',
      },
    },
  },
  {
    id: 'course-edsoc-4',
    degreeId: 'deg-edsoc',
    yearNumber: 4,
    label: 'CUARTO',
    fullTitle: 'CUARTO DE EDUCACIÓN SOCIAL',
    semesters: {
      S1: {
        enabled: true,
        days: ['LUNES', 'MARTES', 'MIERCOLES'],
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-05',
        parallelRoomIds: ['room-05', 'room-06'],
        headerRoomLabel: 'AULAS 0.5 (Aulario del Obelisco) y 0.6 (Edificio FCEDU)',
      },
      S2: {
        enabled: false,
        days: ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES'],
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-05',
      },
    },
  },
  ...primariaCourses,
  ...infantilCourses,
  ...dobleGradoCourses,
];

const subjects: Subject[] = [
  // ============ PRIMERO DE EDUCACIÓN SOCIAL - S1 ============
  {
    id: 'sub-es1-s1-psi',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-1',
    semesterId: 'S1',
    name: 'PSICOLOGÍA DEL DESARROLLO Y DEL APRENDIZAJE',
    color: 'lavender',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-1',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es1-s1-soc',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-1',
    semesterId: 'S1',
    name: 'SOCIOLOGÍA Y ANTROPOLOGÍA',
    color: 'cream',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-2',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es1-s1-doc',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-1',
    semesterId: 'S1',
    name: 'DOCUMENTACIÓN, COMUNICACIÓN Y TRATAMIENTO DE LA INFORMACIÓN',
    color: 'ice',
    sessionsPerWeek: 2,
    requiredRoomType: 'informatica',
    professorId: 'prof-3',
    isElective: false,
    hasDesdoble: false,
    roomNote: '(aula informática)',
  },
  {
    id: 'sub-es1-s1-teo',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-1',
    semesterId: 'S1',
    name: 'TEORÍA, HISTORIA E INSTITUCIONES DE EDUCACIÓN SOCIAL',
    color: 'mint',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-4',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es1-s1-der',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-1',
    semesterId: 'S1',
    name: 'DERECHOS DE CIUDADANÍA Y POLÍTICAS SOCIOEDUCATIVAS',
    color: 'peach',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-5',
    isElective: false,
    hasDesdoble: false,
  },

  // ============ SEGUNDO DE EDUCACIÓN SOCIAL - S1 ============
  {
    id: 'sub-es2-s1-igu',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-2',
    semesterId: 'S1',
    name: 'EDUCACIÓN PARA LA PROMOCIÓN DE LA IGUALDAD ENTRE LOS GÉNEROS',
    color: 'lavender',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-6',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es2-s1-div',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-2',
    semesterId: 'S1',
    name: 'DIVERSIDAD E INTERVENCIÓN SOCIOEDUCATIVA CON PERSONAS CON DISCAPACIDAD',
    color: 'mint',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-7',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es2-s1-est',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-2',
    semesterId: 'S1',
    name: 'ESTRATEGIAS PARA EL DESARROLLO CIENTÍFICO DE LA EDUCACIÓN SOCIAL',
    color: 'peach',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-8',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es2-s1-fun',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-2',
    semesterId: 'S1',
    name: 'FUNDAMENTOS DIDÁCTICOS DE LA INTERVENCIÓN SOCIAL',
    color: 'ice',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-10',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es2-s1-ing',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-2',
    semesterId: 'S1',
    name: 'INGLÉS EN CONTEXTOS SOCIOEDUCATIVOS B1+',
    color: 'cream',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-9',
    isElective: false,
    hasDesdoble: false,
  },

  // ============ TERCERO DE EDUCACIÓN SOCIAL - S1 ============
  {
    id: 'sub-es3-s1-eva',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-3',
    semesterId: 'S1',
    name: 'EVALUACIÓN DE APRENDIZAJES Y PROGRAMAS DE INTERVENCIÓN',
    color: 'ice',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-11',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es3-s1-val',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-3',
    semesterId: 'S1',
    name: 'VALORES Y ÉTICA EN EDUCACIÓN SOCIAL',
    color: 'mint',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-12',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es3-s1-inc',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-3',
    semesterId: 'S1',
    name: 'INTERVENCIÓN EDUCATIVA PARA LA INCLUSIÓN DE PERSONAS Y COMUNIDADES EN RIESGO DE EXCLUSIÓN',
    color: 'lavender',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-12',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es3-s1-hab',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-3',
    semesterId: 'S1',
    name: 'HABILIDADES SOCIALES Y COMUNICACIÓN',
    color: 'peach',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-13',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es3-s1-adu',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-3',
    semesterId: 'S1',
    name: 'EDUCACIÓN DE PERSONAS ADULTAS',
    color: 'cream',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-14',
    isElective: false,
    hasDesdoble: false,
  },

  // ============ CUARTO DE EDUCACIÓN SOCIAL - S1 (OPTATIVAS EN PARALELO) ============
  {
    id: 'sub-es4-s1-esc',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-4',
    semesterId: 'S1',
    name: 'EDUCACIÓN SOCIAL EN CONTEXTOS ESCOLARES',
    color: 'cream',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-15',
    isElective: true,
    preferredParallelRoomId: 'room-05',
    hasDesdoble: false,
  },
  {
    id: 'sub-es4-s1-may',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-4',
    semesterId: 'S1',
    name: 'INTERVENCIÓN SOCIOEDUCATIVA CON MAYORES',
    color: 'mint',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-16',
    isElective: true,
    preferredParallelRoomId: 'room-06',
    hasDesdoble: false,
  },
  {
    id: 'sub-es4-s1-jud',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-4',
    semesterId: 'S1',
    name: 'INTERVENCIÓN SOCIOEDUCATIVA EN EL ÁMBITO JUDICIAL',
    color: 'ice',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-18',
    isElective: true,
    preferredParallelRoomId: 'room-05',
    hasDesdoble: false,
  },
  {
    id: 'sub-es4-s1-afe',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-4',
    semesterId: 'S1',
    name: 'EDUCACIÓN AFECTIVO-SEXUAL',
    color: 'peach',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-6',
    isElective: true,
    preferredParallelRoomId: 'room-06',
    hasDesdoble: false,
  },
  {
    id: 'sub-es4-s1-coo',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-4',
    semesterId: 'S1',
    name: 'EDUCACIÓN SOCIAL EN LA COOPERACIÓN INTERNACIONAL PARA EL DESARROLLO Y PARA LA SOLIDARIDAD',
    color: 'olive',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-17',
    isElective: true,
    preferredParallelRoomId: 'room-05',
    hasDesdoble: false,
  },
  {
    id: 'sub-es4-s1-amb',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-4',
    semesterId: 'S1',
    name: 'EDUCACIÓN AMBIENTAL Y DESARROLLO SOSTENIBLE',
    color: 'sage',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-15',
    isElective: true,
    preferredParallelRoomId: 'room-06',
    hasDesdoble: false,
  },
  {
    id: 'sub-es4-s1-inf',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-4',
    semesterId: 'S1',
    name: 'INFANCIA, ADOLESCENCIA Y JUVENTUD EN SITUACIÓN DE RIESGO Y CONFLICTO SOCIAL',
    color: 'pearl',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-18',
    isElective: true,
    preferredParallelRoomId: 'room-05',
    hasDesdoble: false,
  },
  {
    id: 'sub-es4-s1-adi',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-4',
    semesterId: 'S1',
    name: 'INTERVENCIÓN SOCIOEDUCATIVA PARA LA PROMOCIÓN DE HÁBITOS DE VIDA SALUDABLE Y REEDUCACIÓN DE ADICCIONES',
    color: 'lavender',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-16',
    isElective: true,
    preferredParallelRoomId: 'room-06',
    hasDesdoble: false,
  },

  // ============ PRIMERO DE EDUCACIÓN SOCIAL - S2 ============
  {
    id: 'sub-es1-s2-des',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-1',
    semesterId: 'S2',
    name: 'DESARROLLO PROFESIONAL Y COMUNIDADES DE PRÁCTICAS',
    color: 'ice',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-4',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es1-s2-est',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-1',
    semesterId: 'S2',
    name: 'ESTRUCTURA Y CAMBIO SOCIAL',
    color: 'peach',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-2',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es1-s2-ped',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-1',
    semesterId: 'S2',
    name: 'PEDAGOGÍA SOCIAL',
    color: 'lavender',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-6',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es1-s2-tic',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-1',
    semesterId: 'S2',
    name: 'TECNOLOGÍA DE LA INFORMACIÓN Y LA COMUNICACIÓN',
    color: 'mint',
    sessionsPerWeek: 2,
    requiredRoomType: 'informatica',
    professorId: 'prof-3',
    isElective: false,
    hasDesdoble: false,
    roomNote: '(aula informática)',
  },
  {
    id: 'sub-es1-s2-ing',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-1',
    semesterId: 'S2',
    name: 'COMUNICACIÓN ORAL Y ESCRITA EN LENGUA INGLESA EN EL DESARROLLO PROFESIONAL',
    color: 'cream',
    sessionsPerWeek: 3, // 1 Gran grupo + 2 Grupo desdoblado
    requiredRoomType: 'ordinaria',
    professorId: 'prof-9',
    isElective: false,
    hasDesdoble: true,
    granGrupoSessions: 1,
    desdobladoSessions: 2,
    desdobleNote:
      'Los desdobles comienzan el 16 de febrero y finalizan el 29 de abril. En el periodo que no hay desdobles la asignatura se impartirá los jueves de 8 a 10.',
  },

  // ============ SEGUNDO DE EDUCACIÓN SOCIAL - S2 ============
  {
    id: 'sub-es2-s2-din',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-2',
    semesterId: 'S2',
    name: 'DINÁMICA DE GRUPOS',
    color: 'ice',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-13',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es2-s2-mul',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-2',
    semesterId: 'S2',
    name: 'EDUCACIÓN EN CONTEXTOS DE MULTICULTURALIDAD',
    color: 'peach',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-7',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es2-s2-psi',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-2',
    semesterId: 'S2',
    name: 'PSICOLOGÍA SOCIAL',
    color: 'lavender',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-1',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es2-s2-ori',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-2',
    semesterId: 'S2',
    name: 'ORIENTACIÓN Y FORMACIÓN SOCIOLABORAL A LO LARGO DE LA VIDA',
    color: 'cream',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-8',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es2-s2-par',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-2',
    semesterId: 'S2',
    name: 'PARTICIPACIÓN COMUNITARIA Y CREATIVIDAD SOCIAL',
    color: 'mint',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-10',
    isElective: false,
    hasDesdoble: false,
  },

  // ============ TERCERO DE EDUCACIÓN SOCIAL - S2 ============
  {
    id: 'sub-es3-s2-dir',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-3',
    semesterId: 'S2',
    name: 'DIRECCIÓN Y GESTIÓN DE SERVICIOS Y ORGANIZACIONES SOCIOEDUCATIVAS',
    color: 'mint',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-11',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es3-s2-dis',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-3',
    semesterId: 'S2',
    name: 'DISEÑO Y EVALUACIÓN DEL CAMBIO DE ACTITUDES: UN ENFOQUE DE MÁRKETING SOCIAL',
    color: 'peach',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-17',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es3-s2-ges',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-3',
    semesterId: 'S2',
    name: 'GESTIÓN DEL CONOCIMIENTO Y DESARROLLO ORGANIZATIVO DE LAS ORGANIZACIONES SOCIOEDUCATIVAS',
    color: 'ice',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-15',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es3-s2-rel',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-3',
    semesterId: 'S2',
    name: 'RELACIÓN DE AYUDA PERSONAL Y SOCIAL',
    color: 'lavender',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-12',
    isElective: false,
    hasDesdoble: false,
  },
  {
    id: 'sub-es3-s2-fam',
    degreeId: 'deg-edsoc',
    courseId: 'course-edsoc-3',
    semesterId: 'S2',
    name: 'EDUCACIÓN E INTERVENCIÓN PSICOEDUCATIVA CON FAMILIAS EN SITUACIÓN DE RIESGO PSICOSOCIAL',
    color: 'cream',
    sessionsPerWeek: 2,
    requiredRoomType: 'ordinaria',
    professorId: 'prof-14',
    isElective: false,
    hasDesdoble: false,
  },

  // ============ GRADO EN EDUCACIÓN PRIMARIA 2026-2027 COMPLETO (1ºC-4ºF, S1 y S2) ============
  ...primariaSubjects,

  // ============ GRADO EN EDUCACIÓN INFANTIL 2026-2027 COMPLETO (1ºA-4ºB, S1 y S2) ============
  ...infantilSubjects,

  // ============ DOBLE GRADO INFANTIL + PRIMARIA 2026-2027 COMPLETO (1º-3º, S1 y S2) ============
  ...dobleGradoSubjects,
];

const sessions: ScheduledSession[] = [
  // ============ PRIMERO ED. SOCIAL S1 (AULA A11 + Aula Informática) ============
  { id: 'ses-1', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S1', subjectId: 'sub-es1-s1-doc', day: 'LUNES', slotId: '10-12', roomId: 'room-inf1', professorId: 'prof-3', kind: 'normal' },
  { id: 'ses-2', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S1', subjectId: 'sub-es1-s1-teo', day: 'LUNES', slotId: '12-14', roomId: 'room-a11', professorId: 'prof-4', kind: 'normal' },
  { id: 'ses-3', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S1', subjectId: 'sub-es1-s1-psi', day: 'MARTES', slotId: '8-10', roomId: 'room-a11', professorId: 'prof-1', kind: 'normal' },
  { id: 'ses-4', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S1', subjectId: 'sub-es1-s1-soc', day: 'MARTES', slotId: '10-12', roomId: 'room-a11', professorId: 'prof-2', kind: 'normal' },
  { id: 'ses-5', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S1', subjectId: 'sub-es1-s1-der', day: 'MARTES', slotId: '12-14', roomId: 'room-a11', professorId: 'prof-5', kind: 'normal' },
  { id: 'ses-6', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S1', subjectId: 'sub-es1-s1-teo', day: 'MIERCOLES', slotId: '10-12', roomId: 'room-a11', professorId: 'prof-4', kind: 'normal' },
  { id: 'ses-7', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S1', subjectId: 'sub-es1-s1-doc', day: 'MIERCOLES', slotId: '12-14', roomId: 'room-inf1', professorId: 'prof-3', kind: 'normal' },
  { id: 'ses-8', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S1', subjectId: 'sub-es1-s1-soc', day: 'JUEVES', slotId: '8-10', roomId: 'room-a11', professorId: 'prof-2', kind: 'normal' },
  { id: 'ses-9', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S1', subjectId: 'sub-es1-s1-psi', day: 'JUEVES', slotId: '10-12', roomId: 'room-a11', professorId: 'prof-1', kind: 'normal' },
  { id: 'ses-10', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S1', subjectId: 'sub-es1-s1-der', day: 'JUEVES', slotId: '12-14', roomId: 'room-a11', professorId: 'prof-5', kind: 'normal' },

  // ============ SEGUNDO ED. SOCIAL S1 (AULA A15) ============
  { id: 'ses-11', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S1', subjectId: 'sub-es2-s1-div', day: 'LUNES', slotId: '10-12', roomId: 'room-a15', professorId: 'prof-7', kind: 'normal' },
  { id: 'ses-12', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S1', subjectId: 'sub-es2-s1-ing', day: 'LUNES', slotId: '12-14', roomId: 'room-a15', professorId: 'prof-9', kind: 'normal' },
  { id: 'ses-13', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S1', subjectId: 'sub-es2-s1-igu', day: 'MARTES', slotId: '8-10', roomId: 'room-a15', professorId: 'prof-6', kind: 'normal' },
  { id: 'ses-14', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S1', subjectId: 'sub-es2-s1-est', day: 'MARTES', slotId: '10-12', roomId: 'room-a15', professorId: 'prof-8', kind: 'normal' },
  { id: 'ses-15', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S1', subjectId: 'sub-es2-s1-ing', day: 'MARTES', slotId: '12-14', roomId: 'room-a15', professorId: 'prof-9', kind: 'normal' },
  { id: 'ses-16', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S1', subjectId: 'sub-es2-s1-fun', day: 'MIERCOLES', slotId: '10-12', roomId: 'room-a15', professorId: 'prof-10', kind: 'normal' },
  { id: 'ses-17', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S1', subjectId: 'sub-es2-s1-div', day: 'MIERCOLES', slotId: '12-14', roomId: 'room-a15', professorId: 'prof-7', kind: 'normal' },
  { id: 'ses-18', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S1', subjectId: 'sub-es2-s1-igu', day: 'JUEVES', slotId: '8-10', roomId: 'room-a15', professorId: 'prof-6', kind: 'normal' },
  { id: 'ses-19', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S1', subjectId: 'sub-es2-s1-est', day: 'JUEVES', slotId: '10-12', roomId: 'room-a15', professorId: 'prof-8', kind: 'normal' },
  { id: 'ses-20', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S1', subjectId: 'sub-es2-s1-fun', day: 'JUEVES', slotId: '12-14', roomId: 'room-a15', professorId: 'prof-10', kind: 'normal' },

  // ============ TERCERO ED. SOCIAL S1 (AULA 2.5) ============
  { id: 'ses-21', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S1', subjectId: 'sub-es3-s1-eva', day: 'LUNES', slotId: '8-10', roomId: 'room-25', professorId: 'prof-11', kind: 'normal' },
  { id: 'ses-22', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S1', subjectId: 'sub-es3-s1-val', day: 'LUNES', slotId: '10-12', roomId: 'room-25', professorId: 'prof-12', kind: 'normal' },
  { id: 'ses-23', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S1', subjectId: 'sub-es3-s1-inc', day: 'MARTES', slotId: '10-12', roomId: 'room-25', professorId: 'prof-12', kind: 'normal' },
  { id: 'ses-24', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S1', subjectId: 'sub-es3-s1-hab', day: 'MARTES', slotId: '12-14', roomId: 'room-25', professorId: 'prof-13', kind: 'normal' },
  { id: 'ses-25', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S1', subjectId: 'sub-es3-s1-eva', day: 'MIERCOLES', slotId: '8-10', roomId: 'room-25', professorId: 'prof-11', kind: 'normal' },
  { id: 'ses-26', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S1', subjectId: 'sub-es3-s1-val', day: 'MIERCOLES', slotId: '10-12', roomId: 'room-25', professorId: 'prof-12', kind: 'normal' },
  { id: 'ses-27', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S1', subjectId: 'sub-es3-s1-adu', day: 'MIERCOLES', slotId: '12-14', roomId: 'room-25', professorId: 'prof-14', kind: 'normal' },
  { id: 'ses-28', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S1', subjectId: 'sub-es3-s1-hab', day: 'JUEVES', slotId: '8-10', roomId: 'room-25', professorId: 'prof-13', kind: 'normal' },
  { id: 'ses-29', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S1', subjectId: 'sub-es3-s1-inc', day: 'JUEVES', slotId: '10-12', roomId: 'room-25', professorId: 'prof-12', kind: 'normal' },
  { id: 'ses-30', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S1', subjectId: 'sub-es3-s1-adu', day: 'JUEVES', slotId: '12-14', roomId: 'room-25', professorId: 'prof-14', kind: 'normal' },

  // ============ CUARTO ED. SOCIAL S1 (AULAS 0.5 y 0.6 EN PARALELO) ============
  { id: 'ses-31', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-esc', day: 'LUNES', slotId: '10-12', roomId: 'room-05', parallelRoomId: 'room-05', professorId: 'prof-15', kind: 'normal' },
  { id: 'ses-32', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-may', day: 'LUNES', slotId: '10-12', roomId: 'room-06', parallelRoomId: 'room-06', professorId: 'prof-16', kind: 'normal' },
  { id: 'ses-33', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-jud', day: 'LUNES', slotId: '12-14', roomId: 'room-05', parallelRoomId: 'room-05', professorId: 'prof-18', kind: 'normal' },
  { id: 'ses-34', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-afe', day: 'LUNES', slotId: '12-14', roomId: 'room-06', parallelRoomId: 'room-06', professorId: 'prof-6', kind: 'normal' },

  { id: 'ses-35', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-coo', day: 'MARTES', slotId: '8-10', roomId: 'room-05', parallelRoomId: 'room-05', professorId: 'prof-17', kind: 'normal' },
  { id: 'ses-36', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-amb', day: 'MARTES', slotId: '8-10', roomId: 'room-06', parallelRoomId: 'room-06', professorId: 'prof-15', kind: 'normal' },
  { id: 'ses-37', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-esc', day: 'MARTES', slotId: '10-12', roomId: 'room-05', parallelRoomId: 'room-05', professorId: 'prof-15', kind: 'normal' },
  { id: 'ses-38', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-may', day: 'MARTES', slotId: '10-12', roomId: 'room-06', parallelRoomId: 'room-06', professorId: 'prof-16', kind: 'normal' },
  { id: 'ses-39', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-inf', day: 'MARTES', slotId: '12-14', roomId: 'room-05', parallelRoomId: 'room-05', professorId: 'prof-18', kind: 'normal' },
  { id: 'ses-40', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-adi', day: 'MARTES', slotId: '12-14', roomId: 'room-06', parallelRoomId: 'room-06', professorId: 'prof-16', kind: 'normal' },

  { id: 'ses-41', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-inf', day: 'MIERCOLES', slotId: '8-10', roomId: 'room-05', parallelRoomId: 'room-05', professorId: 'prof-18', kind: 'normal' },
  { id: 'ses-42', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-adi', day: 'MIERCOLES', slotId: '8-10', roomId: 'room-06', parallelRoomId: 'room-06', professorId: 'prof-16', kind: 'normal' },
  { id: 'ses-43', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-jud', day: 'MIERCOLES', slotId: '10-12', roomId: 'room-05', parallelRoomId: 'room-05', professorId: 'prof-18', kind: 'normal' },
  { id: 'ses-44', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-afe', day: 'MIERCOLES', slotId: '10-12', roomId: 'room-06', parallelRoomId: 'room-06', professorId: 'prof-6', kind: 'normal' },
  { id: 'ses-45', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-coo', day: 'MIERCOLES', slotId: '12-14', roomId: 'room-05', parallelRoomId: 'room-05', professorId: 'prof-17', kind: 'normal' },
  { id: 'ses-46', degreeId: 'deg-edsoc', courseId: 'course-edsoc-4', semesterId: 'S1', subjectId: 'sub-es4-s1-amb', day: 'MIERCOLES', slotId: '12-14', roomId: 'room-06', parallelRoomId: 'room-06', professorId: 'prof-15', kind: 'normal' },

  // ============ PRIMERO ED. SOCIAL S2 (AULA A11 + Aula Informática + Desdobles Inglés) ============
  { id: 'ses-47', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S2', subjectId: 'sub-es1-s2-des', day: 'LUNES', slotId: '8-10', roomId: 'room-a11', professorId: 'prof-4', kind: 'normal' },
  { id: 'ses-48', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S2', subjectId: 'sub-es1-s2-est', day: 'LUNES', slotId: '10-12', roomId: 'room-a11', professorId: 'prof-2', kind: 'normal' },
  { id: 'ses-49', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S2', subjectId: 'sub-es1-s2-tic', day: 'LUNES', slotId: '12-14', roomId: 'room-inf1', professorId: 'prof-3', kind: 'normal' },
  { id: 'ses-50', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S2', subjectId: 'sub-es1-s2-ped', day: 'MARTES', slotId: '10-12', roomId: 'room-a11', professorId: 'prof-6', kind: 'normal' },
  { id: 'ses-51', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S2', subjectId: 'sub-es1-s2-ing', day: 'MARTES', slotId: '12-14', roomId: 'room-a11', professorId: 'prof-9', kind: 'gran_grupo' },
  { id: 'ses-52', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S2', subjectId: 'sub-es1-s2-est', day: 'MIERCOLES', slotId: '8-10', roomId: 'room-a11', professorId: 'prof-2', kind: 'normal' },
  { id: 'ses-53', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S2', subjectId: 'sub-es1-s2-des', day: 'MIERCOLES', slotId: '10-12', roomId: 'room-a11', professorId: 'prof-4', kind: 'normal' },
  { id: 'ses-54', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S2', subjectId: 'sub-es1-s2-tic', day: 'MIERCOLES', slotId: '12-14', roomId: 'room-inf1', professorId: 'prof-3', kind: 'normal' },
  { id: 'ses-55', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S2', subjectId: 'sub-es1-s2-ing', day: 'JUEVES', slotId: '8-10', roomId: 'room-a11', professorId: 'prof-9', kind: 'desdoblado' },
  { id: 'ses-56', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S2', subjectId: 'sub-es1-s2-ped', day: 'JUEVES', slotId: '10-12', roomId: 'room-a11', professorId: 'prof-6', kind: 'normal' },
  { id: 'ses-57', degreeId: 'deg-edsoc', courseId: 'course-edsoc-1', semesterId: 'S2', subjectId: 'sub-es1-s2-ing', day: 'JUEVES', slotId: '12-14', roomId: 'room-a11', professorId: 'prof-9', kind: 'desdoblado' },

  // ============ SEGUNDO ED. SOCIAL S2 (AULA A15) ============
  { id: 'ses-58', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S2', subjectId: 'sub-es2-s2-din', day: 'LUNES', slotId: '8-10', roomId: 'room-a15', professorId: 'prof-13', kind: 'normal' },
  { id: 'ses-59', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S2', subjectId: 'sub-es2-s2-mul', day: 'LUNES', slotId: '10-12', roomId: 'room-a15', professorId: 'prof-7', kind: 'normal' },
  { id: 'ses-60', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S2', subjectId: 'sub-es2-s2-ori', day: 'LUNES', slotId: '12-14', roomId: 'room-a15', professorId: 'prof-8', kind: 'normal' },
  { id: 'ses-61', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S2', subjectId: 'sub-es2-s2-psi', day: 'MARTES', slotId: '10-12', roomId: 'room-a15', professorId: 'prof-1', kind: 'normal' },
  { id: 'ses-62', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S2', subjectId: 'sub-es2-s2-par', day: 'MARTES', slotId: '12-14', roomId: 'room-a15', professorId: 'prof-10', kind: 'normal' },
  { id: 'ses-63', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S2', subjectId: 'sub-es2-s2-mul', day: 'MIERCOLES', slotId: '8-10', roomId: 'room-a15', professorId: 'prof-7', kind: 'normal' },
  { id: 'ses-64', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S2', subjectId: 'sub-es2-s2-din', day: 'MIERCOLES', slotId: '10-12', roomId: 'room-a15', professorId: 'prof-13', kind: 'normal' },
  { id: 'ses-65', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S2', subjectId: 'sub-es2-s2-psi', day: 'JUEVES', slotId: '8-10', roomId: 'room-a15', professorId: 'prof-1', kind: 'normal' },
  { id: 'ses-66', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S2', subjectId: 'sub-es2-s2-ori', day: 'JUEVES', slotId: '10-12', roomId: 'room-a15', professorId: 'prof-8', kind: 'normal' },
  { id: 'ses-67', degreeId: 'deg-edsoc', courseId: 'course-edsoc-2', semesterId: 'S2', subjectId: 'sub-es2-s2-par', day: 'JUEVES', slotId: '12-14', roomId: 'room-a15', professorId: 'prof-10', kind: 'normal' },

  // ============ TERCERO ED. SOCIAL S2 (AULA 2.5) ============
  { id: 'ses-68', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S2', subjectId: 'sub-es3-s2-dir', day: 'LUNES', slotId: '8-10', roomId: 'room-25', professorId: 'prof-11', kind: 'normal' },
  { id: 'ses-69', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S2', subjectId: 'sub-es3-s2-dis', day: 'LUNES', slotId: '10-12', roomId: 'room-25', professorId: 'prof-17', kind: 'normal' },
  { id: 'ses-70', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S2', subjectId: 'sub-es3-s2-ges', day: 'MARTES', slotId: '10-12', roomId: 'room-25', professorId: 'prof-15', kind: 'normal' },
  { id: 'ses-71', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S2', subjectId: 'sub-es3-s2-fam', day: 'MARTES', slotId: '12-14', roomId: 'room-25', professorId: 'prof-14', kind: 'normal' },
  { id: 'ses-72', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S2', subjectId: 'sub-es3-s2-ges', day: 'MIERCOLES', slotId: '8-10', roomId: 'room-25', professorId: 'prof-15', kind: 'normal' },
  { id: 'ses-73', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S2', subjectId: 'sub-es3-s2-rel', day: 'MIERCOLES', slotId: '10-12', roomId: 'room-25', professorId: 'prof-12', kind: 'normal' },
  { id: 'ses-74', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S2', subjectId: 'sub-es3-s2-dis', day: 'MIERCOLES', slotId: '12-14', roomId: 'room-25', professorId: 'prof-17', kind: 'normal' },
  { id: 'ses-75', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S2', subjectId: 'sub-es3-s2-dir', day: 'JUEVES', slotId: '8-10', roomId: 'room-25', professorId: 'prof-11', kind: 'normal' },
  { id: 'ses-76', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S2', subjectId: 'sub-es3-s2-fam', day: 'JUEVES', slotId: '10-12', roomId: 'room-25', professorId: 'prof-14', kind: 'normal' },
  { id: 'ses-77', degreeId: 'deg-edsoc', courseId: 'course-edsoc-3', semesterId: 'S2', subjectId: 'sub-es3-s2-rel', day: 'JUEVES', slotId: '12-14', roomId: 'room-25', professorId: 'prof-12', kind: 'normal' },

  // ============ GRADO EN EDUCACIÓN PRIMARIA 2026-2027 COMPLETO (1ºC-4ºF, S1 y S2) ============
  ...primariaSessions,

  // ============ GRADO EN EDUCACIÓN INFANTIL 2026-2027 COMPLETO (1ºA-4ºB, S1 y S2) ============
  ...infantilSessions,

  // ============ DOBLE GRADO INFANTIL + PRIMARIA 2026-2027 COMPLETO (1º-3º, S1 y S2) ============
  ...dobleGradoSessions,
];

function normalizeText(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toUpperCase()
    .trim();
}

function getWeekRangeForSeed(
  courseMap: Map<string, CourseGroup>,
  ses: ScheduledSession
): [number, number] {
  const crs = courseMap.get(ses.courseId);
  const periods = crs?.semesters[ses.semesterId]?.weekPeriods;
  if (periods && periods.length > 0 && ses.periodId) {
    const found = periods.find((p) => p.id === ses.periodId);
    if (found) return [found.startWeek, found.endWeek];
  }
  return [1, 15];
}

function linkDobleGradoSessions(
  allCourses: CourseGroup[],
  allSubjects: Subject[],
  allSessions: ScheduledSession[]
) {
  const courseMap = new Map(allCourses.map((c) => [c.id, c]));
  const subjectMap = new Map(allSubjects.map((s) => [s.id, s]));
  const sessionById = new Map(allSessions.map((s) => [s.id, s]));
  const hostSessions = allSessions.filter((s) => s.degreeId !== 'deg-doble');

  for (const hint of dobleGradoHostHints) {
    const dgSes = sessionById.get(hint.sessionId);
    if (!dgSes) continue;
    const dgSub = subjectMap.get(dgSes.subjectId);
    const dgRange = getWeekRangeForSeed(courseMap, dgSes);
    const kw = normalizeText(hint.subjectKeyword);

    const sameTimeHosts = hostSessions.filter((h) => {
      if (h.semesterId !== dgSes.semesterId || h.day !== dgSes.day || h.slotId !== dgSes.slotId) {
        return false;
      }
      const hRange = getWeekRangeForSeed(courseMap, h);
      return hRange[0] <= dgRange[1] && dgRange[0] <= hRange[1];
    });

    const host =
      sameTimeHosts.find((h) => {
        if (h.courseId !== hint.hostCourseId) return false;
        const hSub = subjectMap.get(h.subjectId);
        return hSub ? normalizeText(hSub.name).includes(kw) : false;
      }) ??
      sameTimeHosts.find((h) => h.courseId === hint.hostCourseId) ??
      sameTimeHosts.find((h) => {
        const hSub = subjectMap.get(h.subjectId);
        return hSub ? normalizeText(hSub.name).includes(kw) : false;
      }) ??
      sameTimeHosts.find((h) => h.roomId === dgSes.roomId);

    if (host) {
      const hostSub = subjectMap.get(host.subjectId);
      const sharedKey =
        host.sharedOfferKey ??
        hostSub?.sharedOfferKey ??
        `shared-dg-${host.semesterId}-${host.subjectId}`;

      // Propagate sharedOfferKey to ALL overlapping week-period host sessions of the same subject
      // (e.g. both W1-6 and W7-10 in 2ºB Infantil S1, or W8-14 and W15 in 3ºA Infantil S2)
      for (const h of sameTimeHosts) {
        if (h.subjectId === host.subjectId) {
          h.sharedOfferKey = sharedKey;
        }
      }
      host.sharedOfferKey = sharedKey;
      dgSes.sharedOfferKey = sharedKey;
      dgSes.roomId = host.roomId;
      dgSes.professorId = host.professorId;

      if (hostSub && !hostSub.sharedOfferKey) {
        hostSub.sharedOfferKey = sharedKey;
      }
      if (dgSub) {
        dgSub.sharedOfferKey = sharedKey;
        if (host.professorId) dgSub.professorId = host.professorId;
        if (hostSub?.code) dgSub.code = hostSub.code;
        if (!dgSub.preferredRoomId && host.roomId) dgSub.preferredRoomId = host.roomId;
        if (hostSub?.desdobladoRoomId && !dgSub.desdobladoRoomId) {
          dgSub.desdobladoRoomId = hostSub.desdobladoRoomId;
        }
      }
    } else {
      const fallbackHostSub = allSubjects.find(
        (s) =>
          s.semesterId === dgSes.semesterId &&
          s.courseId === hint.hostCourseId &&
          normalizeText(s.name).includes(kw)
      );
      if (dgSub) {
        if (fallbackHostSub?.code) {
          dgSub.code = fallbackHostSub.code;
        } else {
          const hostCourse = courseMap.get(hint.hostCourseId);
          dgSub.code =
            dgSub.code ?? resolveUlpgcSubjectCode('deg-doble', dgSub.name, hostCourse?.degreeId);
        }
      }
      dgSes.professorId = '';
    }
  }
}

export function createSeedState(): AppState {
  const clonedCourses: CourseGroup[] = JSON.parse(JSON.stringify(courses));
  const clonedSubjects: Subject[] = (JSON.parse(JSON.stringify(subjects)) as Subject[]).map(
    (sub) => ({
      ...sub,
      professorId: '',
      code: sub.code ?? resolveUlpgcSubjectCode(sub.degreeId, sub.name),
    })
  );
  const clonedSessions: ScheduledSession[] = (
    JSON.parse(JSON.stringify(sessions)) as ScheduledSession[]
  ).map((ses) => ({
    ...ses,
    professorId: '',
  }));

  linkDobleGradoSessions(clonedCourses, clonedSubjects, clonedSessions);

  // Ensure every Doble Grado subject without a direct host-session match still resolves its official code
  for (const sub of clonedSubjects) {
    if (!sub.code) {
      sub.code = resolveUlpgcSubjectCode(sub.degreeId, sub.name);
    }
  }

  return {
    version: STORAGE_SCHEMA_VERSION,
    config: JSON.parse(JSON.stringify(defaultConfig)),
    degrees: JSON.parse(JSON.stringify(degrees)),
    courses: clonedCourses,
    rooms: JSON.parse(JSON.stringify(rooms)),
    professors: JSON.parse(JSON.stringify(professors)),
    subjects: clonedSubjects,
    sessions: clonedSessions,
  };
}
