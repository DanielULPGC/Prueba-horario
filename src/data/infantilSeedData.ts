import {
  CourseGroup,
  DayId,
  Professor,
  Room,
  ScheduledSession,
  SemesterId,
  SessionKind,
  Subject,
  SubjectColorKey,
} from '../types/schedule';

const MORNING_SLOTS = ['8-10', '10-12', '12-14'];
const AFTERNOON_SLOTS = ['15-17', '17-19', '19-21'];
const DAYS_LJ: DayId[] = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES'];
const DAYS_LV: DayId[] = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'];

export const infantilRooms: Room[] = [
  {
    id: 'room-a21',
    name: 'AULA A21',
    shortName: 'AULA A21',
    building: 'Aulario del Obelisco',
    type: 'ordinaria',
    capacity: 65,
  },
  {
    id: 'room-a22',
    name: 'AULA A22',
    shortName: 'AULA A22',
    building: 'Aulario del Obelisco',
    type: 'ordinaria',
    capacity: 55,
  },
  {
    id: 'room-a25',
    name: 'AULA A25',
    shortName: 'AULA A25',
    building: 'Aulario del Obelisco',
    type: 'ordinaria',
    capacity: 65,
  },
  {
    id: 'room-a26',
    name: 'AULA A26',
    shortName: 'AULA A26',
    building: 'Aulario del Obelisco',
    type: 'ordinaria',
    capacity: 55,
  },
  {
    id: 'room-a27',
    name: 'AULA A27',
    shortName: 'AULA A27',
    building: 'Aulario del Obelisco',
    type: 'ordinaria',
    capacity: 65,
  },
  {
    id: 'room-20',
    name: 'AULA 2.0',
    shortName: 'AULA 2.0',
    building: 'Edificio FCEDU',
    type: 'ordinaria',
    capacity: 65,
  },
  {
    id: 'room-07',
    name: 'AULA 0.7',
    shortName: 'AULA 0.7',
    building: 'Edificio FCEDU',
    type: 'ordinaria',
    capacity: 55,
  },
  {
    id: 'room-gim',
    name: 'Gimnasio',
    shortName: 'Gimnasio',
    building: 'Edificio FCEDU',
    type: 'taller',
    capacity: 55,
  },
  {
    id: 'room-ing',
    name: 'Aula taller de inglés',
    shortName: 'Taller inglés',
    building: 'Edificio FCEDU',
    type: 'taller',
    capacity: 50,
  },
  {
    id: 'room-len',
    name: 'Aula taller de lengua',
    shortName: 'Taller lengua',
    building: 'Edificio FCEDU',
    type: 'taller',
    capacity: 50,
  },
  {
    id: 'room-exp',
    name: 'Aula taller de experimentales',
    shortName: 'Taller experimentales',
    building: 'Edificio FCEDU',
    type: 'taller',
    capacity: 50,
  },
  {
    id: 'room-ef2',
    name: 'Aula taller de Educación Física 2',
    shortName: 'Aula taller EF 2',
    building: 'Edificio FCEDU',
    type: 'taller',
    capacity: 55,
  },
];

export const infantilProfessors: Professor[] = [];

export const infantilCourses: CourseGroup[] = [
  // ============== PRIMERO (1ºA mañana, 1ºB tarde) ==============
  {
    id: 'course-ei-1a',
    degreeId: 'deg-edinf',
    yearNumber: 1,
    groupCode: 'A',
    label: 'PRIMERO A',
    fullTitle: '1ºA EDUCACIÓN INFANTIL',
    enrolledStudents: 55,
    semesters: {
      S1: { enabled: true, days: DAYS_LJ, slotIds: MORNING_SLOTS, defaultRoomId: 'room-a21' },
      S2: { enabled: true, days: DAYS_LJ, slotIds: MORNING_SLOTS, defaultRoomId: 'room-a21' },
    },
  },
  {
    id: 'course-ei-1b',
    degreeId: 'deg-edinf',
    yearNumber: 1,
    groupCode: 'B',
    label: 'PRIMERO B',
    fullTitle: '1ºB EDUCACIÓN INFANTIL',
    enrolledStudents: 55,
    semesters: {
      S1: { enabled: true, days: DAYS_LJ, slotIds: AFTERNOON_SLOTS, defaultRoomId: 'room-a21' },
      S2: { enabled: true, days: DAYS_LJ, slotIds: AFTERNOON_SLOTS, defaultRoomId: 'room-a21' },
    },
  },

  // ============== SEGUNDO (2ºA mañana, 2ºB tarde) ==============
  {
    id: 'course-ei-2a',
    degreeId: 'deg-edinf',
    yearNumber: 2,
    groupCode: 'A',
    label: 'SEGUNDO A',
    fullTitle: '2ºA EDUCACIÓN INFANTIL',
    enrolledStudents: 55,
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a27',
        weeksLabel: 'SEMANA 1-6',
        weeksSubLabel: '(del 9 de septiembre al 18 de octubre)',
        weekPeriods: [
          {
            id: 'ei-2a-w1-6',
            weeksLabel: 'SEMANA 1-6',
            weeksSubLabel: '(del 9 de septiembre al 18 de octubre)',
            startWeek: 1,
            endWeek: 6,
            days: DAYS_LJ,
            slotIds: MORNING_SLOTS,
          },
          {
            id: 'ei-2a-w7-10',
            weeksLabel: 'SEMANA 7-10',
            weeksSubLabel: '(del 19 de octubre al 13 de noviembre)',
            startWeek: 7,
            endWeek: 10,
            days: ['LUNES', 'MARTES', 'MIERCOLES'],
            slotIds: MORNING_SLOTS,
          },
        ],
        postTableNote: 'Semana 11-15: Prácticum I (del 16 de noviembre al 21 de diciembre)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a27',
        footnote:
          'Los desdobles de la asignatura EDUCACIÓN PARA LA SALUD Y LA ALIMENTACIÓN Y SU DIDÁCTICA se realizarán del 15 al 19 de marzo y del 29 de marzo al 1 de abril. Antes y después de los desdobles la asignatura se imparte los lunes y miércoles de 10 a 12.',
      },
    },
  },
  {
    id: 'course-ei-2b',
    degreeId: 'deg-edinf',
    yearNumber: 2,
    groupCode: 'B',
    label: 'SEGUNDO B',
    fullTitle: '2ºB EDUCACIÓN INFANTIL',
    enrolledStudents: 55,
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-a27',
        weeksLabel: 'SEMANA 1-6',
        weeksSubLabel: '(del 9 de septiembre al 18 de octubre)',
        weekPeriods: [
          {
            id: 'ei-2b-w1-6',
            weeksLabel: 'SEMANA 1-6',
            weeksSubLabel: '(del 9 de septiembre al 18 de octubre)',
            startWeek: 1,
            endWeek: 6,
            days: DAYS_LJ,
            slotIds: AFTERNOON_SLOTS,
          },
          {
            id: 'ei-2b-w7-10',
            weeksLabel: 'SEMANA 7-10',
            weeksSubLabel: '(del 19 de octubre al 13 de noviembre)',
            startWeek: 7,
            endWeek: 10,
            days: ['LUNES', 'MARTES', 'MIERCOLES'],
            slotIds: AFTERNOON_SLOTS,
          },
        ],
        postTableNote: 'Semana 11-15: Prácticum I (del 16 de noviembre al 21 de diciembre)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-a27',
        footnote:
          'Los desdobles de la asignatura EDUCACIÓN PARA LA SALUD Y LA ALIMENTACIÓN Y SU DIDÁCTICA se realizarán del 15 al 19 de marzo y del 29 de marzo al 1 de abril. Antes y después de los desdobles la asignatura se imparte los lunes de 17 a 19 y los jueves de 15 a 17.',
      },
    },
  },

  // ============== TERCERO (3ºA mañana, 3ºB tarde) ==============
  {
    id: 'course-ei-3a',
    degreeId: 'deg-edinf',
    yearNumber: 3,
    groupCode: 'A',
    label: 'TERCERO A (MENCIÓN EXPRESIÓN Y DESARROLLO DE LA CREATIVIDAD Y MENCIÓN INGLÉS)',
    fullTitle: '3ºA EDUCACIÓN INFANTIL',
    subtitle: 'MENCIÓN SEGUNDA LENGUA INGLÉS · MENCIÓN EXPRESIÓN Y DESARROLLO DE LA CREATIVIDAD',
    enrolledStudents: 50,
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a25',
        headerRoomLabel:
          'AULA A25 (Aulario del Obelisco) · Mención Inglés: A22 y taller de inglés · Creatividad: A25 y taller de lengua',
      },
      S2: {
        enabled: true,
        days: DAYS_LV,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a25',
        headerNote: 'Semana 1-7: Prácticum II (Del 1 de febrero al 19 de marzo)',
        weeksLabel: 'SEMANA 8-14',
        weeksSubLabel: '(Del 29 de marzo al 14 de mayo)',
        weekPeriods: [
          {
            id: 'ei-3a-w8-14',
            weeksLabel: 'SEMANA 8-14',
            weeksSubLabel: '(Del 29 de marzo al 14 de mayo)',
            startWeek: 8,
            endWeek: 14,
            days: DAYS_LV,
            slotIds: MORNING_SLOTS,
            footnote:
              'La asignatura INTRODUCCIÓN A LA METODOLOGÍA DE LA INVESTIGACIÓN finaliza el martes 11 de mayo.',
          },
          {
            id: 'ei-3a-w15',
            weeksLabel: 'SEMANA 15',
            weeksSubLabel: '(Del 17 al 21 de mayo)',
            startWeek: 15,
            endWeek: 15,
            days: ['LUNES', 'MARTES'],
            slotIds: MORNING_SLOTS,
          },
        ],
        footnote:
          'La asignatura INTRODUCCIÓN A LA METODOLOGÍA DE LA INVESTIGACIÓN finaliza el martes 11 de mayo.',
        postTableNote:
          'El alumnado de 3º puede elegir la optativa tanto en el turno de mañana como en el turno de tarde. Las optativas de mañana están en el horario de 12 a 14 y las de tarde de 15 a 17.',
      },
    },
  },
  {
    id: 'course-ei-3b',
    degreeId: 'deg-edinf',
    yearNumber: 3,
    groupCode: 'B',
    label: 'TERCERO B (MENCIÓN EDUCACIÓN EMOCIONAL Y MENCIÓN EDUCACIÓN INCLUSIVA)',
    fullTitle: '3ºB EDUCACIÓN INFANTIL',
    subtitle: 'MENCIÓN EDUCACIÓN INCLUSIVA · MENCIÓN EDUCACIÓN EMOCIONAL',
    enrolledStudents: 50,
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-a25',
        headerRoomLabel:
          'AULA A25 (Aulario del Obelisco) · Mención Inclusiva: AULA A25 · Mención Emocional: AULA A14',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-a25',
        headerNote: 'Semana 1-7: Prácticum II (Del 1 de febrero al 19 de marzo)',
        weeksLabel: 'SEMANA 8-14',
        weeksSubLabel: '(Del 29 de marzo al 14 de mayo)',
        weekPeriods: [
          {
            id: 'ei-3b-w8-14',
            weeksLabel: 'SEMANA 8-14',
            weeksSubLabel: '(Del 29 de marzo al 14 de mayo)',
            startWeek: 8,
            endWeek: 14,
            days: DAYS_LJ,
            slotIds: AFTERNOON_SLOTS,
            footnote:
              'La asignatura INTRODUCCIÓN A LA METODOLOGÍA DE LA INVESTIGACIÓN finaliza el martes 12 de mayo.',
          },
          {
            id: 'ei-3b-w15',
            weeksLabel: 'SEMANA 15',
            weeksSubLabel: '(Del 17 al 21 de mayo)',
            startWeek: 15,
            endWeek: 15,
            days: ['LUNES', 'MARTES'],
            slotIds: AFTERNOON_SLOTS,
          },
        ],
        footnote:
          'La asignatura INTRODUCCIÓN A LA METODOLOGÍA DE LA INVESTIGACIÓN finaliza el martes 12 de mayo.',
        postTableNote:
          'El alumnado de 3º puede elegir la optativa tanto en el turno de mañana como en el turno de tarde. Las optativas de mañana están en el horario de 12 a 14 y las de tarde de 15 a 17.',
      },
    },
  },

  // ============== CUARTO (4ºA mañana, 4ºB tarde) ==============
  {
    id: 'course-ei-4a',
    degreeId: 'deg-edinf',
    yearNumber: 4,
    groupCode: 'A',
    label: 'CUARTO A (MENCIÓN EXPRESIÓN Y DESARROLLO DE LA CREATIVIDAD Y MENCIÓN INGLÉS)',
    fullTitle: '4ºA EDUCACIÓN INFANTIL',
    subtitle: 'MENCIÓN SEGUNDA LENGUA INGLÉS · MENCIÓN EXPRESIÓN Y DESARROLLO DE LA CREATIVIDAD',
    enrolledStudents: 45,
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LV,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-20',
        footnote:
          '*El DESDOBLE de ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES Y DE LA NATURALEZA se realizará desde el 5 de octubre hasta el 7 de noviembre. Antes y después del desdoble la asignatura se imparte los martes de 10 a 12 y los jueves de 8 a 10.',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: ['10-12', '12-14'],
        defaultRoomId: 'room-06',
        headerRoomLabel:
          'Mención Inglés: Aula 0.7 y taller inglés · Creatividad: Aula 0.6, talleres experimentales y plástica · Optativas: Aulas 0.6 y 0.7 (FCEDU)',
        weeksLabel: 'SEMANA 1-8',
        weeksSubLabel: '(Del 1 de febrero al 2 de abril)',
        footnote:
          'La asignatura COMPETENCIA COMUNICATIVA B2, PARA UN ENTORNO EDUCATIVO III tiene dos sesiones de clase la última semana (del 29 de marzo al 1 de abril). Las demás asignaturas la última semana tienen solo una sesión de clase.',
        postTableNote:
          'El alumnado de 4º puede elegir la optativa tanto en el turno de mañana como en el turno de tarde (mañana 12 a 14, tarde 15 a 17). Semana 10-15: Prácticum III (Del 12 de abril al 21 de mayo).',
      },
    },
  },
  {
    id: 'course-ei-4b',
    degreeId: 'deg-edinf',
    yearNumber: 4,
    groupCode: 'B',
    label: 'CUARTO B (MENCIÓN INCLUSIVA Y MENCIÓN EDUCACIÓN EMOCIONAL)',
    fullTitle: '4ºB EDUCACIÓN INFANTIL',
    subtitle: 'MENCIÓN EDUCACIÓN EMOCIONAL · MENCIÓN EDUCACIÓN INCLUSIVA',
    enrolledStudents: 45,
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LV,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-20',
        footnote:
          '*El DESDOBLE de ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES Y DE LA NATURALEZA se realizará desde el 5 de octubre hasta el 7 de noviembre. Antes y después del desdoble la asignatura se imparte los martes de 19 a 21 y los jueves de 17 a 19.',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: ['15-17', '17-19'],
        defaultRoomId: 'room-06',
        headerRoomLabel:
          'Mención Inclusiva: Aula 0.6 (FCEDU) · Mención Emocional: Aula 0.7 (FCEDU) · Optativas: Aulas 0.6 - 0.7 y talleres lengua/plástica',
        weeksLabel: 'SEMANA 1-8',
        weeksSubLabel: '(Del 1 de febrero al 2 de abril)',
        footnote:
          'La última semana (del 29 de marzo al 1 de abril) todas las asignaturas tienen solo una sesión de clase.',
        postTableNote:
          'El alumnado de 4º puede elegir la optativa tanto en el turno de mañana como en el turno de tarde (mañana 12 a 14, tarde 15 a 17). Semana 10-15: Prácticum III (Del 12 de abril al 21 de mayo).',
      },
    },
  },
];

interface RawSubSpec {
  key: string;
  courseId: string;
  semesterId: SemesterId;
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
  }[];
  secondarySlots?: {
    day: DayId;
    slotId: string;
    kind?: SessionKind;
    roomId?: string;
    periodId: string;
  }[];
}

const RAW_SPECS: RawSubSpec[] = [
  // ==================== 1ºA S1 (p. 3, AULA A21) ====================
  {
    key: '1a-s1-len', courseId: 'course-ei-1a', semesterId: 'S1',
    name: 'DIDÁCTICA DE LA LENGUA ORAL', color: 'mint',
    slots: [{ day: 'LUNES', slotId: '8-10' }, { day: 'MIERCOLES', slotId: '8-10' }],
  },
  {
    key: '1a-s1-com', courseId: 'course-ei-1a', semesterId: 'S1',
    name: 'COMUNICACIÓN ORAL Y ESCRITA EN LENGUA CASTELLANA EN EL DESARROLLO PROFESIONAL', color: 'cream',
    slots: [{ day: 'MARTES', slotId: '8-10' }, { day: 'JUEVES', slotId: '8-10' }],
  },
  {
    key: '1a-s1-pdes', courseId: 'course-ei-1a', semesterId: 'S1',
    name: 'PSICOLOGÍA DEL DESARROLLO', color: 'lavender',
    slots: [{ day: 'LUNES', slotId: '10-12' }, { day: 'MIERCOLES', slotId: '12-14' }],
  },
  {
    key: '1a-s1-pedu', courseId: 'course-ei-1a', semesterId: 'S1',
    name: 'PSICOLOGÍA DE LA EDUCACIÓN', color: 'peach',
    slots: [{ day: 'MARTES', slotId: '10-12' }, { day: 'JUEVES', slotId: '10-12' }],
  },
  {
    key: '1a-s1-org', courseId: 'course-ei-1a', semesterId: 'S1',
    name: 'ORGANIZACIÓN DE CENTROS EDUCATIVOS', color: 'ice',
    slots: [{ day: 'LUNES', slotId: '12-14' }, { day: 'MIERCOLES', slotId: '10-12' }],
  },

  // ==================== 1ºB S1 (p. 4, AULA A21 tarde) ====================
  {
    key: '1b-s1-org', courseId: 'course-ei-1b', semesterId: 'S1',
    name: 'ORGANIZACIÓN DE CENTROS EDUCATIVOS', color: 'ice',
    slots: [{ day: 'LUNES', slotId: '15-17' }, { day: 'MIERCOLES', slotId: '19-21' }],
  },
  {
    key: '1b-s1-com', courseId: 'course-ei-1b', semesterId: 'S1',
    name: 'COMUNICACIÓN ORAL Y ESCRITA EN LENGUA CASTELLANA EN EL DESARROLLO PROFESIONAL', color: 'cream',
    slots: [{ day: 'MARTES', slotId: '15-17' }, { day: 'JUEVES', slotId: '19-21' }],
  },
  {
    key: '1b-s1-pdes', courseId: 'course-ei-1b', semesterId: 'S1',
    name: 'PSICOLOGÍA DEL DESARROLLO', color: 'lavender',
    slots: [{ day: 'LUNES', slotId: '17-19' }, { day: 'MIERCOLES', slotId: '15-17' }],
  },
  {
    key: '1b-s1-pedu', courseId: 'course-ei-1b', semesterId: 'S1',
    name: 'PSICOLOGÍA DE LA EDUCACIÓN', color: 'peach',
    slots: [{ day: 'MARTES', slotId: '17-19' }, { day: 'JUEVES', slotId: '17-19' }],
  },
  {
    key: '1b-s1-len', courseId: 'course-ei-1b', semesterId: 'S1',
    name: 'DIDÁCTICA DE LA LENGUA ORAL', color: 'mint',
    slots: [{ day: 'LUNES', slotId: '19-21' }, { day: 'MIERCOLES', slotId: '17-19' }],
  },

  // ==================== 2ºA S1 (p. 5, AULA A27 + Aula taller EF + Gimnasio, Semana 1-6 y Semana 7-10) ====================
  {
    key: '2a-s1-tic', courseId: 'course-ei-2a', semesterId: 'S1',
    name: 'TIC APLICADAS A LA EDUCACIÓN INFANTIL', color: 'mint',
    slots: [
      { day: 'LUNES', slotId: '8-10', periodId: 'ei-2a-w1-6' },
      { day: 'MARTES', slotId: '8-10', periodId: 'ei-2a-w1-6' },
      { day: 'MIERCOLES', slotId: '8-10', periodId: 'ei-2a-w1-6' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '8-10', periodId: 'ei-2a-w7-10' },
      { day: 'MARTES', slotId: '8-10', periodId: 'ei-2a-w7-10' },
      { day: 'MIERCOLES', slotId: '8-10', periodId: 'ei-2a-w7-10' },
    ],
  },
  {
    key: '2a-s1-psi', courseId: 'course-ei-2a', semesterId: 'S1',
    name: 'DESARROLLO PSICOMOTOR', color: 'ice',
    roomType: 'taller', preferredRoomId: 'room-ef', desdobladoRoomId: 'room-gim',
    roomNote: '(Aula taller Ed. Física / Gimnasio)',
    slots: [
      { day: 'LUNES', slotId: '10-12', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'ei-2a-w1-6' },
      { day: 'MARTES', slotId: '10-12', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'ei-2a-w1-6' },
      { day: 'MIERCOLES', slotId: '12-14', kind: 'desdoblado', roomId: 'room-gim', periodId: 'ei-2a-w1-6' },
      { day: 'JUEVES', slotId: '12-14', kind: 'desdoblado', roomId: 'room-gim', periodId: 'ei-2a-w1-6' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '10-12', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'ei-2a-w7-10' },
      { day: 'MARTES', slotId: '10-12', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'ei-2a-w7-10' },
      { day: 'MIERCOLES', slotId: '12-14', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'ei-2a-w7-10' },
    ],
  },
  {
    key: '2a-s1-ate', courseId: 'course-ei-2a', semesterId: 'S1',
    name: 'ATENCIÓN TEMPRANA', color: 'peach',
    slots: [
      { day: 'LUNES', slotId: '12-14', periodId: 'ei-2a-w1-6' },
      { day: 'MARTES', slotId: '12-14', periodId: 'ei-2a-w1-6' },
      { day: 'MIERCOLES', slotId: '10-12', periodId: 'ei-2a-w1-6' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '12-14', periodId: 'ei-2a-w7-10' },
      { day: 'MARTES', slotId: '12-14', periodId: 'ei-2a-w7-10' },
      { day: 'MIERCOLES', slotId: '10-12', periodId: 'ei-2a-w7-10' },
    ],
  },

  // ==================== 2ºB S1 (p. 6, AULA A27 tarde + Aula taller EF + Gimnasio, Semana 1-6 y Semana 7-10) ====================
  {
    key: '2b-s1-ate', courseId: 'course-ei-2b', semesterId: 'S1',
    name: 'ATENCIÓN TEMPRANA', color: 'peach',
    slots: [
      { day: 'LUNES', slotId: '15-17', periodId: 'ei-2b-w1-6' },
      { day: 'MARTES', slotId: '15-17', periodId: 'ei-2b-w1-6' },
      { day: 'MIERCOLES', slotId: '17-19', periodId: 'ei-2b-w1-6' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '15-17', periodId: 'ei-2b-w7-10' },
      { day: 'MARTES', slotId: '15-17', periodId: 'ei-2b-w7-10' },
      { day: 'MIERCOLES', slotId: '17-19', periodId: 'ei-2b-w7-10' },
    ],
  },
  {
    key: '2b-s1-psi', courseId: 'course-ei-2b', semesterId: 'S1',
    name: 'DESARROLLO PSICOMOTOR', color: 'ice',
    roomType: 'taller', preferredRoomId: 'room-ef', desdobladoRoomId: 'room-gim',
    roomNote: '(Aula taller Ed. Física / Gimnasio)',
    slots: [
      { day: 'LUNES', slotId: '17-19', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'ei-2b-w1-6' },
      { day: 'MARTES', slotId: '17-19', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'ei-2b-w1-6' },
      { day: 'MIERCOLES', slotId: '15-17', kind: 'desdoblado', roomId: 'room-gim', periodId: 'ei-2b-w1-6' },
      { day: 'JUEVES', slotId: '15-17', kind: 'desdoblado', roomId: 'room-gim', periodId: 'ei-2b-w1-6' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '17-19', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'ei-2b-w7-10' },
      { day: 'MARTES', slotId: '17-19', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'ei-2b-w7-10' },
      { day: 'MIERCOLES', slotId: '15-17', kind: 'gran_grupo', roomId: 'room-ef', periodId: 'ei-2b-w7-10' },
    ],
  },
  {
    key: '2b-s1-tic', courseId: 'course-ei-2b', semesterId: 'S1',
    name: 'TIC APLICADAS A LA EDUCACIÓN INFANTIL', color: 'mint',
    slots: [
      { day: 'LUNES', slotId: '19-21', periodId: 'ei-2b-w1-6' },
      { day: 'MARTES', slotId: '19-21', periodId: 'ei-2b-w1-6' },
      { day: 'MIERCOLES', slotId: '19-21', periodId: 'ei-2b-w1-6' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '19-21', periodId: 'ei-2b-w7-10' },
      { day: 'MARTES', slotId: '19-21', periodId: 'ei-2b-w7-10' },
      { day: 'MIERCOLES', slotId: '19-21', periodId: 'ei-2b-w7-10' },
    ],
  },

  // ==================== 3ºA S1 (p. 7, AULA A25 + Menciones Inglés y Creatividad) ====================
  // Comunes (AULA A25)
  {
    key: '3a-s1-hab', courseId: 'course-ei-3a', semesterId: 'S1',
    name: 'HABILIDADES DOCENTES Y DESARROLLO PROFESIONAL', color: 'peach',
    slots: [{ day: 'LUNES', slotId: '10-12' }, { day: 'MIERCOLES', slotId: '10-12' }],
  },
  {
    key: '3a-s1-dif', courseId: 'course-ei-3a', semesterId: 'S1',
    name: 'INTERVENCIÓN EDUCATIVA EN LAS DIFICULTADES DEL LENGUAJE', color: 'mint',
    slots: [{ day: 'MARTES', slotId: '10-12' }, { day: 'JUEVES', slotId: '10-12' }],
  },
  {
    key: '3a-s1-lec', courseId: 'course-ei-3a', semesterId: 'S1',
    name: 'DIDÁCTICA DE LA LECTOESCRITURA Y DE LA LITERATURA', color: 'ice',
    slots: [{ day: 'LUNES', slotId: '12-14' }, { day: 'MARTES', slotId: '12-14' }],
  },
  // Mención Segunda Lengua Inglés (AULA A22 y Aula taller de inglés)
  {
    key: '3a-s1-ing-b2', courseId: 'course-ei-3a', semesterId: 'S1',
    name: 'COMPETENCIA COMUNICATIVA B2, PARA UN ENTORNO EDUCATIVO I (MENCIÓN INGLÉS)', color: 'cream',
    isMention: true, preferredRoomId: 'room-a22', roomNote: '(Aula A22)',
    slots: [
      { day: 'LUNES', slotId: '8-10', roomId: 'room-a22' },
      { day: 'MIERCOLES', slotId: '8-10', roomId: 'room-a22' },
    ],
  },
  {
    key: '3a-s1-ing-fon', courseId: 'course-ei-3a', semesterId: 'S1',
    name: 'FONÉTICA INGLESA PARA LA EDUCACIÓN INFANTIL (MENCIÓN INGLÉS)', color: 'cream',
    isMention: true, roomType: 'taller', preferredRoomId: 'room-ing', roomNote: '(Aula taller de inglés)',
    slots: [{ day: 'MARTES', slotId: '8-10', roomId: 'room-ing' }],
  },
  {
    key: '3a-s1-ing-enf', courseId: 'course-ei-3a', semesterId: 'S1',
    name: 'ENFOQUES EN LA ENSEÑANZA DEL INGLÉS (MENCIÓN INGLÉS)', color: 'amber',
    isMention: true, roomType: 'taller', preferredRoomId: 'room-ing', roomNote: '(Aula taller de inglés)',
    slots: [{ day: 'MIERCOLES', slotId: '12-14', roomId: 'room-ing' }],
  },
  // Mención Expresión y Desarrollo de la Creatividad (AULA A25, taller de lengua, Aula Informática 2)
  {
    key: '3a-s1-cre-len', courseId: 'course-ei-3a', semesterId: 'S1',
    name: 'LENGUAJE Y CREATIVIDAD (MENCIÓN CREATIVIDAD)', color: 'cream',
    isMention: true, roomType: 'taller', preferredRoomId: 'room-len', roomNote: '(Aula taller de lengua)',
    slots: [
      { day: 'MARTES', slotId: '8-10', roomId: 'room-len' },
      { day: 'JUEVES', slotId: '8-10', roomId: 'room-len' },
    ],
  },
  {
    key: '3a-s1-cre-aud', courseId: 'course-ei-3a', semesterId: 'S1',
    name: 'LA ALFABETIZACIÓN AUDIOVISUAL (MENCIÓN CREATIVIDAD)', color: 'amber',
    isMention: true, roomType: 'informatica', preferredRoomId: 'room-inf2', roomNote: '(Aula de informática)',
    slots: [{ day: 'MIERCOLES', slotId: '12-14', roomId: 'room-inf2' }],
  },
  {
    key: '3a-s1-cre-mus', courseId: 'course-ei-3a', semesterId: 'S1',
    name: 'TALLER DE ACTIVIDADES MUSICALES PARA EL DESARROLLO DE LA CREATIVIDAD (MENCIÓN CREATIVIDAD)', color: 'cream',
    isMention: true, preferredRoomId: 'room-a25',
    slots: [{ day: 'JUEVES', slotId: '12-14', roomId: 'room-a25' }],
  },

  // ==================== 3ºB S1 (p. 8, AULA A25 tarde + Menciones Inclusiva A25 y Emocional A14) ====================
  // Comunes (AULA A25)
  {
    key: '3b-s1-dif', courseId: 'course-ei-3b', semesterId: 'S1',
    name: 'INTERVENCIÓN EDUCATIVA EN LAS DIFICULTADES DEL LENGUAJE', color: 'mint',
    slots: [{ day: 'LUNES', slotId: '15-17' }, { day: 'JUEVES', slotId: '19-21' }],
  },
  {
    key: '3b-s1-lec', courseId: 'course-ei-3b', semesterId: 'S1',
    name: 'DIDÁCTICA DE LA LECTOESCRITURA Y DE LA LITERATURA', color: 'ice',
    slots: [{ day: 'LUNES', slotId: '17-19' }, { day: 'MIERCOLES', slotId: '15-17' }],
  },
  {
    key: '3b-s1-hab', courseId: 'course-ei-3b', semesterId: 'S1',
    name: 'HABILIDADES DOCENTES Y DESARROLLO PROFESIONAL', color: 'apricot',
    slots: [{ day: 'MIERCOLES', slotId: '17-19' }, { day: 'JUEVES', slotId: '17-19' }],
  },
  // Mención Educación Inclusiva (AULA A25)
  {
    key: '3b-s1-inc-cog', courseId: 'course-ei-3b', semesterId: 'S1',
    name: 'PREVENCIÓN EN LAS DIFICULTADES EN LOS PROCESOS COGNITIVOS BÁSICOS (MENCIÓN INCLUSIVA)', color: 'amber',
    isMention: true, preferredRoomId: 'room-a25', roomNote: '(Aula A25)',
    slots: [{ day: 'MARTES', slotId: '15-17', roomId: 'room-a25' }],
  },
  {
    key: '3b-s1-inc-pra', courseId: 'course-ei-3b', semesterId: 'S1',
    name: 'PRÁCTICAS DE AULA DESDE UNA ESCUELA INCLUSIVA (MENCIÓN INCLUSIVA)', color: 'cream',
    isMention: true, preferredRoomId: 'room-a25', roomNote: '(Aula A25)',
    slots: [
      { day: 'MARTES', slotId: '17-19', roomId: 'room-a25' },
      { day: 'JUEVES', slotId: '15-17', roomId: 'room-a25' },
    ],
  },
  {
    key: '3b-s1-inc-mot', courseId: 'course-ei-3b', semesterId: 'S1',
    name: 'ACTIVIDADES MOTRICES ADAPTADAS A LA DISCAPACIDAD (MENCIÓN INCLUSIVA)', color: 'lavender',
    isMention: true, preferredRoomId: 'room-a25', roomNote: '(Aula A25)',
    slots: [{ day: 'MARTES', slotId: '19-21', roomId: 'room-a25' }],
  },
  // Mención Educación Emocional (AULA A14)
  {
    key: '3b-s1-emo-int', courseId: 'course-ei-3b', semesterId: 'S1',
    name: 'AULAS Y ESCUELAS INTERCULTURALES (MENCIÓN EMOCIONAL)', color: 'amber',
    isMention: true, preferredRoomId: 'room-a14', roomNote: '(Aula A14)',
    slots: [{ day: 'MARTES', slotId: '15-17', roomId: 'room-a14' }],
  },
  {
    key: '3b-s1-emo-edu', courseId: 'course-ei-3b', semesterId: 'S1',
    name: 'EDUCACIÓN EMOCIONAL (MENCIÓN EMOCIONAL)', color: 'cream',
    isMention: true, preferredRoomId: 'room-a14', roomNote: '(Aula A14)',
    slots: [
      { day: 'MARTES', slotId: '17-19', roomId: 'room-a14' },
      { day: 'JUEVES', slotId: '15-17', roomId: 'room-a14' },
    ],
  },
  {
    key: '3b-s1-emo-igu', courseId: 'course-ei-3b', semesterId: 'S1',
    name: 'EDUCACIÓN PARA LA IGUALDAD ENTRE LOS GÉNEROS (MENCIÓN EMOCIONAL)', color: 'lavender',
    isMention: true, preferredRoomId: 'room-a14', roomNote: '(Aula A14)',
    slots: [{ day: 'MARTES', slotId: '19-21', roomId: 'room-a14' }],
  },

  // ==================== 4ºA S1 (p. 9, AULA 2.0, L-V) ====================
  {
    key: '4a-s1-mat', courseId: 'course-ei-4a', semesterId: 'S1',
    name: 'DIDÁCTICA DE LAS MAGNITUDES Y DE LA GEOMETRÍA', color: 'mint',
    slots: [{ day: 'LUNES', slotId: '8-10' }, { day: 'MIERCOLES', slotId: '10-12' }],
  },
  {
    key: '4a-s1-cor', courseId: 'course-ei-4a', semesterId: 'S1',
    name: 'ENSEÑANZA Y APRENDIZAJE DE LA EXPRESIÓN CORPORAL', color: 'pearl',
    slots: [{ day: 'MARTES', slotId: '8-10' }, { day: 'JUEVES', slotId: '10-12' }],
  },
  {
    key: '4a-s1-mus', courseId: 'course-ei-4a', semesterId: 'S1',
    name: 'ENSEÑANZA Y APRENDIZAJE DE LA EXPRESIÓN MUSICAL', color: 'lavender',
    slots: [{ day: 'LUNES', slotId: '10-12' }, { day: 'MIERCOLES', slotId: '8-10' }],
  },
  {
    key: '4a-s1-cie', courseId: 'course-ei-4a', semesterId: 'S1',
    name: 'ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES Y DE LA NATURALEZA', color: 'ice',
    slots: [
      { day: 'MARTES', slotId: '10-12', kind: 'gran_grupo' },
      { day: 'JUEVES', slotId: '8-10', kind: 'desdoblado' },
      { day: 'VIERNES', slotId: '8-10', kind: 'desdoblado' },
    ],
  },
  {
    key: '4a-s1-ing-b2', courseId: 'course-ei-4a', semesterId: 'S1',
    name: 'COMPETENCIA COMUNICATIVA B2, PARA UN ENTORNO EDUCATIVO II (MENCIÓN INGLÉS)', color: 'peach',
    isMention: true,
    slots: [{ day: 'LUNES', slotId: '12-14' }],
  },
  {
    key: '4a-s1-cre-int', courseId: 'course-ei-4a', semesterId: 'S1',
    name: 'ESTRATEGIAS CREATIVAS PARA EL DESARROLLO DE LAS INTELIGENCIAS MÚLTIPLES (MENCIÓN CREATIVIDAD)', color: 'cream',
    isMention: true,
    slots: [{ day: 'MARTES', slotId: '12-14' }, { day: 'MIERCOLES', slotId: '12-14' }],
  },
  {
    key: '4a-s1-ing-rec', courseId: 'course-ei-4a', semesterId: 'S1',
    name: 'RECURSOS EN LA ENSEÑANZA DEL INGLÉS (MENCIÓN INGLÉS)', color: 'amber',
    isMention: true,
    slots: [{ day: 'JUEVES', slotId: '12-14' }],
  },

  // ==================== 4ºB S1 (p. 10, AULA 2.0 tarde, L-V) ====================
  {
    key: '4b-s1-emo-afe', courseId: 'course-ei-4b', semesterId: 'S1',
    name: 'EDUCACIÓN AFECTIVO-SEXUAL (MENCIÓN EDUCACIÓN EMOCIONAL)', color: 'peach',
    isMention: true,
    slots: [{ day: 'LUNES', slotId: '15-17' }, { day: 'MIERCOLES', slotId: '15-17' }],
  },
  {
    key: '4b-s1-inc-dif', courseId: 'course-ei-4b', semesterId: 'S1',
    name: 'PREVENCIÓN DE DIFICULTADES DEL LENGUAJE EN EL AULA (MENCIÓN EDUCACIÓN INCLUSIVA)', color: 'cream',
    isMention: true,
    slots: [{ day: 'MARTES', slotId: '15-17' }, { day: 'JUEVES', slotId: '15-17' }],
  },
  {
    key: '4b-s1-mat', courseId: 'course-ei-4b', semesterId: 'S1',
    name: 'DIDÁCTICA DE LAS MAGNITUDES Y DE LA GEOMETRÍA', color: 'mint',
    slots: [{ day: 'LUNES', slotId: '17-19' }, { day: 'MIERCOLES', slotId: '19-21' }],
  },
  {
    key: '4b-s1-cor', courseId: 'course-ei-4b', semesterId: 'S1',
    name: 'ENSEÑANZA Y APRENDIZAJE DE LA EXPRESIÓN CORPORAL', color: 'pearl',
    slots: [{ day: 'MARTES', slotId: '17-19' }, { day: 'JUEVES', slotId: '19-21' }],
  },
  {
    key: '4b-s1-mus', courseId: 'course-ei-4b', semesterId: 'S1',
    name: 'ENSEÑANZA Y APRENDIZAJE DE LA EXPRESIÓN MUSICAL', color: 'lavender',
    slots: [{ day: 'LUNES', slotId: '19-21' }, { day: 'MIERCOLES', slotId: '17-19' }],
  },
  {
    key: '4b-s1-cie', courseId: 'course-ei-4b', semesterId: 'S1',
    name: 'ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES Y DE LA NATURALEZA', color: 'ice',
    slots: [
      { day: 'MARTES', slotId: '19-21', kind: 'gran_grupo' },
      { day: 'JUEVES', slotId: '17-19', kind: 'desdoblado' },
      { day: 'VIERNES', slotId: '15-17', kind: 'desdoblado' },
    ],
  },

  // ==================== 1ºA S2 (p. 11, AULA A21) ====================
  {
    key: '1a-s2-num', courseId: 'course-ei-1a', semesterId: 'S2',
    name: 'DIDÁCTICA DE LA NUMERACIÓN', color: 'cream',
    slots: [{ day: 'LUNES', slotId: '8-10' }, { day: 'MIERCOLES', slotId: '8-10' }],
  },
  {
    key: '1a-s2-ing', courseId: 'course-ei-1a', semesterId: 'S2',
    name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO I', color: 'peach',
    slots: [{ day: 'MARTES', slotId: '8-10' }, { day: 'JUEVES', slotId: '8-10' }],
  },
  {
    key: '1a-s2-teo', courseId: 'course-ei-1a', semesterId: 'S2',
    name: 'TEORÍA EDUCATIVA Y CENTROS EDUCATIVOS DE EDUCACIÓN INFANTIL', color: 'lavender',
    slots: [{ day: 'LUNES', slotId: '10-12' }, { day: 'MIERCOLES', slotId: '10-12' }],
  },
  {
    key: '1a-s2-pro', courseId: 'course-ei-1a', semesterId: 'S2',
    name: 'PROCESOS EDUCATIVOS E INNOVACIÓN', color: 'ice',
    slots: [{ day: 'MARTES', slotId: '10-12' }, { day: 'JUEVES', slotId: '10-12' }],
  },
  {
    key: '1a-s2-obs', courseId: 'course-ei-1a', semesterId: 'S2',
    name: 'OBSERVACIÓN SISTEMÁTICA Y ANÁLISIS DE CONTEXTO', color: 'mint',
    slots: [{ day: 'MARTES', slotId: '12-14' }, { day: 'JUEVES', slotId: '12-14' }],
  },

  // ==================== 1ºB S2 (p. 12, AULA A21 tarde) ====================
  {
    key: '1b-s2-obs', courseId: 'course-ei-1b', semesterId: 'S2',
    name: 'OBSERVACIÓN SISTEMÁTICA Y ANÁLISIS DE CONTEXTO', color: 'mint',
    slots: [{ day: 'LUNES', slotId: '15-17' }, { day: 'MIERCOLES', slotId: '15-17' }],
  },
  {
    key: '1b-s2-pro', courseId: 'course-ei-1b', semesterId: 'S2',
    name: 'PROCESOS EDUCATIVOS E INNOVACIÓN', color: 'ice',
    slots: [{ day: 'MARTES', slotId: '15-17' }, { day: 'JUEVES', slotId: '17-19' }],
  },
  {
    key: '1b-s2-ing', courseId: 'course-ei-1b', semesterId: 'S2',
    name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO I', color: 'peach',
    slots: [{ day: 'MARTES', slotId: '17-19' }, { day: 'JUEVES', slotId: '15-17' }],
  },
  {
    key: '1b-s2-teo', courseId: 'course-ei-1b', semesterId: 'S2',
    name: 'TEORÍA EDUCATIVA Y CENTROS EDUCATIVOS DE EDUCACIÓN INFANTIL', color: 'lavender',
    slots: [{ day: 'LUNES', slotId: '17-19' }, { day: 'MIERCOLES', slotId: '19-21' }],
  },
  {
    key: '1b-s2-num', courseId: 'course-ei-1b', semesterId: 'S2',
    name: 'DIDÁCTICA DE LA NUMERACIÓN', color: 'cream',
    slots: [{ day: 'LUNES', slotId: '19-21' }, { day: 'MIERCOLES', slotId: '17-19' }],
  },

  // ==================== 2ºA S2 (p. 13, AULA A27) ====================
  {
    key: '2a-s2-soc', courseId: 'course-ei-2a', semesterId: 'S2',
    name: 'SOCIOLOGÍA DE LA EDUCACIÓN', color: 'cream',
    slots: [{ day: 'LUNES', slotId: '8-10' }, { day: 'MIERCOLES', slotId: '8-10' }],
  },
  {
    key: '2a-s2-dif', courseId: 'course-ei-2a', semesterId: 'S2',
    name: 'DIFICULTADES EN EL PROCESO DE APRENDIZAJE', color: 'lavender',
    slots: [{ day: 'MARTES', slotId: '10-12' }, { day: 'JUEVES', slotId: '8-10' }],
  },
  {
    key: '2a-s2-sal', courseId: 'course-ei-2a', semesterId: 'S2',
    name: 'EDUCACIÓN PARA LA SALUD Y LA ALIMENTACIÓN Y SU DIDÁCTICA', color: 'ice',
    slots: [
      { day: 'LUNES', slotId: '10-12', kind: 'gran_grupo' },
      { day: 'MIERCOLES', slotId: '10-12', kind: 'desdoblado' },
      { day: 'JUEVES', slotId: '12-14', kind: 'desdoblado' },
    ],
  },
  {
    key: '2a-s2-ing', courseId: 'course-ei-2a', semesterId: 'S2',
    name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO II', color: 'mint',
    slots: [{ day: 'MARTES', slotId: '12-14' }, { day: 'JUEVES', slotId: '10-12' }],
  },
  {
    key: '2a-s2-sec', courseId: 'course-ei-2a', semesterId: 'S2',
    name: 'SECUENCIAS DE APRENDIZAJE EN LA EDUCACIÓN INFANTIL', color: 'peach',
    slots: [{ day: 'LUNES', slotId: '12-14' }, { day: 'MIERCOLES', slotId: '12-14' }],
  },

  // ==================== 2ºB S2 (p. 14, AULA A27 tarde) ====================
  {
    key: '2b-s2-sec', courseId: 'course-ei-2b', semesterId: 'S2',
    name: 'SECUENCIAS DE APRENDIZAJE EN LA EDUCACIÓN INFANTIL', color: 'peach',
    slots: [{ day: 'LUNES', slotId: '15-17' }, { day: 'MIERCOLES', slotId: '15-17' }],
  },
  {
    key: '2b-s2-sal', courseId: 'course-ei-2b', semesterId: 'S2',
    name: 'EDUCACIÓN PARA LA SALUD Y LA ALIMENTACIÓN Y SU DIDÁCTICA', color: 'ice',
    slots: [
      { day: 'MARTES', slotId: '15-17', kind: 'gran_grupo' },
      { day: 'JUEVES', slotId: '15-17', kind: 'desdoblado' },
      { day: 'JUEVES', slotId: '19-21', kind: 'desdoblado' },
    ],
  },
  {
    key: '2b-s2-ing', courseId: 'course-ei-2b', semesterId: 'S2',
    name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO II', color: 'lavender',
    slots: [{ day: 'LUNES', slotId: '17-19' }, { day: 'MIERCOLES', slotId: '17-19' }],
  },
  {
    key: '2b-s2-dif', courseId: 'course-ei-2b', semesterId: 'S2',
    name: 'DIFICULTADES EN EL PROCESO DE APRENDIZAJE', color: 'cream',
    slots: [{ day: 'MARTES', slotId: '17-19' }, { day: 'JUEVES', slotId: '17-19' }],
  },
  {
    key: '2b-s2-soc', courseId: 'course-ei-2b', semesterId: 'S2',
    name: 'SOCIOLOGÍA DE LA EDUCACIÓN', color: 'mint',
    slots: [{ day: 'LUNES', slotId: '19-21' }, { day: 'MIERCOLES', slotId: '19-21' }],
  },

  // ==================== 3ºA S2 (p. 15, AULA A25, L-V, Semana 8-14 y Semana 15) ====================
  {
    key: '3a-s2-pla', courseId: 'course-ei-3a', semesterId: 'S2',
    name: 'EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA', color: 'peach',
    slots: [
      { day: 'LUNES', slotId: '8-10', kind: 'gran_grupo', periodId: 'ei-3a-w8-14' },
      { day: 'MIERCOLES', slotId: '10-12', kind: 'gran_grupo', periodId: 'ei-3a-w8-14' },
      { day: 'JUEVES', slotId: '10-12', kind: 'gran_grupo', periodId: 'ei-3a-w8-14' },
      { day: 'VIERNES', slotId: '8-10', kind: 'desdoblado', periodId: 'ei-3a-w8-14' },
      { day: 'VIERNES', slotId: '12-14', kind: 'desdoblado', periodId: 'ei-3a-w8-14' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '10-12', kind: 'gran_grupo', periodId: 'ei-3a-w15' },
      { day: 'MARTES', slotId: '10-12', kind: 'gran_grupo', periodId: 'ei-3a-w15' },
    ],
  },
  {
    key: '3a-s2-met', courseId: 'course-ei-3a', semesterId: 'S2',
    name: 'INTRODUCCIÓN A LA METODOLOGÍA DE LA INVESTIGACIÓN', color: 'ice',
    slots: [
      { day: 'LUNES', slotId: '10-12', periodId: 'ei-3a-w8-14' },
      { day: 'MARTES', slotId: '10-12', periodId: 'ei-3a-w8-14' },
      { day: 'VIERNES', slotId: '10-12', periodId: 'ei-3a-w8-14' },
    ],
  },
  {
    key: '3a-s2-opt-nat', courseId: 'course-ei-3a', semesterId: 'S2',
    name: 'ACTIVIDADES MOTRICES EN LA NATURALEZA', color: 'sage',
    isElective: true, preferredRoomId: 'room-a26', roomNote: '(Aula A26)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-a26', periodId: 'ei-3a-w8-14' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-a26', periodId: 'ei-3a-w8-14' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-a26', periodId: 'ei-3a-w15' },
    ],
  },
  {
    key: '3a-s2-opt-psi', courseId: 'course-ei-3a', semesterId: 'S2',
    name: 'LA PSICOMOTRICIDAD EN EL AULA', color: 'mint',
    isElective: true, preferredRoomId: 'room-a25', roomNote: '(Aula A25)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-a25', periodId: 'ei-3a-w8-14' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-a25', periodId: 'ei-3a-w8-14' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-a25', periodId: 'ei-3a-w15' },
    ],
  },
  {
    key: '3a-s2-opt-hab', courseId: 'course-ei-3a', semesterId: 'S2',
    name: 'TALLER DE HÁBITOS POSTURALES SALUDABLES', color: 'mint',
    isElective: true, roomType: 'taller', preferredRoomId: 'room-ef2', roomNote: '(Aula taller Educación Física)',
    slots: [
      { day: 'MARTES', slotId: '12-14', roomId: 'room-ef2', periodId: 'ei-3a-w8-14' },
      { day: 'JUEVES', slotId: '12-14', roomId: 'room-ef2', periodId: 'ei-3a-w8-14' },
    ],
    secondarySlots: [
      { day: 'MARTES', slotId: '12-14', roomId: 'room-ef2', periodId: 'ei-3a-w15' },
    ],
  },

  // ==================== 3ºB S2 (p. 16, AULA A25 tarde, L-J, Semana 8-14 y Semana 15) ====================
  {
    key: '3b-s2-opt-tic', courseId: 'course-ei-3b', semesterId: 'S2',
    name: 'RECURSOS TECNOLÓGICOS EN DIDÁCTICA DE LAS MATEMÁTICAS', color: 'amber',
    isElective: true, roomType: 'informatica', preferredRoomId: 'room-inf1', roomNote: '(Aula de informática)',
    slots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-inf1', periodId: 'ei-3b-w8-14' },
      { day: 'MIERCOLES', slotId: '15-17', roomId: 'room-inf1', periodId: 'ei-3b-w8-14' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-inf1', periodId: 'ei-3b-w15' },
    ],
  },
  {
    key: '3b-s2-opt-can', courseId: 'course-ei-3b', semesterId: 'S2',
    name: 'CANARIAS, SOCIEDAD Y CULTURA', color: 'cream',
    isElective: true, preferredRoomId: 'room-a25',
    slots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-a25', periodId: 'ei-3b-w8-14' },
      { day: 'MIERCOLES', slotId: '15-17', roomId: 'room-a25', periodId: 'ei-3b-w8-14' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-a25', periodId: 'ei-3b-w15' },
    ],
  },
  {
    key: '3b-s2-met', courseId: 'course-ei-3b', semesterId: 'S2',
    name: 'INTRODUCCIÓN A LA METODOLOGÍA DE LA INVESTIGACIÓN', color: 'ice',
    slots: [
      { day: 'LUNES', slotId: '17-19', periodId: 'ei-3b-w8-14' },
      { day: 'MARTES', slotId: '15-17', periodId: 'ei-3b-w8-14' },
      { day: 'MIERCOLES', slotId: '17-19', periodId: 'ei-3b-w8-14' },
    ],
  },
  {
    key: '3b-s2-pla', courseId: 'course-ei-3b', semesterId: 'S2',
    name: 'EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA', color: 'peach',
    slots: [
      { day: 'LUNES', slotId: '19-21', kind: 'gran_grupo', periodId: 'ei-3b-w8-14' },
      { day: 'MARTES', slotId: '17-19', kind: 'gran_grupo', periodId: 'ei-3b-w8-14' },
      { day: 'MIERCOLES', slotId: '19-21', kind: 'gran_grupo', periodId: 'ei-3b-w8-14' },
      { day: 'JUEVES', slotId: '15-17', kind: 'desdoblado', periodId: 'ei-3b-w8-14' },
      { day: 'JUEVES', slotId: '19-21', kind: 'desdoblado', periodId: 'ei-3b-w8-14' },
    ],
    secondarySlots: [
      { day: 'LUNES', slotId: '17-19', kind: 'gran_grupo', periodId: 'ei-3b-w15' },
      { day: 'MARTES', slotId: '15-17', kind: 'gran_grupo', periodId: 'ei-3b-w15' },
    ],
  },
  {
    key: '3b-s2-bie', courseId: 'course-ei-3b', semesterId: 'S2',
    name: 'BIENESTAR EMOCIONAL DEL DOCENTE EN EDUCACIÓN INFANTIL (MENCIÓN EDUCACIÓN EMOCIONAL)', color: 'lavender',
    isMention: true,
    slots: [
      { day: 'MARTES', slotId: '19-21', periodId: 'ei-3b-w8-14' },
      { day: 'JUEVES', slotId: '17-19', periodId: 'ei-3b-w8-14' },
    ],
    secondarySlots: [
      { day: 'MARTES', slotId: '17-19', periodId: 'ei-3b-w15' },
    ],
  },

  // ==================== 4ºA S2 (p. 17, Semana 1-8, 10-12 y 12-14) ====================
  {
    key: '4a-s2-ing-b2', courseId: 'course-ei-4a', semesterId: 'S2',
    name: 'COMPETENCIA COMUNICATIVA B2, PARA UN ENTORNO EDUCATIVO III (MENCIÓN INGLÉS)', color: 'ice',
    isMention: true, preferredRoomId: 'room-07', roomNote: '(Aula 0.7 y taller inglés)',
    slots: [
      { day: 'LUNES', slotId: '10-12', roomId: 'room-07' },
      { day: 'MARTES', slotId: '10-12', roomId: 'room-07' },
      { day: 'MIERCOLES', slotId: '10-12', roomId: 'room-07' },
      { day: 'JUEVES', slotId: '10-12', roomId: 'room-07' },
    ],
  },
  {
    key: '4a-s2-cre-exp', courseId: 'course-ei-4a', semesterId: 'S2',
    name: 'LA EXPERIMENTACIÓN PARA EL DESARROLLO DE LA CREATIVIDAD EN LAS CIENCIAS (MENCIÓN CREATIVIDAD)', color: 'peach',
    isMention: true, roomType: 'taller', preferredRoomId: 'room-exp', roomNote: '(Aula 0.6 y taller experimentales)',
    slots: [
      { day: 'LUNES', slotId: '10-12', roomId: 'room-exp' },
      { day: 'MIERCOLES', slotId: '10-12', roomId: 'room-exp' },
    ],
  },
  {
    key: '4a-s2-cre-pla', courseId: 'course-ei-4a', semesterId: 'S2',
    name: 'TALLER DE EXPRESIÓN PLÁSTICA Y VISUAL PARA EL DESARROLLO DE LA CREATIVIDAD (MENCIÓN CREATIVIDAD)', color: 'cream',
    isMention: true, roomType: 'taller', preferredRoomId: 'room-pla', roomNote: '(Aula 0.6 y taller plástica)',
    slots: [
      { day: 'MARTES', slotId: '10-12', roomId: 'room-pla' },
      { day: 'JUEVES', slotId: '10-12', roomId: 'room-pla' },
    ],
  },
  {
    key: '4a-s2-opt-voz', courseId: 'course-ei-4a', semesterId: 'S2',
    name: 'TALLER DE VOZ (OPTATIVA)', color: 'olive',
    isElective: true, preferredRoomId: 'room-06', roomNote: '(Aula 0.6)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-06' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-06' },
    ],
  },
  {
    key: '4a-s2-opt-lit', courseId: 'course-ei-4a', semesterId: 'S2',
    name: 'LITERATURA INFANTIL (OPTATIVA)', color: 'mint',
    isElective: true, preferredRoomId: 'room-07', roomNote: '(Aula 0.7 y taller lengua)',
    slots: [
      { day: 'LUNES', slotId: '12-14', roomId: 'room-07' },
      { day: 'MIERCOLES', slotId: '12-14', roomId: 'room-07' },
    ],
  },
  {
    key: '4a-s2-opt-lid', courseId: 'course-ei-4a', semesterId: 'S2',
    name: 'LIDERAZGO Y DIRECCIÓN DE CENTROS ESCOLARES (OPTATIVA)', color: 'sage',
    isElective: true, preferredRoomId: 'room-06', roomNote: '(Aula 0.6)',
    slots: [
      { day: 'MARTES', slotId: '12-14', roomId: 'room-06' },
      { day: 'JUEVES', slotId: '12-14', roomId: 'room-06' },
    ],
  },

  // ==================== 4ºB S2 (p. 18, Semana 1-8, 15-17 y 17-19) ====================
  {
    key: '4b-s2-opt-art', courseId: 'course-ei-4b', semesterId: 'S2',
    name: 'DISEÑO DE TALLERES DE EXPRESIÓN ARTÍSTICA EN EDUCACIÓN INFANTIL (OPTATIVA)', color: 'olive',
    isElective: true, preferredRoomId: 'room-06', roomNote: '(Aula 0.6 y taller plástica)',
    slots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-06' },
      { day: 'MIERCOLES', slotId: '15-17', roomId: 'room-06' },
    ],
  },
  {
    key: '4b-s2-opt-rel', courseId: 'course-ei-4b', semesterId: 'S2',
    name: 'PEDAGOGÍA Y DIDÁCTICA DE LA RELIGIÓN CATÓLICA (OPTATIVA)', color: 'mint',
    isElective: true, preferredRoomId: 'room-07', roomNote: '(Aula 0.7)',
    slots: [
      { day: 'LUNES', slotId: '15-17', roomId: 'room-07' },
      { day: 'MIERCOLES', slotId: '15-17', roomId: 'room-07' },
    ],
  },
  {
    key: '4b-s2-emo-fam', courseId: 'course-ei-4b', semesterId: 'S2',
    name: 'EL PAPEL DE LAS FAMILIAS EN EL DESARROLLO EMOCIONAL (MENCIÓN EDUCACIÓN EMOCIONAL)', color: 'sage',
    isMention: true, preferredRoomId: 'room-07', roomNote: '(Aula 0.7)',
    slots: [
      { day: 'MARTES', slotId: '15-17', roomId: 'room-07' },
      { day: 'JUEVES', slotId: '15-17', roomId: 'room-07' },
    ],
  },
  {
    key: '4b-s2-emo-ciu', courseId: 'course-ei-4b', semesterId: 'S2',
    name: 'CIUDADANÍA GLOBAL Y EDUCACIÓN PARA EL DESARROLLO (MENCIÓN EDUCACIÓN EMOCIONAL)', color: 'ice',
    isMention: true, preferredRoomId: 'room-07', roomNote: '(Aula 0.7)',
    slots: [
      { day: 'LUNES', slotId: '17-19', roomId: 'room-07' },
      { day: 'MIERCOLES', slotId: '17-19', roomId: 'room-07' },
    ],
  },
  {
    key: '4b-s2-inc-hab', courseId: 'course-ei-4b', semesterId: 'S2',
    name: 'HÁBITOS Y AUTONOMÍA EN EL ALUMNADO CON NECESIDADES EDUCATIVAS (MENCIÓN EDUCACIÓN INCLUSIVA)', color: 'peach',
    isMention: true, preferredRoomId: 'room-06', roomNote: '(Aula 0.6)',
    slots: [
      { day: 'LUNES', slotId: '17-19', roomId: 'room-06' },
      { day: 'MIERCOLES', slotId: '17-19', roomId: 'room-06' },
    ],
  },
  {
    key: '4b-s2-emo-neu', courseId: 'course-ei-4b', semesterId: 'S2',
    name: 'NEUROEDUCACIÓN E INTELIGENCIAS MÚLTIPLES (MENCIÓN EDUCACIÓN EMOCIONAL)', color: 'mint',
    isMention: true, preferredRoomId: 'room-07', roomNote: '(Aula 0.7)',
    slots: [
      { day: 'MARTES', slotId: '17-19', roomId: 'room-07' },
      { day: 'JUEVES', slotId: '17-19', roomId: 'room-07' },
    ],
  },
  {
    key: '4b-s2-inc-fam', courseId: 'course-ei-4b', semesterId: 'S2',
    name: 'FAMILIA Y DIFICULTADES DE APRENDIZAJE (MENCIÓN EDUCACIÓN INCLUSIVA)', color: 'cream',
    isMention: true, preferredRoomId: 'room-06', roomNote: '(Aula 0.6)',
    slots: [
      { day: 'MARTES', slotId: '17-19', roomId: 'room-06' },
      { day: 'JUEVES', slotId: '17-19', roomId: 'room-06' },
    ],
  },
];

function buildInfantilData(): {
  subjects: Subject[];
  sessions: ScheduledSession[];
} {
  const courseMap = new Map(infantilCourses.map((c) => [c.id, c]));
  const subjects: Subject[] = [];
  const sessions: ScheduledSession[] = [];

  let sesCounter = 1;
  for (const spec of RAW_SPECS) {
    const course = courseMap.get(spec.courseId);
    if (!course) continue;
    const defaultRoom = course.semesters[spec.semesterId].defaultRoomId;

    const granCount = spec.slots.filter((s) => s.kind === 'gran_grupo').length;
    const desdCount = spec.slots.filter((s) => s.kind === 'desdoblado').length;
    const hasDesdoble = desdCount > 0;
    const subId = `sub-ei-${spec.key}`;

    subjects.push({
      id: subId,
      degreeId: 'deg-edinf',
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

    for (const sl of spec.slots) {
      sessions.push({
        id: `ses-ei-${sesCounter++}`,
        degreeId: 'deg-edinf',
        courseId: spec.courseId,
        semesterId: spec.semesterId,
        subjectId: subId,
        day: sl.day,
        slotId: sl.slotId,
        roomId: sl.roomId ?? spec.preferredRoomId ?? defaultRoom,
        professorId: '',
        kind: sl.kind ?? 'normal',
        periodId: sl.periodId,
      });
    }
    if (spec.secondarySlots) {
      for (const sl of spec.secondarySlots) {
        sessions.push({
          id: `ses-ei-${sesCounter++}`,
          degreeId: 'deg-edinf',
          courseId: spec.courseId,
          semesterId: spec.semesterId,
          subjectId: subId,
          day: sl.day,
          slotId: sl.slotId,
          roomId: sl.roomId ?? spec.preferredRoomId ?? defaultRoom,
          professorId: '',
          kind: sl.kind ?? 'normal',
          periodId: sl.periodId,
        });
      }
    }
  }

  return { subjects, sessions };
}

const built = buildInfantilData();
export const infantilSubjects: Subject[] = built.subjects;
export const infantilSessions: ScheduledSession[] = built.sessions;
