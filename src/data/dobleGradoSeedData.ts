import {
  CourseGroup,
  DayId,
  ScheduledSession,
  SemesterId,
  SessionKind,
  Subject,
  SubjectColorKey,
} from '../types/schedule';

const MORNING_SLOTS = ['8-10', '10-12', '12-14'];
const AFTERNOON_SLOTS = ['15-17', '17-19', '19-21'];
const DAYS_LJ: DayId[] = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES'];
const DAYS_LX: DayId[] = ['LUNES', 'MARTES', 'MIERCOLES'];
const DAYS_LV: DayId[] = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'];

export const dobleGradoCourses: CourseGroup[] = [
  // ============== PRIMERO ==============
  {
    id: 'course-dg-1g1',
    degreeId: 'deg-doble',
    yearNumber: 1,
    groupCode: 'G1',
    label: 'PRIMERO: GRUPO 1 (1ºA + 1ºC)',
    fullTitle: '1º DOBLE GRADO · GRUPO 1 (1ºC + 1ºA)',
    subtitle: '1ºC EDUCACIÓN PRIMARIA (AULA 1.1) · 1ºA EDUCACIÓN INFANTIL (AULA A21)',
    enrolledStudents: 25,
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-11',
        headerRoomLabel:
          '1ºC EDUCACIÓN PRIMARIA: AULA 1.1 (Edificio FCEDU) · 1ºA EDUCACIÓN INFANTIL: AULA A21 (Aulario del Obelisco)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-11',
        headerRoomLabel:
          '1ºC EDUCACIÓN PRIMARIA: AULA 1.1 (Edificio FCEDU) · 1ºA EDUCACIÓN INFANTIL: AULA A21 (Aulario del Obelisco)',
        footnote:
          'Los desdobles comienzan el 8 de marzo y finalizan el 21 de mayo. En el periodo que no hay desdobles la asignatura se impartirá los lunes de 8 a 10 y los miércoles de 12 a 14.',
      },
    },
  },
  {
    id: 'course-dg-1g2',
    degreeId: 'deg-doble',
    yearNumber: 1,
    groupCode: 'G2',
    label: 'PRIMERO: GRUPO 2 (1ºB + 1ºF)',
    fullTitle: '1º DOBLE GRADO · GRUPO 2 (1ºF + 1ºB)',
    subtitle: '1ºF EDUCACIÓN PRIMARIA (AULA 2.5) · 1ºB EDUCACIÓN INFANTIL (AULA A21)',
    enrolledStudents: 25,
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-25',
        headerRoomLabel:
          '1ºF EDUCACIÓN PRIMARIA: AULA 2.5 (Edificio FCEDU) · 1ºB EDUCACIÓN INFANTIL: AULA A21 (Aulario del Obelisco)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-25',
        headerRoomLabel:
          '1ºB EDUCACIÓN INFANTIL: AULA A21 (Aulario del Obelisco) · 1ºF EDUCACIÓN PRIMARIA: AULA 2.5 (Edificio FCEDU)',
        footnote:
          'Los desdobles comienzan el 8 de marzo y finalizan el 21 de mayo. En el periodo que no hay desdobles la asignatura se impartirá los martes de 17 a 19 y los jueves de 15 a 17.',
      },
    },
  },

  // ============== SEGUNDO ==============
  {
    id: 'course-dg-2g1',
    degreeId: 'deg-doble',
    yearNumber: 2,
    groupCode: 'G1',
    label: 'SEGUNDO: GRUPO 1 (2ºC + 2ºB)',
    fullTitle: '2º DOBLE GRADO · GRUPO 1 (2ºC + 2ºB)',
    subtitle: '2ºC EDUCACIÓN PRIMARIA (AULA 3.1) · 2ºB EDUCACIÓN INFANTIL (AULA A27)',
    enrolledStudents: 25,
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: ['8-10', '10-12', '12-14', '15-17', '17-19'],
        defaultRoomId: 'room-31',
        headerRoomLabel: '2ºC PRIMARIA: AULA 3.1 (FCEDU) · 2ºB INFANTIL: AULA A27 (Obelisco)',
        weekPeriods: [
          {
            id: 'dg-2g1-s1-pri',
            title: 'GRUPO 1: 2ºC EDUCACIÓN PRIMARIA',
            roomLabel: 'AULA 3.1 (Edificio FCEDU)',
            weeksLabel: 'SEMANA 1-10',
            weeksSubLabel: '(del 9 de septiembre al 14 de noviembre)',
            startWeek: 1,
            endWeek: 10,
            days: DAYS_LJ,
            slotIds: MORNING_SLOTS,
          },
          {
            id: 'dg-2g1-s1-inf-16',
            title: 'GRUPO 1: 2ºB EDUCACIÓN INFANTIL',
            roomLabel: 'AULA A27 (Aulario del Obelisco)',
            weeksLabel: 'SEMANA 1-6',
            weeksSubLabel: '(del 9 de septiembre al 17 de octubre)',
            startWeek: 1,
            endWeek: 6,
            days: DAYS_LJ,
            slotIds: ['15-17', '17-19'],
          },
          {
            id: 'dg-2g1-s1-inf-710',
            title: 'GRUPO 1: 2ºB EDUCACIÓN INFANTIL',
            roomLabel: 'AULA A27 (Aulario del Obelisco)',
            weeksLabel: 'SEMANA 7-10',
            weeksSubLabel: '(del 20 de octubre al 14 de noviembre)',
            startWeek: 7,
            endWeek: 10,
            days: DAYS_LX,
            slotIds: ['15-17', '17-19'],
          },
        ],
        postTableNote: 'Semana 11-15: Prácticum I (del 17 de noviembre al 19 de diciembre)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: ['8-10', '10-12', '12-14', '15-17', '17-19', '19-21'],
        defaultRoomId: 'room-31',
        headerRoomLabel: '2ºC PRIMARIA: AULA 3.1 (FCEDU) · 2ºB INFANTIL: AULA A27 (Obelisco)',
        weekPeriods: [
          {
            id: 'dg-2g1-s2-pri',
            title: 'GRUPO 1: 2ºC EDUCACIÓN PRIMARIA',
            roomLabel: 'AULA 3.1 (Edificio FCEDU)',
            weeksLabel: 'SEMANA 1-15',
            startWeek: 1,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: MORNING_SLOTS,
            footnote:
              'Los desdobles de EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA comienzan la semana 29 de marzo y finalizan el 21 de mayo. Antes y después del período de desdobles el horario se impartirá los martes y jueves de 12-14.',
          },
          {
            id: 'dg-2g1-s2-inf',
            title: 'GRUPO 1: 2ºB EDUCACIÓN INFANTIL',
            roomLabel: 'AULA A27 (Aulario del Obelisco)',
            weeksLabel: 'SEMANA 1-15',
            startWeek: 1,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: AFTERNOON_SLOTS,
            footnote:
              'Los desdobles de la asignatura EDUCACIÓN PARA LA SALUD Y LA ALIMENTACIÓN Y SU DIDÁCTICA se realizarán desde el 29 de marzo hasta el 2 de abril. Antes y después de los desdobles la asignatura se imparte los lunes de 17-19 y los jueves de 15-17.',
          },
        ],
      },
    },
  },
  {
    id: 'course-dg-2g2',
    degreeId: 'deg-doble',
    yearNumber: 2,
    groupCode: 'G2',
    label: 'SEGUNDO: GRUPO 2 (2ºA + 2ºF)',
    fullTitle: '2º DOBLE GRADO · GRUPO 2 (2ºA + 2ºF)',
    subtitle: '2ºA EDUCACIÓN INFANTIL (AULA A27 / ref. A15) · 2ºF EDUCACIÓN PRIMARIA (AULA 3.1 / 3.2)',
    enrolledStudents: 25,
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: ['10-12', '12-14', '15-17', '17-19'],
        defaultRoomId: 'room-a27',
        headerRoomLabel: '2ºA INFANTIL: AULA A27 (ref. A15) · 2ºF PRIMARIA: AULA 3.1 (FCEDU)',
        weekPeriods: [
          {
            id: 'dg-2g2-s1-inf-16',
            title: 'GRUPO 2: 2ºA EDUCACIÓN INFANTIL',
            roomLabel: 'AULA A27 · ref. PDF A15 (Aulario del Obelisco)',
            weeksLabel: 'SEMANA 1-6',
            weeksSubLabel: '(del 9 de septiembre al 17 de octubre)',
            startWeek: 1,
            endWeek: 6,
            days: DAYS_LJ,
            slotIds: ['10-12', '12-14'],
          },
          {
            id: 'dg-2g2-s1-inf-710',
            title: 'GRUPO 2: 2ºA EDUCACIÓN INFANTIL',
            roomLabel: 'AULA A27 · ref. PDF A15 (Aulario del Obelisco)',
            weeksLabel: 'SEMANA 7-10',
            weeksSubLabel: '(del 20 de octubre al 14 de noviembre)',
            startWeek: 7,
            endWeek: 10,
            days: DAYS_LX,
            slotIds: ['10-12', '12-14'],
          },
          {
            id: 'dg-2g2-s1-pri',
            title: 'GRUPO 2: 2ºF EDUCACIÓN PRIMARIA',
            roomLabel: 'AULA 3.1 (Edificio FCEDU)',
            weeksLabel: 'SEMANA 1-10',
            weeksSubLabel: '(del 9 de septiembre al 14 de noviembre)',
            startWeek: 1,
            endWeek: 10,
            days: DAYS_LJ,
            slotIds: ['15-17', '17-19'],
          },
        ],
        postTableNote: 'Semana 11-15: Prácticum I (del 17 de noviembre al 19 de diciembre)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: ['8-10', '10-12', '12-14', '15-17', '17-19', '19-21'],
        defaultRoomId: 'room-a27',
        headerRoomLabel: '2ºA INFANTIL: AULA A27 (ref. A15) · 2ºF PRIMARIA: AULA 3.2 (FCEDU)',
        weekPeriods: [
          {
            id: 'dg-2g2-s2-inf',
            title: 'GRUPO 2: 2ºA EDUCACIÓN INFANTIL',
            roomLabel: 'AULA A27 · ref. PDF A15 (Aulario del Obelisco)',
            weeksLabel: 'SEMANA 1-15',
            startWeek: 1,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: MORNING_SLOTS,
            footnote:
              'Los desdobles de la asignatura EDUCACIÓN PARA LA SALUD Y LA ALIMENTACIÓN Y SU DIDÁCTICA se realizarán desde el 29 de marzo hasta el 3 de abril.',
          },
          {
            id: 'dg-2g2-s2-pri',
            title: 'GRUPO 2: 2ºF EDUCACIÓN PRIMARIA',
            roomLabel: 'AULA 3.2 (Edificio FCEDU)',
            weeksLabel: 'SEMANA 1-15',
            startWeek: 1,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: AFTERNOON_SLOTS,
            footnote:
              'Los desdobles de EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA comienzan la semana 29 de marzo y finalizan el 21 de mayo. Antes y después del período de desdobles el horario se impartirá los lunes y miércoles de 15 a 17.',
          },
        ],
      },
    },
  },

  // ============== TERCERO ==============
  {
    id: 'course-dg-3ing',
    degreeId: 'deg-doble',
    yearNumber: 3,
    groupCode: 'ING',
    label: 'TERCERO: MENCIÓN SEGUNDA LENGUA INGLESA (2ºA+3ºA+3ºE+3ºF)',
    fullTitle: '3º DOBLE GRADO · MENCIÓN SEGUNDA LENGUA INGLESA',
    subtitle: '2ºA (A27) · 3ºA (A25) · 3ºE (A12 / 2.2) · 3ºF (1.1)',
    enrolledStudents: 20,
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LV,
        slotIds: ['8-10', '10-12', '12-14', '15-17'],
        defaultRoomId: 'room-a25',
        headerRoomLabel:
          '2ºA (A27), 3ºA (A25), 3ºE (A12), 3ºF (1.1) · Mención Inglés: AULA A22 y taller de inglés',
        weekPeriods: [
          {
            id: 'dg-3ing-s1-m',
            title: '2ºA (AULA A27), 3ºA (AULA A25), 3ºE (AULA A12)',
            roomLabel: 'Asignaturas mención SEGUNDA LENGUA INGLESA: aula A22 y aula taller de inglés',
            weeksLabel: 'SEMANA 1-15',
            weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
            startWeek: 1,
            endWeek: 15,
            days: DAYS_LV,
            slotIds: MORNING_SLOTS,
            footnote:
              'TIC APLICADAS A LA EDUCACIÓN INFANTIL finaliza el 13 de noviembre. FONÉTICA INGLESA e INTRODUCCIÓN AL CURRÍCULO DE LENGUA EXTRANJERA (INGLÉS) finalizan el 29 de octubre.',
          },
          {
            id: 'dg-3ing-s1-t',
            title: '3ºF (AULA 1.1, edificio FCEDU)',
            roomLabel: 'AULA 1.1 (Edificio FCEDU)',
            weeksLabel: 'SEMANA 1-15',
            weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
            startWeek: 1,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: ['15-17'],
            footnote:
              '*El DESDOBLE de ENSEÑANZA Y APRENDIZAJE CIENCIAS SOCIALES I (GEOGRAFÍA) comienza el 21 de septiembre y finaliza el 27 de noviembre. Antes y después se imparte en gran grupo los lunes y jueves de 15 a 17.',
          },
        ],
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: ['10-12', '12-14', '15-17'],
        defaultRoomId: 'room-22',
        headerNote: 'Semana 1-7: Prácticum II (Del 1 de febrero al 19 de marzo)',
        headerRoomLabel: '3ºE: AULA 2.2 (Edificio FCEDU) + Optativas Primaria e Infantil',
        weekPeriods: [
          {
            id: 'dg-3ing-s2-main',
            title: 'MENCIÓN SEGUNDA LENGUA INGLESA · 3ºE',
            roomLabel: 'AULA 2.2 (Edificio FCEDU)',
            weeksLabel: 'SEMANA 8-15',
            weeksSubLabel: '(Del 29 de marzo al 21 de mayo)',
            startWeek: 8,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: ['10-12'],
            footnote:
              '*El DESDOBLE de DIDÁCTICA DE LAS CIENCIAS DE LA NATURALEZA Y DE LA EDUCACIÓN PARA LA SALUD se imparte del 5 al 23 de abril. Antes y después en gran grupo de lunes a jueves.',
          },
          {
            id: 'dg-3ing-s2-opt-pri',
            title: 'ASIGNATURAS OPTATIVAS EDUCACIÓN PRIMARIA',
            roomLabel: 'Aulas 2.2, 2.1 y Aula taller de Educación Física',
            weeksLabel: 'SEMANA 8-15',
            weeksSubLabel: '(Del 29 de marzo al 21 de mayo)',
            startWeek: 8,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: ['12-14'],
          },
          {
            id: 'dg-3ing-s2-opt-inf-m',
            title: 'ASIGNATURAS OPTATIVAS EDUCACIÓN INFANTIL (MAÑANA)',
            roomLabel: 'Aulas A26 y A25',
            weeksLabel: 'SEMANA 8-15',
            weeksSubLabel: '(Del 29 de marzo al 21 de mayo)',
            startWeek: 8,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: ['12-14'],
          },
          {
            id: 'dg-3ing-s2-opt-inf-t',
            title: 'ASIGNATURAS OPTATIVAS EDUCACIÓN INFANTIL (TARDE)',
            roomLabel: 'Aula de informática y Aula A25',
            weeksLabel: 'SEMANA 8-15',
            weeksSubLabel: '(Del 29 de marzo al 21 de mayo)',
            startWeek: 8,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: ['15-17'],
          },
        ],
      },
    },
  },
  {
    id: 'course-dg-3inc',
    degreeId: 'deg-doble',
    yearNumber: 3,
    groupCode: 'INC',
    label: 'TERCERO: MENCIÓN EDUCACIÓN INCLUSIVA (2ºB+3ºB+3ºE+3ºF)',
    fullTitle: '3º DOBLE GRADO · MENCIÓN EDUCACIÓN INCLUSIVA',
    subtitle: '2ºB (A27) · 3ºB (A25) · 3ºE (A12) · 3ºF (1.1)',
    enrolledStudents: 20,
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: ['12-14', '15-17', '17-19', '19-21'],
        defaultRoomId: 'room-a25',
        headerRoomLabel:
          '3ºE (A12), 2ºB (A27), 3ºB (A25), 3ºF (1.1) · Mención Inclusiva: aulas A25 y A14',
        weekPeriods: [
          {
            id: 'dg-3inc-s1-m',
            title: '3ºE (AULA A12)',
            roomLabel: 'AULA A12 (Aulario del Obelisco)',
            weeksLabel: 'SEMANA 1-15',
            weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
            startWeek: 1,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: ['12-14'],
            footnote:
              '*El DESDOBLE de ENSEÑANZA Y APRENDIZAJE CIENCIAS SOCIALES I (GEOGRAFÍA) comienza el 21 de septiembre y finaliza el 27 de noviembre. Antes y después se imparte en gran grupo los lunes y miércoles de 12 a 14.',
          },
          {
            id: 'dg-3inc-s1-t',
            title: '2ºB (AULA A27), 3ºB (AULA A25), 3ºF (AULA 1.1, edificio FCEDU)',
            roomLabel: 'Asignaturas mención EDUCACIÓN INCLUSIVA: aula A25 y A14',
            weeksLabel: 'SEMANA 1-15',
            weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
            startWeek: 1,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: AFTERNOON_SLOTS,
          },
        ],
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: ['12-14', '15-17', '17-19'],
        defaultRoomId: 'room-11',
        headerNote: 'Semana 1-7: Prácticum II (Del 1 de febrero al 19 de marzo)',
        headerRoomLabel: '3ºF: AULA 1.1 (Edificio FCEDU) + Optativas Primaria e Infantil',
        weekPeriods: [
          {
            id: 'dg-3inc-s2-main',
            title: 'MENCIÓN EDUCACIÓN INCLUSIVA · 3ºF',
            roomLabel: 'AULA 1.1 (Edificio FCEDU)',
            weeksLabel: 'SEMANA 8-15',
            weeksSubLabel: '(Del 29 de marzo al 21 de mayo)',
            startWeek: 8,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: ['17-19'],
            footnote:
              '*El DESDOBLE de DIDÁCTICA DE LAS CIENCIAS DE LA NATURALEZA Y DE LA EDUCACIÓN PARA LA SALUD se imparte del 5 al 23 de abril. Antes y después en el mismo horario en GRAN GRUPO.',
          },
          {
            id: 'dg-3inc-s2-opt-pri',
            title: 'ASIGNATURAS OPTATIVAS EDUCACIÓN PRIMARIA',
            roomLabel: 'Aulas 2.2, 2.1 y Aula taller de Educación Física',
            weeksLabel: 'SEMANA 8-15',
            weeksSubLabel: '(Del 29 de marzo al 21 de mayo)',
            startWeek: 8,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: ['12-14'],
            footnote:
              'ACCIONES EDUCATIVAS, TALLER DE HÁBITOS POSTURALES y BIENESTAR DOCENTE finalizan el 18 de mayo. ENTRENAMIENTO EN COMPETENCIAS SOCIALES y EDUCACIÓN FÍSICA ACCESIBLE finalizan el 19 de mayo.',
          },
          {
            id: 'dg-3inc-s2-opt-inf-m',
            title: 'ASIGNATURAS OPTATIVAS EDUCACIÓN INFANTIL (MAÑANA)',
            roomLabel: 'Aulas A26 y A25',
            weeksLabel: 'SEMANA 8-15',
            weeksSubLabel: '(Del 29 de marzo al 21 de mayo)',
            startWeek: 8,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: ['12-14'],
          },
          {
            id: 'dg-3inc-s2-opt-inf-t',
            title: 'ASIGNATURAS OPTATIVAS EDUCACIÓN INFANTIL (TARDE)',
            roomLabel: 'Aula de informática y Aula A25',
            weeksLabel: 'SEMANA 8-15',
            weeksSubLabel: '(Del 29 de marzo al 21 de mayo)',
            startWeek: 8,
            endWeek: 15,
            days: DAYS_LJ,
            slotIds: ['15-17'],
          },
        ],
      },
    },
  },
];

export interface DobleGradoHostHint {
  sessionId: string;
  hostCourseId: string;
  subjectKeyword: string;
  fallbackRoomId: string;
}

interface RawDgSpec {
  key: string;
  courseId: string;
  semesterId: SemesterId;
  hostCourseId: string;
  subjectKeyword: string;
  name: string;
  color: SubjectColorKey;
  roomType?: 'ordinaria' | 'informatica' | 'taller';
  preferredRoomId?: string;
  desdobladoRoomId?: string;
  isElective?: boolean;
  isMention?: boolean;
  roomNote?: string;
  slots: {
    day: DayId;
    slotId: string;
    kind?: SessionKind;
    roomId?: string;
    periodId?: string;
    hostCourseId?: string;
  }[];
  secondarySlots?: {
    day: DayId;
    slotId: string;
    kind?: SessionKind;
    roomId?: string;
    periodId: string;
    hostCourseId?: string;
  }[];
}

const RAW_DG_SPECS: RawDgSpec[] = [
  // ==================== 1º GRUPO 1 S1 (p. 3: 1ºC + 1ºA) ====================
  {
    key: '1g1-s1-ing', courseId: 'course-dg-1g1', semesterId: 'S1', hostCourseId: 'course-ep-1c',
    subjectKeyword: 'INGLES B1', name: '1ºC COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO I',
    color: 'ice', preferredRoomId: 'room-11',
    slots: [{ day: 'LUNES', slotId: '8-10' }, { day: 'MIERCOLES', slotId: '12-14' }],
  },
  {
    key: '1g1-s1-org', courseId: 'course-dg-1g1', semesterId: 'S1', hostCourseId: 'course-ep-1c',
    subjectKeyword: 'ORGANIZACION DE CENTROS', name: '1ºC ORGANIZACIÓN DE CENTROS EDUCATIVOS',
    color: 'lavender', preferredRoomId: 'room-11',
    slots: [{ day: 'LUNES', slotId: '10-12' }, { day: 'MIERCOLES', slotId: '10-12' }],
  },
  {
    key: '1g1-s1-pdes', courseId: 'course-dg-1g1', semesterId: 'S1', hostCourseId: 'course-ep-1c',
    subjectKeyword: 'PSICOLOGIA DEL DESARROLLO', name: '1ºC PSICOLOGÍA DEL DESARROLLO EN EDAD ESCOLAR',
    color: 'mint', preferredRoomId: 'room-11',
    slots: [{ day: 'LUNES', slotId: '12-14' }, { day: 'MIERCOLES', slotId: '8-10' }],
  },
  {
    key: '1g1-s1-com', courseId: 'course-dg-1g1', semesterId: 'S1', hostCourseId: 'course-ei-1a',
    subjectKeyword: 'LENGUA CASTELLANA', name: '1ºA COMUNICACIÓN ORAL Y ESCRITA EN LENGUA CASTELLANA EN EL DESARROLLO PROFESIONAL',
    color: 'cream', preferredRoomId: 'room-a21', roomNote: '(Aula A21)',
    slots: [{ day: 'MARTES', slotId: '8-10', roomId: 'room-a21' }, { day: 'JUEVES', slotId: '8-10', roomId: 'room-a21' }],
  },
  {
    key: '1g1-s1-pedu', courseId: 'course-dg-1g1', semesterId: 'S1', hostCourseId: 'course-ei-1a',
    subjectKeyword: 'PSICOLOGIA DE LA EDUCACION', name: '1ºA PSICOLOGÍA DE LA EDUCACIÓN',
    color: 'peach', preferredRoomId: 'room-a21', roomNote: '(Aula A21)',
    slots: [{ day: 'MARTES', slotId: '10-12', roomId: 'room-a21' }, { day: 'JUEVES', slotId: '10-12', roomId: 'room-a21' }],
  },

  // ==================== 1º GRUPO 2 S1 (p. 4: 1ºF + 1ºB) ====================
  {
    key: '1g2-s1-pdes', courseId: 'course-dg-1g2', semesterId: 'S1', hostCourseId: 'course-ep-1f',
    subjectKeyword: 'PSICOLOGIA DEL DESARROLLO', name: '1ºF PSICOLOGÍA DEL DESARROLLO EN EDAD ESCOLAR',
    color: 'mint', preferredRoomId: 'room-25',
    slots: [{ day: 'LUNES', slotId: '15-17' }, { day: 'JUEVES', slotId: '15-17' }],
  },
  {
    key: '1g2-s1-org', courseId: 'course-dg-1g2', semesterId: 'S1', hostCourseId: 'course-ep-1f',
    subjectKeyword: 'ORGANIZACION DE CENTROS', name: '1ºF ORGANIZACIÓN DE CENTROS EDUCATIVOS',
    color: 'lavender', preferredRoomId: 'room-25',
    slots: [{ day: 'LUNES', slotId: '17-19' }, { day: 'MIERCOLES', slotId: '17-19' }],
  },
  {
    key: '1g2-s1-ing', courseId: 'course-dg-1g2', semesterId: 'S1', hostCourseId: 'course-ep-1f',
    subjectKeyword: 'INGLES B1', name: '1ºF COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO I',
    color: 'ice', preferredRoomId: 'room-25',
    slots: [{ day: 'LUNES', slotId: '19-21' }, { day: 'MIERCOLES', slotId: '19-21' }],
  },
  {
    key: '1g2-s1-com', courseId: 'course-dg-1g2', semesterId: 'S1', hostCourseId: 'course-ei-1b',
    subjectKeyword: 'LENGUA CASTELLANA', name: '1ºB COMUNICACIÓN ORAL Y ESCRITA EN LENGUA CASTELLANA EN EL DESARROLLO PROFESIONAL',
    color: 'cream', preferredRoomId: 'room-a21', roomNote: '(Aula A21)',
    slots: [{ day: 'MARTES', slotId: '15-17', roomId: 'room-a21' }, { day: 'JUEVES', slotId: '19-21', roomId: 'room-a21' }],
  },
  {
    key: '1g2-s1-pedu', courseId: 'course-dg-1g2', semesterId: 'S1', hostCourseId: 'course-ei-1b',
    subjectKeyword: 'PSICOLOGIA DE LA EDUCACION', name: '1ºB PSICOLOGÍA DE LA EDUCACIÓN',
    color: 'peach', preferredRoomId: 'room-a21', roomNote: '(Aula A21)',
    slots: [{ day: 'MARTES', slotId: '17-19', roomId: 'room-a21' }, { day: 'JUEVES', slotId: '17-19', roomId: 'room-a21' }],
  },

  // ==================== 2º GRUPO 1 S1 (p. 5: 2ºC Primaria + 2ºB Infantil S1-6 y S7-10) ====================
  {
    key: '2g1-s1-ef', courseId: 'course-dg-2g1', semesterId: 'S1', hostCourseId: 'course-ep-2c',
    subjectKeyword: 'EDUCACION FISICA', name: 'EDUCACIÓN FÍSICA',
    color: 'peach', preferredRoomId: 'room-31',
    slots: [
      { day: 'LUNES', slotId: '10-12', periodId: 'dg-2g1-s1-pri' },
      { day: 'MARTES', slotId: '12-14', periodId: 'dg-2g1-s1-pri' },
      { day: 'MIERCOLES', slotId: '12-14', periodId: 'dg-2g1-s1-pri' },
    ],
  },
  {
    key: '2g1-s1-mag', courseId: 'course-dg-2g1', semesterId: 'S1', hostCourseId: 'course-ep-2c',
    subjectKeyword: 'MAGNITUDES', name: 'DIDÁCTICA DE LAS MAGNITUDES Y DE LA GEOMETRÍA',
    color: 'mint', preferredRoomId: 'room-31',
    slots: [
      { day: 'LUNES', slotId: '12-14', periodId: 'dg-2g1-s1-pri' },
      { day: 'MIERCOLES', slotId: '10-12', periodId: 'dg-2g1-s1-pri' },
      { day: 'JUEVES', slotId: '12-14', periodId: 'dg-2g1-s1-pri' },
    ],
  },
  {
    key: '2g1-s1-ate', courseId: 'course-dg-2g1', semesterId: 'S1', hostCourseId: 'course-ei-2b',
    subjectKeyword: 'ATENCION TEMPRANA', name: 'ATENCIÓN TEMPRANA',
    color: 'cream', preferredRoomId: 'room-a27',
    slots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-a27', periodId: 'dg-2g1-s1-inf-16' },
      { day: 'MARTES', slotId: '15-17', roomId: 'room-a27', periodId: 'dg-2g1-s1-inf-16' },
      { day: 'MIERCOLES', slotId: '17-19', roomId: 'room-a27', periodId: 'dg-2g1-s1-inf-16' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-a27', periodId: 'dg-2g1-s1-inf-710' },
      { day: 'MARTES', slotId: '15-17', roomId: 'room-a27', periodId: 'dg-2g1-s1-inf-710' },
      { day: 'MIERCOLES', slotId: '17-19', roomId: 'room-a27', periodId: 'dg-2g1-s1-inf-710' },
    ],
  },
  {
    key: '2g1-s1-psi', courseId: 'course-dg-2g1', semesterId: 'S1', hostCourseId: 'course-ei-2b',
    subjectKeyword: 'PSICOMOTOR', name: 'DESARROLLO PSICOMOTOR',
    color: 'ice', roomType: 'taller', preferredRoomId: 'room-ef', desdobladoRoomId: 'room-gim',
    roomNote: '(Aula taller Ed. Física / Gimnasio)',
    slots: [
      { day: 'LUNES', slotId: '17-19', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'dg-2g1-s1-inf-16' },
      { day: 'MARTES', slotId: '17-19', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'dg-2g1-s1-inf-16' },
      { day: 'MIERCOLES', slotId: '15-17', kind: 'desdoblado', roomId: 'room-gim', periodId: 'dg-2g1-s1-inf-16' },
      { day: 'JUEVES', slotId: '15-17', kind: 'desdoblado', roomId: 'room-gim', periodId: 'dg-2g1-s1-inf-16' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '17-19', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'dg-2g1-s1-inf-710' },
      { day: 'MARTES', slotId: '17-19', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'dg-2g1-s1-inf-710' },
      { day: 'MIERCOLES', slotId: '15-17', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'dg-2g1-s1-inf-710' },
    ],
  },

  // ==================== 2º GRUPO 2 S1 (p. 6: 2ºA Infantil S1-6 y S7-10 + 2ºF Primaria) ====================
  {
    key: '2g2-s1-psi', courseId: 'course-dg-2g2', semesterId: 'S1', hostCourseId: 'course-ei-2a',
    subjectKeyword: 'PSICOMOTOR', name: 'DESARROLLO PSICOMOTOR',
    color: 'ice', roomType: 'taller', preferredRoomId: 'room-ef', desdobladoRoomId: 'room-gim',
    roomNote: '(Aula taller Ed. Física / Gimnasio)',
    slots: [
      { day: 'LUNES', slotId: '10-12', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'dg-2g2-s1-inf-16' },
      { day: 'MARTES', slotId: '10-12', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'dg-2g2-s1-inf-16' },
      { day: 'MIERCOLES', slotId: '12-14', kind: 'desdoblado', roomId: 'room-gim', periodId: 'dg-2g2-s1-inf-16' },
      { day: 'JUEVES', slotId: '12-14', kind: 'desdoblado', roomId: 'room-gim', periodId: 'dg-2g2-s1-inf-16' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '10-12', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'dg-2g2-s1-inf-710' },
      { day: 'MARTES', slotId: '10-12', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'dg-2g2-s1-inf-710' },
      { day: 'MIERCOLES', slotId: '12-14', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'dg-2g2-s1-inf-710' },
    ],
  },
  {
    key: '2g2-s1-ate', courseId: 'course-dg-2g2', semesterId: 'S1', hostCourseId: 'course-ei-2a',
    subjectKeyword: 'ATENCION TEMPRANA', name: 'ATENCIÓN TEMPRANA',
    color: 'cream', preferredRoomId: 'room-a27',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-a27', periodId: 'dg-2g2-s1-inf-16' },
      { day: 'MARTES', slotId: '12-14', roomId: 'room-a27', periodId: 'dg-2g2-s1-inf-16' },
      { day: 'MIERCOLES', slotId: '10-12', roomId: 'room-a27', periodId: 'dg-2g2-s1-inf-16' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-a27', periodId: 'dg-2g2-s1-inf-710' },
      { day: 'MARTES', slotId: '12-14', roomId: 'room-a27', periodId: 'dg-2g2-s1-inf-710' },
      { day: 'MIERCOLES', slotId: '10-12', roomId: 'room-a27', periodId: 'dg-2g2-s1-inf-710' },
    ],
  },
  {
    key: '2g2-s1-ef', courseId: 'course-dg-2g2', semesterId: 'S1', hostCourseId: 'course-ep-2f',
    subjectKeyword: 'EDUCACION FISICA', name: 'EDUCACIÓN FÍSICA',
    color: 'peach', preferredRoomId: 'room-31',
    slots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-31', periodId: 'dg-2g2-s1-pri' },
      { day: 'MARTES', slotId: '15-17', roomId: 'room-31', periodId: 'dg-2g2-s1-pri' },
      { day: 'JUEVES', slotId: '17-19', roomId: 'room-31', periodId: 'dg-2g2-s1-pri' },
    ],
  },
  {
    key: '2g2-s1-mag', courseId: 'course-dg-2g2', semesterId: 'S1', hostCourseId: 'course-ep-2f',
    subjectKeyword: 'MAGNITUDES', name: 'DIDÁCTICA DE LAS MAGNITUDES Y DE LA GEOMETRÍA',
    color: 'mint', preferredRoomId: 'room-31',
    slots: [
      { day: 'LUNES', slotId: '17-19', roomId: 'room-31', periodId: 'dg-2g2-s1-pri' },
      { day: 'MIERCOLES', slotId: '15-17', roomId: 'room-31', periodId: 'dg-2g2-s1-pri' },
      { day: 'JUEVES', slotId: '15-17', roomId: 'room-31', periodId: 'dg-2g2-s1-pri' },
    ],
  },

  // ==================== 3º MENCIÓN SEGUNDA LENGUA INGLESA S1 (p. 7) ====================
  {
    key: '3ing-s1-tic', courseId: 'course-dg-3ing', semesterId: 'S1', hostCourseId: 'course-ei-2a',
    subjectKeyword: 'TIC APLICADAS', name: '2ºA TIC APLICADAS A LA EDUCACIÓN INFANTIL',
    color: 'mint', preferredRoomId: 'room-a27',
    slots: [
      { day: 'LUNES', slotId: '8-10', roomId: 'room-a27', periodId: 'dg-3ing-s1-m' },
      { day: 'MARTES', slotId: '8-10', roomId: 'room-a27', periodId: 'dg-3ing-s1-m' },
      { day: 'MIERCOLES', slotId: '8-10', roomId: 'room-a27', periodId: 'dg-3ing-s1-m' },
    ],
  },
  {
    key: '3ing-s1-hab', courseId: 'course-dg-3ing', semesterId: 'S1', hostCourseId: 'course-ei-3a',
    subjectKeyword: 'HABILIDADES DOCENTES', name: '3ºA HABILIDADES DOCENTES Y DESARROLLO PROFESIONAL',
    color: 'peach', preferredRoomId: 'room-a25',
    slots: [
      { day: 'LUNES', slotId: '10-12', roomId: 'room-a25', periodId: 'dg-3ing-s1-m' },
      { day: 'MIERCOLES', slotId: '10-12', roomId: 'room-a25', periodId: 'dg-3ing-s1-m' },
    ],
  },
  {
    key: '3ing-s1-dif', courseId: 'course-dg-3ing', semesterId: 'S1', hostCourseId: 'course-ei-3a',
    subjectKeyword: 'DIFICULTADES DEL LENGUAJE', name: '3ºA INTERVENCIÓN EDUCATIVA EN LAS DIFICULTADES DEL LENGUAJE',
    color: 'pearl', preferredRoomId: 'room-a25',
    slots: [
      { day: 'MARTES', slotId: '10-12', roomId: 'room-a25', periodId: 'dg-3ing-s1-m' },
      { day: 'JUEVES', slotId: '10-12', roomId: 'room-a25', periodId: 'dg-3ing-s1-m' },
    ],
  },
  {
    key: '3ing-s1-lec', courseId: 'course-dg-3ing', semesterId: 'S1', hostCourseId: 'course-ei-3a',
    subjectKeyword: 'LECTOESCRITURA', name: '3ºA DIDÁCTICA DE LA LECTOESCRITURA Y DE LA LITERATURA',
    color: 'ice', preferredRoomId: 'room-a25',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-a25', periodId: 'dg-3ing-s1-m' },
      { day: 'MARTES', slotId: '12-14', roomId: 'room-a25', periodId: 'dg-3ing-s1-m' },
    ],
  },
  {
    key: '3ing-s1-enf', courseId: 'course-dg-3ing', semesterId: 'S1', hostCourseId: 'course-ei-3a',
    subjectKeyword: 'ENFOQUES EN LA ENSENANZA', name: '3ºA MENCIÓN INFANTIL · ENFOQUES EN LA ENSEÑANZA DEL INGLÉS',
    color: 'amber', isMention: true, roomType: 'taller', preferredRoomId: 'room-ing', roomNote: '(Aula taller de inglés)',
    slots: [{ day: 'MIERCOLES', slotId: '12-14', roomId: 'room-ing', periodId: 'dg-3ing-s1-m' }],
  },
  {
    key: '3ing-s1-cur', courseId: 'course-dg-3ing', semesterId: 'S1', hostCourseId: 'course-ep-3e',
    subjectKeyword: 'CURRICULO DE LENGUA EXTRANJERA', name: '3ºE MENCIÓN PRIMARIA · INTRODUCCIÓN AL CURRÍCULO DE LENGUA EXTRANJERA (INGLÉS)',
    color: 'apricot', isMention: true, preferredRoomId: 'room-a12',
    slots: [
      { day: 'JUEVES', slotId: '8-10', roomId: 'room-a12', periodId: 'dg-3ing-s1-m' },
      { day: 'VIERNES', slotId: '10-12', roomId: 'room-a12', periodId: 'dg-3ing-s1-m' },
    ],
  },
  {
    key: '3ing-s1-fon', courseId: 'course-dg-3ing', semesterId: 'S1', hostCourseId: 'course-ep-3e',
    subjectKeyword: 'FONETICA INGLESA', name: '3ºE MENCIÓN PRIMARIA · FONÉTICA INGLESA PARA UN CONTEXTO EDUCATIVO',
    color: 'cream', isMention: true, preferredRoomId: 'room-a12',
    slots: [
      { day: 'JUEVES', slotId: '12-14', roomId: 'room-a12', periodId: 'dg-3ing-s1-m' },
      { day: 'VIERNES', slotId: '8-10', roomId: 'room-a12', periodId: 'dg-3ing-s1-m' },
    ],
  },
  {
    key: '3ing-s1-geo', courseId: 'course-dg-3ing', semesterId: 'S1', hostCourseId: 'course-ep-3f',
    subjectKeyword: 'CIENCIAS SOCIALES I', name: 'ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES I (GEOGRAFÍA)',
    color: 'ice', preferredRoomId: 'room-11',
    slots: [
      { day: 'LUNES', slotId: '15-17', kind: 'gran_grupo', roomId: 'room-11', periodId: 'dg-3ing-s1-t' },
      { day: 'JUEVES', slotId: '15-17', kind: 'desdoblado', roomId: 'room-11', periodId: 'dg-3ing-s1-t' },
    ],
  },

  // ==================== 3º MENCIÓN EDUCACIÓN INCLUSIVA S1 (p. 8) ====================
  {
    key: '3inc-s1-geo', courseId: 'course-dg-3inc', semesterId: 'S1', hostCourseId: 'course-ep-3e',
    subjectKeyword: 'CIENCIAS SOCIALES I', name: 'ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES I (GEOGRAFÍA)',
    color: 'ice', preferredRoomId: 'room-a12',
    slots: [
      { day: 'LUNES', slotId: '12-14', kind: 'gran_grupo', roomId: 'room-a12', periodId: 'dg-3inc-s1-m' },
      { day: 'MIERCOLES', slotId: '12-14', kind: 'desdoblado', roomId: 'room-a12', periodId: 'dg-3inc-s1-m' },
    ],
  },
  {
    key: '3inc-s1-dif', courseId: 'course-dg-3inc', semesterId: 'S1', hostCourseId: 'course-ei-3b',
    subjectKeyword: 'DIFICULTADES DEL LENGUAJE', name: '3ºB INTERVENCIÓN EDUCATIVA EN LAS DIFICULTADES DEL LENGUAJE',
    color: 'mint', preferredRoomId: 'room-a25',
    slots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-a25', periodId: 'dg-3inc-s1-t' },
      { day: 'JUEVES', slotId: '19-21', roomId: 'room-a25', periodId: 'dg-3inc-s1-t' },
    ],
  },
  {
    key: '3inc-s1-lec', courseId: 'course-dg-3inc', semesterId: 'S1', hostCourseId: 'course-ei-3b',
    subjectKeyword: 'LECTOESCRITURA', name: '3ºB DIDÁCTICA DE LA LECTOESCRITURA Y DE LA LITERATURA',
    color: 'ice', preferredRoomId: 'room-a25',
    slots: [
      { day: 'LUNES', slotId: '17-19', roomId: 'room-a25', periodId: 'dg-3inc-s1-t' },
      { day: 'MIERCOLES', slotId: '15-17', roomId: 'room-a25', periodId: 'dg-3inc-s1-t' },
    ],
  },
  {
    key: '3inc-s1-hab', courseId: 'course-dg-3inc', semesterId: 'S1', hostCourseId: 'course-ei-3b',
    subjectKeyword: 'HABILIDADES DOCENTES', name: '3ºB HABILIDADES DOCENTES Y DESARROLLO PROFESIONAL',
    color: 'apricot', preferredRoomId: 'room-a25',
    slots: [
      { day: 'MIERCOLES', slotId: '17-19', roomId: 'room-a25', periodId: 'dg-3inc-s1-t' },
      { day: 'JUEVES', slotId: '17-19', roomId: 'room-a25', periodId: 'dg-3inc-s1-t' },
    ],
  },
  {
    key: '3inc-s1-dis', courseId: 'course-dg-3inc', semesterId: 'S1', hostCourseId: 'course-ep-3f',
    subjectKeyword: 'DISCAPACIDAD INTELECTUAL', name: '3ºF MENCIÓN PRIMARIA · INTERVENCIÓN EDUCATIVA EN LA DISCAPACIDAD INTELECTUAL',
    color: 'amber', isMention: true, preferredRoomId: 'room-11',
    slots: [{ day: 'MARTES', slotId: '15-17', roomId: 'room-11', periodId: 'dg-3inc-s1-t' }],
  },
  {
    key: '3inc-s1-pra', courseId: 'course-dg-3inc', semesterId: 'S1', hostCourseId: 'course-ei-3b',
    subjectKeyword: 'ESCUELA INCLUSIVA', name: '3ºB MENCIÓN INFANTIL · PRÁCTICAS DE AULA DESDE UNA ESCUELA INCLUSIVA',
    color: 'cream', isMention: true, preferredRoomId: 'room-a25',
    slots: [
      { day: 'MARTES', slotId: '17-19', roomId: 'room-a25', periodId: 'dg-3inc-s1-t' },
      { day: 'JUEVES', slotId: '15-17', roomId: 'room-a25', periodId: 'dg-3inc-s1-t' },
    ],
  },
  {
    key: '3inc-s1-tic', courseId: 'course-dg-3inc', semesterId: 'S1', hostCourseId: 'course-ei-2b',
    subjectKeyword: 'TIC APLICADAS', name: '2ºB TIC APLICADAS A LA EDUCACIÓN INFANTIL',
    color: 'olive', preferredRoomId: 'room-a27',
    slots: [
      { day: 'LUNES', slotId: '19-21', roomId: 'room-a27', periodId: 'dg-3inc-s1-t' },
      { day: 'MARTES', slotId: '19-21', roomId: 'room-a27', periodId: 'dg-3inc-s1-t' },
      { day: 'MIERCOLES', slotId: '19-21', roomId: 'room-a27', periodId: 'dg-3inc-s1-t' },
    ],
  },

  // ==================== 1º GRUPO 1 S2 (p. 9: 1ºC + 1ºA) ====================
  {
    key: '1g1-s2-pro', courseId: 'course-dg-1g1', semesterId: 'S2', hostCourseId: 'course-ep-1c',
    subjectKeyword: 'PROCESOS EDUCATIVOS', name: 'PROCESOS EDUCATIVOS E INNOVACIÓN',
    color: 'ice', preferredRoomId: 'room-11',
    slots: [
      { day: 'LUNES', slotId: '8-10', kind: 'gran_grupo' },
      { day: 'MIERCOLES', slotId: '8-10', kind: 'desdoblado' },
    ],
  },
  {
    key: '1g1-s2-len', courseId: 'course-dg-1g1', semesterId: 'S2', hostCourseId: 'course-ep-1c',
    subjectKeyword: 'LENGUA ORAL', name: 'DIDÁCTICA DE LA LENGUA ORAL',
    color: 'peach', preferredRoomId: 'room-11',
    slots: [{ day: 'MARTES', slotId: '8-10' }, { day: 'JUEVES', slotId: '10-12' }],
  },
  {
    key: '1g1-s2-soc', courseId: 'course-dg-1g1', semesterId: 'S2', hostCourseId: 'course-ep-1c',
    subjectKeyword: 'SOCIOLOGIA', name: 'SOCIOLOGÍA DE LA EDUCACIÓN',
    color: 'lavender', preferredRoomId: 'room-11',
    slots: [{ day: 'MARTES', slotId: '10-12' }, { day: 'JUEVES', slotId: '8-10' }],
  },
  {
    key: '1g1-s2-num', courseId: 'course-dg-1g1', semesterId: 'S2', hostCourseId: 'course-ep-1c',
    subjectKeyword: 'NUMERACION', name: 'DIDÁCTICA DE LA NUMERACIÓN',
    color: 'cream', roomType: 'taller', preferredRoomId: 'room-mat', roomNote: '(aula taller matemáticas)',
    slots: [
      { day: 'LUNES', slotId: '10-12', roomId: 'room-mat' },
      { day: 'MIERCOLES', slotId: '10-12', roomId: 'room-mat' },
    ],
  },
  {
    key: '1g1-s2-teo', courseId: 'course-dg-1g1', semesterId: 'S2', hostCourseId: 'course-ep-1c',
    subjectKeyword: 'TEORIA EDUCATIVA', name: 'TEORÍA EDUCATIVA Y ESCUELA Y FAMILIA',
    color: 'mint', preferredRoomId: 'room-11',
    slots: [{ day: 'LUNES', slotId: '12-14' }, { day: 'MIERCOLES', slotId: '12-14' }],
  },
  {
    key: '1g1-s2-obs', courseId: 'course-dg-1g1', semesterId: 'S2', hostCourseId: 'course-ei-1a',
    subjectKeyword: 'OBSERVACION SISTEMATICA', name: '1ºA OBSERVACIÓN SISTEMÁTICA Y ANÁLISIS DE CONTEXTO',
    color: 'amber', preferredRoomId: 'room-a21', roomNote: '(Aula A21)',
    slots: [
      { day: 'MARTES', slotId: '12-14', roomId: 'room-a21' },
      { day: 'JUEVES', slotId: '12-14', roomId: 'room-a21' },
    ],
  },

  // ==================== 1º GRUPO 2 S2 (p. 10: 1ºF + 1ºB) ====================
  {
    key: '1g2-s2-teo', courseId: 'course-dg-1g2', semesterId: 'S2', hostCourseId: 'course-ep-1f',
    subjectKeyword: 'TEORIA EDUCATIVA', name: 'TEORÍA EDUCATIVA Y ESCUELA Y FAMILIA',
    color: 'mint', preferredRoomId: 'room-25',
    slots: [{ day: 'LUNES', slotId: '15-17' }, { day: 'MIERCOLES', slotId: '19-21' }],
  },
  {
    key: '1g2-s2-len', courseId: 'course-dg-1g2', semesterId: 'S2', hostCourseId: 'course-ep-1f',
    subjectKeyword: 'LENGUA ORAL', name: 'DIDÁCTICA DE LA LENGUA ORAL',
    color: 'peach', preferredRoomId: 'room-25',
    slots: [{ day: 'MARTES', slotId: '15-17' }, { day: 'JUEVES', slotId: '17-19' }],
  },
  {
    key: '1g2-s2-num', courseId: 'course-dg-1g2', semesterId: 'S2', hostCourseId: 'course-ep-1f',
    subjectKeyword: 'NUMERACION', name: 'DIDÁCTICA DE LA NUMERACIÓN',
    color: 'cream', roomType: 'taller', preferredRoomId: 'room-mat', roomNote: '(aula taller matemáticas)',
    slots: [
      { day: 'LUNES', slotId: '17-19', roomId: 'room-mat' },
      { day: 'MIERCOLES', slotId: '15-17', roomId: 'room-mat' },
    ],
  },
  {
    key: '1g2-s2-pro', courseId: 'course-dg-1g2', semesterId: 'S2', hostCourseId: 'course-ep-1f',
    subjectKeyword: 'PROCESOS EDUCATIVOS', name: 'PROCESOS EDUCATIVOS E INNOVACIÓN',
    color: 'ice', preferredRoomId: 'room-25',
    slots: [
      { day: 'MARTES', slotId: '17-19', kind: 'gran_grupo' },
      { day: 'JUEVES', slotId: '15-17', kind: 'desdoblado' },
    ],
  },
  {
    key: '1g2-s2-soc', courseId: 'course-dg-1g2', semesterId: 'S2', hostCourseId: 'course-ep-1f',
    subjectKeyword: 'SOCIOLOGIA', name: 'SOCIOLOGÍA DE LA EDUCACIÓN',
    color: 'lavender', preferredRoomId: 'room-25',
    slots: [{ day: 'LUNES', slotId: '19-21' }, { day: 'MIERCOLES', slotId: '17-19' }],
  },
  {
    key: '1g2-s2-obs', courseId: 'course-dg-1g2', semesterId: 'S2', hostCourseId: 'course-ei-1b',
    subjectKeyword: 'OBSERVACION SISTEMATICA', name: '1ºB OBSERVACIÓN SISTEMÁTICA Y ANÁLISIS DE CONTEXTO',
    color: 'amber', preferredRoomId: 'room-a21', roomNote: '(Aula A21)',
    slots: [
      { day: 'MARTES', slotId: '19-21', roomId: 'room-a21' },
      { day: 'JUEVES', slotId: '19-21', roomId: 'room-a21' },
    ],
  },

  // ==================== 2º GRUPO 1 S2 (p. 11: 2ºC Primaria + 2ºB Infantil) ====================
  {
    key: '2g1-s2-pla', courseId: 'course-dg-2g1', semesterId: 'S2', hostCourseId: 'course-ep-2c',
    subjectKeyword: 'EXPRESION PLASTICA', name: 'EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA',
    color: 'peach', preferredRoomId: 'room-31', desdobladoRoomId: 'room-pla',
    slots: [
      { day: 'MARTES', slotId: '12-14', kind: 'gran_grupo', roomId: 'room-31', periodId: 'dg-2g1-s2-pri' },
      { day: 'JUEVES', slotId: '8-10', kind: 'desdoblado', roomId: 'room-pla', periodId: 'dg-2g1-s2-pri' },
      { day: 'JUEVES', slotId: '12-14', kind: 'desdoblado', roomId: 'room-pla', periodId: 'dg-2g1-s2-pri' },
    ],
  },
  {
    key: '2g1-s2-dif', courseId: 'course-dg-2g1', semesterId: 'S2', hostCourseId: 'course-ep-2c',
    subjectKeyword: 'DIFICULTADES', name: 'DIFICULTADES EN EL PROCESO DE APRENDIZAJE',
    color: 'lavender', preferredRoomId: 'room-31',
    slots: [
      { day: 'MARTES', slotId: '10-12', periodId: 'dg-2g1-s2-pri' },
      { day: 'JUEVES', slotId: '10-12', periodId: 'dg-2g1-s2-pri' },
    ],
  },
  {
    key: '2g1-s2-met', courseId: 'course-dg-2g1', semesterId: 'S2', hostCourseId: 'course-ep-2c',
    subjectKeyword: 'METODOLOGIA', name: 'INTRODUCCIÓN A LA METODOLOGÍA DE LA INVESTIGACIÓN',
    color: 'mint', preferredRoomId: 'room-31',
    slots: [
      { day: 'LUNES', slotId: '12-14', periodId: 'dg-2g1-s2-pri' },
      { day: 'MIERCOLES', slotId: '12-14', periodId: 'dg-2g1-s2-pri' },
    ],
  },
  {
    key: '2g1-s2-sec', courseId: 'course-dg-2g1', semesterId: 'S2', hostCourseId: 'course-ei-2b',
    subjectKeyword: 'SECUENCIAS', name: 'SECUENCIAS DE APRENDIZAJE EN LA EDUCACIÓN INFANTIL',
    color: 'apricot', preferredRoomId: 'room-a27',
    slots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-a27', periodId: 'dg-2g1-s2-inf' },
      { day: 'MIERCOLES', slotId: '15-17', roomId: 'room-a27', periodId: 'dg-2g1-s2-inf' },
    ],
  },
  {
    key: '2g1-s2-sal', courseId: 'course-dg-2g1', semesterId: 'S2', hostCourseId: 'course-ei-2b',
    subjectKeyword: 'SALUD Y LA ALIMENTACION', name: 'EDUCACIÓN PARA LA SALUD Y LA ALIMENTACIÓN Y SU DIDÁCTICA',
    color: 'cream', preferredRoomId: 'room-a27',
    slots: [
      { day: 'MARTES', slotId: '15-17', kind: 'gran_grupo', roomId: 'room-a27', periodId: 'dg-2g1-s2-inf' },
      { day: 'JUEVES', slotId: '15-17', kind: 'desdoblado', roomId: 'room-a27', periodId: 'dg-2g1-s2-inf' },
      { day: 'JUEVES', slotId: '19-21', kind: 'desdoblado', roomId: 'room-a27', periodId: 'dg-2g1-s2-inf' },
    ],
  },
  {
    key: '2g1-s2-ing', courseId: 'course-dg-2g1', semesterId: 'S2', hostCourseId: 'course-ei-2b',
    subjectKeyword: 'INGLES B1', name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO II',
    color: 'ice', preferredRoomId: 'room-a27',
    slots: [
      { day: 'LUNES', slotId: '17-19', roomId: 'room-a27', periodId: 'dg-2g1-s2-inf' },
      { day: 'MIERCOLES', slotId: '17-19', roomId: 'room-a27', periodId: 'dg-2g1-s2-inf' },
    ],
  },

  // ==================== 2º GRUPO 2 S2 (p. 12: 2ºA Infantil + 2ºF Primaria) ====================
  {
    key: '2g2-s2-sal', courseId: 'course-dg-2g2', semesterId: 'S2', hostCourseId: 'course-ei-2a',
    subjectKeyword: 'SALUD Y LA ALIMENTACION', name: 'EDUCACIÓN PARA LA SALUD Y LA ALIMENTACIÓN Y SU DIDÁCTICA',
    color: 'cream', preferredRoomId: 'room-a27',
    slots: [
      { day: 'LUNES', slotId: '10-12', kind: 'gran_grupo', roomId: 'room-a27', periodId: 'dg-2g2-s2-inf' },
      { day: 'MIERCOLES', slotId: '10-12', kind: 'desdoblado', roomId: 'room-a27', periodId: 'dg-2g2-s2-inf' },
      { day: 'JUEVES', slotId: '12-14', kind: 'desdoblado', roomId: 'room-a27', periodId: 'dg-2g2-s2-inf' },
    ],
  },
  {
    key: '2g2-s2-ing', courseId: 'course-dg-2g2', semesterId: 'S2', hostCourseId: 'course-ei-2a',
    subjectKeyword: 'INGLES B1', name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO II',
    color: 'ice', preferredRoomId: 'room-a27',
    slots: [
      { day: 'MARTES', slotId: '12-14', roomId: 'room-a27', periodId: 'dg-2g2-s2-inf' },
      { day: 'JUEVES', slotId: '10-12', roomId: 'room-a27', periodId: 'dg-2g2-s2-inf' },
    ],
  },
  {
    key: '2g2-s2-sec', courseId: 'course-dg-2g2', semesterId: 'S2', hostCourseId: 'course-ei-2a',
    subjectKeyword: 'SECUENCIAS', name: 'SECUENCIAS DE APRENDIZAJE EN LA EDUCACIÓN INFANTIL',
    color: 'apricot', preferredRoomId: 'room-a27',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-a27', periodId: 'dg-2g2-s2-inf' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-a27', periodId: 'dg-2g2-s2-inf' },
    ],
  },
  {
    key: '2g2-s2-pla', courseId: 'course-dg-2g2', semesterId: 'S2', hostCourseId: 'course-ep-2f',
    subjectKeyword: 'EXPRESION PLASTICA', name: 'EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA',
    color: 'peach', preferredRoomId: 'room-32', desdobladoRoomId: 'room-pla',
    slots: [
      { day: 'LUNES', slotId: '15-17', kind: 'gran_grupo', roomId: 'room-32', periodId: 'dg-2g2-s2-pri' },
      { day: 'MARTES', slotId: '19-21', kind: 'desdoblado', roomId: 'room-pla', periodId: 'dg-2g2-s2-pri' },
      { day: 'MIERCOLES', slotId: '15-17', kind: 'desdoblado', roomId: 'room-pla', periodId: 'dg-2g2-s2-pri' },
    ],
  },
  {
    key: '2g2-s2-met', courseId: 'course-dg-2g2', semesterId: 'S2', hostCourseId: 'course-ep-2f',
    subjectKeyword: 'METODOLOGIA', name: 'INTRODUCCIÓN A LA METODOLOGÍA DE LA INVESTIGACIÓN',
    color: 'mint', preferredRoomId: 'room-32',
    slots: [
      { day: 'MARTES', slotId: '15-17', roomId: 'room-32', periodId: 'dg-2g2-s2-pri' },
      { day: 'JUEVES', slotId: '15-17', roomId: 'room-32', periodId: 'dg-2g2-s2-pri' },
    ],
  },
  {
    key: '2g2-s2-dif', courseId: 'course-dg-2g2', semesterId: 'S2', hostCourseId: 'course-ep-2f',
    subjectKeyword: 'DIFICULTADES', name: 'DIFICULTADES EN EL PROCESO DE APRENDIZAJE',
    color: 'lavender', preferredRoomId: 'room-32',
    slots: [
      { day: 'LUNES', slotId: '17-19', roomId: 'room-32', periodId: 'dg-2g2-s2-pri' },
      { day: 'JUEVES', slotId: '17-19', roomId: 'room-32', periodId: 'dg-2g2-s2-pri' },
    ],
  },

  // ==================== 3º MENCIÓN SEGUNDA LENGUA INGLESA S2 (p. 13) ====================
  {
    key: '3ing-s2-nat', courseId: 'course-dg-3ing', semesterId: 'S2', hostCourseId: 'course-ep-3e',
    subjectKeyword: 'CIENCIAS DE LA NATURALEZA', name: 'DIDÁCTICA DE LAS CIENCIAS DE LA NATURALEZA Y DE LA EDUCACIÓN PARA LA SALUD',
    color: 'sage', preferredRoomId: 'room-22',
    slots: [
      { day: 'LUNES', slotId: '10-12', kind: 'gran_grupo', roomId: 'room-22', periodId: 'dg-3ing-s2-main' },
      { day: 'MARTES', slotId: '10-12', kind: 'gran_grupo', roomId: 'room-22', periodId: 'dg-3ing-s2-main' },
      { day: 'MIERCOLES', slotId: '10-12', kind: 'desdoblado', roomId: 'room-22', periodId: 'dg-3ing-s2-main' },
      { day: 'JUEVES', slotId: '10-12', kind: 'desdoblado', roomId: 'room-22', periodId: 'dg-3ing-s2-main' },
    ],
  },
  // Optativas Primaria (3ing S2)
  {
    key: '3ing-s2-op-acc', courseId: 'course-dg-3ing', semesterId: 'S2', hostCourseId: 'course-ep-3e',
    subjectKeyword: 'CONTINUIDAD ESCOLAR', name: 'ACCIONES EDUCATIVAS PARA LA CONTINUIDAD ESCOLAR',
    color: 'pearl', isElective: true, preferredRoomId: 'room-22', roomNote: '(Aula 2.2)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-22', periodId: 'dg-3ing-s2-opt-pri' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-22', periodId: 'dg-3ing-s2-opt-pri' },
    ],
  },
  {
    key: '3ing-s2-op-hab', courseId: 'course-dg-3ing', semesterId: 'S2', hostCourseId: 'course-ep-3e',
    subjectKeyword: 'HABITOS POSTURALES', name: 'TALLER DE HÁBITOS POSTURALES SALUDABLES',
    color: 'pearl', isElective: true, roomType: 'taller', preferredRoomId: 'room-ef', roomNote: '(Aula taller de Educación Física)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-ef', periodId: 'dg-3ing-s2-opt-pri' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-ef', periodId: 'dg-3ing-s2-opt-pri' },
    ],
  },
  {
    key: '3ing-s2-op-bie', courseId: 'course-dg-3ing', semesterId: 'S2', hostCourseId: 'course-ep-3e',
    subjectKeyword: 'BIENESTAR DOCENTE', name: 'BIENESTAR DOCENTE',
    color: 'pearl', isElective: true, preferredRoomId: 'room-21', roomNote: '(Aula 2.1)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-21', periodId: 'dg-3ing-s2-opt-pri' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-21', periodId: 'dg-3ing-s2-opt-pri' },
    ],
  },
  {
    key: '3ing-s2-op-com', courseId: 'course-dg-3ing', semesterId: 'S2', hostCourseId: 'course-ep-3e',
    subjectKeyword: 'COMPETENCIAS SOCIALES', name: 'ENTRENAMIENTO EN COMPETENCIAS SOCIALES',
    color: 'apricot', isElective: true, preferredRoomId: 'room-22', roomNote: '(Aula 2.2)',
    slots: [
      { day: 'MARTES', slotId: '12-14', roomId: 'room-22', periodId: 'dg-3ing-s2-opt-pri' },
      { day: 'JUEVES', slotId: '12-14', roomId: 'room-22', periodId: 'dg-3ing-s2-opt-pri' },
    ],
  },
  {
    key: '3ing-s2-op-efa', courseId: 'course-dg-3ing', semesterId: 'S2', hostCourseId: 'course-ep-3e',
    subjectKeyword: 'EDUCACION FISICA ACCESIBLE', name: 'EDUCACIÓN FÍSICA ACCESIBLE',
    color: 'peach', isElective: true, roomType: 'taller', preferredRoomId: 'room-ef', roomNote: '(Aula taller de Educación Física)',
    slots: [
      { day: 'MARTES', slotId: '12-14', roomId: 'room-ef', periodId: 'dg-3ing-s2-opt-pri' },
      { day: 'JUEVES', slotId: '12-14', roomId: 'room-ef', periodId: 'dg-3ing-s2-opt-pri' },
    ],
  },
  // Optativas Infantil Mañana y Tarde (3ing S2)
  {
    key: '3ing-s2-oi-nat', courseId: 'course-dg-3ing', semesterId: 'S2', hostCourseId: 'course-ei-3a',
    subjectKeyword: 'ACTIVIDADES MOTRICES', name: 'ACTIVIDADES MOTRICES EN LA NATURALEZA',
    color: 'sage', isElective: true, preferredRoomId: 'room-a26', roomNote: '(Aula A26)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-a26', periodId: 'dg-3ing-s2-opt-inf-m' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-a26', periodId: 'dg-3ing-s2-opt-inf-m' },
    ],
  },
  {
    key: '3ing-s2-oi-psi', courseId: 'course-dg-3ing', semesterId: 'S2', hostCourseId: 'course-ei-3a',
    subjectKeyword: 'PSICOMOTRICIDAD EN EL AULA', name: 'LA PSICOMOTRICIDAD EN EL AULA',
    color: 'mint', isElective: true, preferredRoomId: 'room-a25', roomNote: '(Aula A25)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-a25', periodId: 'dg-3ing-s2-opt-inf-m' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-a25', periodId: 'dg-3ing-s2-opt-inf-m' },
    ],
  },
  {
    key: '3ing-s2-oi-tic', courseId: 'course-dg-3ing', semesterId: 'S2', hostCourseId: 'course-ei-3b',
    subjectKeyword: 'RECURSOS TECNOLOGICOS', name: 'RECURSOS TECNOLÓGICOS EN DIDÁCTICA DE LAS MATEMÁTICAS',
    color: 'amber', isElective: true, roomType: 'informatica', preferredRoomId: 'room-inf1', roomNote: '(Aula de informática)',
    slots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-inf1', periodId: 'dg-3ing-s2-opt-inf-t' },
      { day: 'MIERCOLES', slotId: '15-17', roomId: 'room-inf1', periodId: 'dg-3ing-s2-opt-inf-t' },
    ],
  },
  {
    key: '3ing-s2-oi-can', courseId: 'course-dg-3ing', semesterId: 'S2', hostCourseId: 'course-ei-3b',
    subjectKeyword: 'CANARIAS, SOCIEDAD', name: 'CANARIAS, SOCIEDAD Y CULTURA',
    color: 'cream', isElective: true, preferredRoomId: 'room-a25', roomNote: '(Aula A25)',
    slots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-a25', periodId: 'dg-3ing-s2-opt-inf-t' },
      { day: 'MIERCOLES', slotId: '15-17', roomId: 'room-a25', periodId: 'dg-3ing-s2-opt-inf-t' },
    ],
  },

  // ==================== 3º MENCIÓN EDUCACIÓN INCLUSIVA S2 (p. 14) ====================
  {
    key: '3inc-s2-nat', courseId: 'course-dg-3inc', semesterId: 'S2', hostCourseId: 'course-ep-3f',
    subjectKeyword: 'CIENCIAS DE LA NATURALEZA', name: 'DIDÁCTICA DE LAS CIENCIAS DE LA NATURALEZA Y DE LA EDUCACIÓN PARA LA SALUD',
    color: 'sage', preferredRoomId: 'room-11',
    slots: [
      { day: 'LUNES', slotId: '17-19', kind: 'gran_grupo', roomId: 'room-11', periodId: 'dg-3inc-s2-main' },
      { day: 'MARTES', slotId: '17-19', kind: 'gran_grupo', roomId: 'room-11', periodId: 'dg-3inc-s2-main' },
      { day: 'MIERCOLES', slotId: '17-19', kind: 'desdoblado', roomId: 'room-11', periodId: 'dg-3inc-s2-main' },
      { day: 'JUEVES', slotId: '17-19', kind: 'desdoblado', roomId: 'room-11', periodId: 'dg-3inc-s2-main' },
    ],
  },
  // Optativas Primaria (3inc S2)
  {
    key: '3inc-s2-op-acc', courseId: 'course-dg-3inc', semesterId: 'S2', hostCourseId: 'course-ep-3f',
    subjectKeyword: 'CONTINUIDAD ESCOLAR', name: 'ACCIONES EDUCATIVAS PARA LA CONTINUIDAD ESCOLAR',
    color: 'pearl', isElective: true, preferredRoomId: 'room-22', roomNote: '(Aula 2.2)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-22', periodId: 'dg-3inc-s2-opt-pri' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-22', periodId: 'dg-3inc-s2-opt-pri' },
    ],
  },
  {
    key: '3inc-s2-op-hab', courseId: 'course-dg-3inc', semesterId: 'S2', hostCourseId: 'course-ep-3f',
    subjectKeyword: 'HABITOS POSTURALES', name: 'TALLER DE HÁBITOS POSTURALES SALUDABLES',
    color: 'pearl', isElective: true, roomType: 'taller', preferredRoomId: 'room-ef', roomNote: '(Aula taller de Educación Física)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-ef', periodId: 'dg-3inc-s2-opt-pri' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-ef', periodId: 'dg-3inc-s2-opt-pri' },
    ],
  },
  {
    key: '3inc-s2-op-bie', courseId: 'course-dg-3inc', semesterId: 'S2', hostCourseId: 'course-ep-3f',
    subjectKeyword: 'BIENESTAR DOCENTE', name: 'BIENESTAR DOCENTE',
    color: 'pearl', isElective: true, preferredRoomId: 'room-21', roomNote: '(Aula 2.1)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-21', periodId: 'dg-3inc-s2-opt-pri' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-21', periodId: 'dg-3inc-s2-opt-pri' },
    ],
  },
  {
    key: '3inc-s2-op-com', courseId: 'course-dg-3inc', semesterId: 'S2', hostCourseId: 'course-ep-3f',
    subjectKeyword: 'COMPETENCIAS SOCIALES', name: 'ENTRENAMIENTO EN COMPETENCIAS SOCIALES',
    color: 'apricot', isElective: true, preferredRoomId: 'room-22', roomNote: '(Aula 2.2)',
    slots: [
      { day: 'MARTES', slotId: '12-14', roomId: 'room-22', periodId: 'dg-3inc-s2-opt-pri' },
      { day: 'JUEVES', slotId: '12-14', roomId: 'room-22', periodId: 'dg-3inc-s2-opt-pri' },
    ],
  },
  {
    key: '3inc-s2-op-efa', courseId: 'course-dg-3inc', semesterId: 'S2', hostCourseId: 'course-ep-3f',
    subjectKeyword: 'EDUCACION FISICA ACCESIBLE', name: 'EDUCACIÓN FÍSICA ACCESIBLE',
    color: 'peach', isElective: true, roomType: 'taller', preferredRoomId: 'room-ef', roomNote: '(Aula taller de Educación Física)',
    slots: [
      { day: 'MARTES', slotId: '12-14', roomId: 'room-ef', periodId: 'dg-3inc-s2-opt-pri' },
      { day: 'JUEVES', slotId: '12-14', roomId: 'room-ef', periodId: 'dg-3inc-s2-opt-pri' },
    ],
  },
  // Optativas Infantil Mañana y Tarde (3inc S2)
  {
    key: '3inc-s2-oi-nat', courseId: 'course-dg-3inc', semesterId: 'S2', hostCourseId: 'course-ei-3a',
    subjectKeyword: 'ACTIVIDADES MOTRICES', name: 'ACTIVIDADES MOTRICES EN LA NATURALEZA',
    color: 'sage', isElective: true, preferredRoomId: 'room-a26', roomNote: '(Aula A26)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-a26', periodId: 'dg-3inc-s2-opt-inf-m' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-a26', periodId: 'dg-3inc-s2-opt-inf-m' },
    ],
  },
  {
    key: '3inc-s2-oi-psi', courseId: 'course-dg-3inc', semesterId: 'S2', hostCourseId: 'course-ei-3a',
    subjectKeyword: 'PSICOMOTRICIDAD EN EL AULA', name: 'LA PSICOMOTRICIDAD EN EL AULA',
    color: 'mint', isElective: true, preferredRoomId: 'room-a25', roomNote: '(Aula A25)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-a25', periodId: 'dg-3inc-s2-opt-inf-m' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-a25', periodId: 'dg-3inc-s2-opt-inf-m' },
    ],
  },
  {
    key: '3inc-s2-oi-tic', courseId: 'course-dg-3inc', semesterId: 'S2', hostCourseId: 'course-ei-3b',
    subjectKeyword: 'RECURSOS TECNOLOGICOS', name: 'RECURSOS TECNOLÓGICOS EN DIDÁCTICA DE LAS MATEMÁTICAS',
    color: 'amber', isElective: true, roomType: 'informatica', preferredRoomId: 'room-inf1', roomNote: '(Aula de informática)',
    slots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-inf1', periodId: 'dg-3inc-s2-opt-inf-t' },
      { day: 'MIERCOLES', slotId: '15-17', roomId: 'room-inf1', periodId: 'dg-3inc-s2-opt-inf-t' },
    ],
  },
  {
    key: '3inc-s2-oi-can', courseId: 'course-dg-3inc', semesterId: 'S2', hostCourseId: 'course-ei-3b',
    subjectKeyword: 'CANARIAS, SOCIEDAD', name: 'CANARIAS, SOCIEDAD Y CULTURA',
    color: 'cream', isElective: true, preferredRoomId: 'room-a25', roomNote: '(Aula A25)',
    slots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-a25', periodId: 'dg-3inc-s2-opt-inf-t' },
      { day: 'MIERCOLES', slotId: '15-17', roomId: 'room-a25', periodId: 'dg-3inc-s2-opt-inf-t' },
    ],
  },
];

function buildDobleGradoRaw(): {
  subjects: Subject[];
  sessions: ScheduledSession[];
  hostHints: DobleGradoHostHint[];
} {
  const courseMap = new Map(dobleGradoCourses.map((c) => [c.id, c]));
  const subjects: Subject[] = [];
  const sessions: ScheduledSession[] = [];
  const hostHints: DobleGradoHostHint[] = [];

  let sesIdx = 1;
  for (const spec of RAW_DG_SPECS) {
    const crs = courseMap.get(spec.courseId);
    if (!crs) continue;
    const defaultRoom = crs.semesters[spec.semesterId].defaultRoomId;
    const granCount = spec.slots.filter((s) => s.kind === 'gran_grupo').length;
    const desdCount = spec.slots.filter((s) => s.kind === 'desdoblado').length;
    const hasDesdoble = desdCount > 0;
    const subId = `sub-dg-${spec.key}`;

    subjects.push({
      id: subId,
      degreeId: 'deg-doble',
      courseId: spec.courseId,
      semesterId: spec.semesterId,
      name: spec.name,
      color: spec.color,
      sessionsPerWeek: spec.slots.length,
      requiredRoomType: spec.roomType ?? 'ordinaria',
      preferredRoomId: spec.preferredRoomId,
      desdobladoRoomId: spec.desdobladoRoomId,
      professorId: '',
      isElective: Boolean(spec.isElective),
      isMention: Boolean(spec.isMention),
      hasDesdoble,
      granGrupoSessions: hasDesdoble ? granCount : undefined,
      desdobladoSessions: hasDesdoble ? desdCount : undefined,
      roomNote: spec.roomNote,
    });

    const addSlot = (sl: {
      day: DayId;
      slotId: string;
      kind?: SessionKind;
      roomId?: string;
      periodId?: string;
      hostCourseId?: string;
    }) => {
      const sid = `ses-dg-${sesIdx++}`;
      const roomId = sl.roomId ?? spec.preferredRoomId ?? defaultRoom;
      sessions.push({
        id: sid,
        degreeId: 'deg-doble',
        courseId: spec.courseId,
        semesterId: spec.semesterId,
        subjectId: subId,
        day: sl.day,
        slotId: sl.slotId,
        roomId,
        professorId: '',
        kind: sl.kind ?? 'normal',
        periodId: sl.periodId,
      });
      hostHints.push({
        sessionId: sid,
        hostCourseId: sl.hostCourseId ?? spec.hostCourseId,
        subjectKeyword: spec.subjectKeyword,
        fallbackRoomId: roomId,
      });
    };

    spec.slots.forEach(addSlot);
    if (spec.secondarySlots) spec.secondarySlots.forEach(addSlot);
  }

  return { subjects, sessions, hostHints };
}

const builtDg = buildDobleGradoRaw();
export const dobleGradoSubjects: Subject[] = builtDg.subjects;
export const dobleGradoSessions: ScheduledSession[] = builtDg.sessions;
export const dobleGradoHostHints: DobleGradoHostHint[] = builtDg.hostHints;
