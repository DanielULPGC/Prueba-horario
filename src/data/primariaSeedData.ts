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

export const primariaRooms: Room[] = [
  {
    id: 'room-11',
    name: 'AULA 1.1',
    shortName: 'AULA 1.1',
    building: 'Edificio FCEDU',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-12',
    name: 'AULA 1.2',
    shortName: 'AULA 1.2',
    building: 'Edificio FCEDU',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-21',
    name: 'AULA 2.1',
    shortName: 'AULA 2.1',
    building: 'Edificio FCEDU',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-22',
    name: 'AULA 2.2',
    shortName: 'AULA 2.2',
    building: 'Edificio FCEDU',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-31',
    name: 'AULA 3.1',
    shortName: 'AULA 3.1',
    building: 'Edificio FCEDU',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-32',
    name: 'AULA 3.2',
    shortName: 'AULA 3.2',
    building: 'Edificio FCEDU',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-33',
    name: 'AULA 3.3',
    shortName: 'AULA 3.3',
    building: 'Edificio FCEDU',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-04',
    name: 'AULA 0.4',
    shortName: 'AULA 0.4',
    building: 'Edificio FCEDU',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-a14',
    name: 'AULA A14',
    shortName: 'AULA A14',
    building: 'Aulario del Obelisco',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-a17',
    name: 'AULA A17',
    shortName: 'AULA A17',
    building: 'Aulario del Obelisco',
    type: 'ordinaria',
    capacity: 0,
  },
  {
    id: 'room-inf2',
    name: 'Aula Informática 2',
    shortName: 'Aula Informática 2',
    building: 'Edificio FCEDU',
    type: 'informatica',
    capacity: 0,
  },
  {
    id: 'room-mus',
    name: 'Aula de música',
    shortName: 'Aula de música',
    building: 'Edificio FCEDU',
    type: 'taller',
    capacity: 0,
  },
  {
    id: 'room-ef',
    name: 'Aula taller de Educación Física',
    shortName: 'Aula taller EF',
    building: 'Edificio FCEDU',
    type: 'taller',
    capacity: 0,
  },
  {
    id: 'room-mat',
    name: 'Aula taller de matemáticas',
    shortName: 'Taller matemáticas',
    building: 'Edificio FCEDU',
    type: 'taller',
    capacity: 0,
  },
  {
    id: 'room-pla',
    name: 'Aula taller de plástica',
    shortName: 'Taller plástica',
    building: 'Edificio FCEDU',
    type: 'taller',
    capacity: 0,
  },
];

export const primariaProfessors: Professor[] = [];

/** 3.º de Primaria, 2.º semestre: el horario oficial publica una tabla para las semanas 8-13 y otra para las semanas 14-15. */
function thirdYearPeriods(prefix: string, slotIds: string[], optativas: string) {
  return [
    { id: `${prefix}-s2-w813`, weeksLabel: 'SEMANA 8-13', weeksSubLabel: '(del 29 de marzo al 7 de mayo)', startWeek: 8, endWeek: 13, days: [...DAYS_LJ], slotIds: [...slotIds] },
    { id: `${prefix}-s2-w1415`, weeksLabel: 'SEMANA 14-15', weeksSubLabel: '(del 10 al 21 de mayo)', startWeek: 14, endWeek: 15, days: [...DAYS_LJ], slotIds: [...slotIds], footnote: `Las asignaturas optativas finalizan el ${optativas} de mayo.` },
  ];
}

export const primariaCourses: CourseGroup[] = [
  // ============ PRIMERO ============
  {
    id: 'course-ep-1c',
    degreeId: 'deg-edpri',
    yearNumber: 1,
    groupCode: 'C',
    label: 'PRIMERO C',
    fullTitle: '1ºC EDUCACIÓN PRIMARIA',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-11',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-11',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 1 de febrero al 21 de mayo)',
        footnote:
          'Los desdobles comienzan el 8 de marzo y finalizan el 21 de mayo. En el periodo que no hay desdobles la asignatura se impartirá los lunes y miércoles de 8 a 10.',
      },
    },
  },
  {
    id: 'course-ep-1d',
    degreeId: 'deg-edpri',
    yearNumber: 1,
    groupCode: 'D',
    label: 'PRIMERO D',
    fullTitle: '1ºD EDUCACIÓN PRIMARIA',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-12',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-12',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 1 de febrero al 21 de mayo)',
        footnote:
          'Los desdobles comienzan el 8 de marzo y finalizan el 21 de mayo. En el periodo que no hay desdobles la asignatura se impartirá los lunes de 12 a 14 y los miércoles de 8 a 10.',
      },
    },
  },
  {
    id: 'course-ep-1e',
    degreeId: 'deg-edpri',
    yearNumber: 1,
    groupCode: 'E',
    label: 'PRIMERO E',
    fullTitle: '1ºE EDUCACIÓN PRIMARIA',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-21',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-21',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 1 de febrero al 21 de mayo)',
        footnote:
          'Los desdobles comienzan el 8 de marzo y finalizan el 21 de mayo. En el periodo que no hay desdobles la asignatura se impartirá los lunes de 19 a 21 y los miércoles de 15 a 17.',
      },
    },
  },
  {
    id: 'course-ep-1f',
    degreeId: 'deg-edpri',
    yearNumber: 1,
    groupCode: 'F',
    label: 'PRIMERO F',
    fullTitle: '1ºF EDUCACIÓN PRIMARIA',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-25',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-25',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 1 de febrero al 21 de mayo)',
        footnote:
          'Los desdobles comienzan el 8 de marzo y finalizan el 21 de mayo. En el periodo que no hay desdobles la asignatura se impartirá los martes de 17 a 19 y los jueves de 15 a 17.',
      },
    },
  },

  // ============ SEGUNDO ============
  {
    id: 'course-ep-2c',
    degreeId: 'deg-edpri',
    yearNumber: 2,
    groupCode: 'C',
    label: 'SEGUNDO C',
    fullTitle: '2ºC EDUCACIÓN PRIMARIA',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-31',
        weeksLabel: 'SEMANA 1-10',
        weeksSubLabel: '(del 9 de septiembre al 13 de noviembre)',
        postTableNote: 'Semana 11-15: Prácticum I (del 16 de noviembre al 21 de diciembre)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-31',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 1 de febrero al 21 de mayo)',
        footnote:
          'Desdobles de EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA comienzan la semana 29 de marzo y finalizan el 21 de mayo. Antes y después del período de desdobles el horario de la asignatura se impartirá los martes y jueves 12 a 14.',
      },
    },
  },
  {
    id: 'course-ep-2d',
    degreeId: 'deg-edpri',
    yearNumber: 2,
    groupCode: 'D',
    label: 'SEGUNDO D',
    fullTitle: '2ºD EDUCACIÓN PRIMARIA',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-32',
        weeksLabel: 'SEMANA 1-10',
        weeksSubLabel: '(del 9 de septiembre al 13 de noviembre)',
        postTableNote: 'Semana 11-15: Prácticum I (del 16 de noviembre al 21 de diciembre)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-32',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 1 de febrero al 21 de mayo)',
        footnote:
          'Desdobles de EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA comienzan la semana 29 de marzo y finalizan el 21 de mayo. Antes y después del período de desdobles el horario de la asignatura se impartirá los lunes de 10 a 12 y miércoles de 8 a 10.',
      },
    },
  },
  {
    id: 'course-ep-2e',
    degreeId: 'deg-edpri',
    yearNumber: 2,
    groupCode: 'E',
    label: 'SEGUNDO E',
    fullTitle: '2ºE EDUCACIÓN PRIMARIA',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-31',
        weeksLabel: 'SEMANA 1-10',
        weeksSubLabel: '(del 9 de septiembre al 13 de noviembre)',
        postTableNote: 'Semana 11-15: Prácticum I (del 16 de noviembre al 21 de diciembre)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-31',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 1 de febrero al 21 de mayo)',
        footnote:
          'Desdobles de EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA comienzan la semana 29 de marzo y finalizan el 21 de mayo. Antes y después del período de desdobles el horario de la asignatura se impartirá los martes y jueves de 15 a 17.',
      },
    },
  },
  {
    id: 'course-ep-2f',
    degreeId: 'deg-edpri',
    yearNumber: 2,
    groupCode: 'F',
    label: 'SEGUNDO F',
    fullTitle: '2ºF EDUCACIÓN PRIMARIA',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-32',
        weeksLabel: 'SEMANA 1-10',
        weeksSubLabel: '(del 9 de septiembre al 13 de noviembre)',
        postTableNote: 'Semana 11-15: Prácticum I (del 16 de noviembre al 21 de diciembre)',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-32',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 1 de febrero al 21 de mayo)',
        footnote:
          'Desdobles de EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA comienzan la semana 29 de marzo y finalizan el 21 de mayo. Antes y después del período de desdobles el horario de la asignatura se impartirá los lunes y miércoles de 15 a 17.',
      },
    },
  },

  // ============ TERCERO ============
  {
    id: 'course-ep-3c',
    degreeId: 'deg-edpri',
    yearNumber: 3,
    groupCode: 'C',
    label: 'TERCERO C (MENCIÓN EDUCACIÓN FÍSICA)',
    fullTitle: '3ºC EDUCACIÓN PRIMARIA',
    subtitle: 'MENCIÓN EDUCACIÓN FÍSICA',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LV,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-21',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
        footnote:
          '*DESDOBLE Ciencias Sociales I (Geografía): 21 sept–27 nov (sin desdoble: L y X 8-10). *DESDOBLE Educación Visual y Plástica: 14 sept–6 nov (sin desdoble: L 10-12 y X 12-14). Las menciones Ejercicio Físico y Salud y Acondicionamiento Físico Escolar finalizan el 28 de octubre.',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-21',
        weeksLabel: 'SEMANA 8-15',
        weeksSubLabel: '(del 29 de marzo al 21 de mayo)',
        weekPeriods: thirdYearPeriods('ep-3c', MORNING_SLOTS, '17 (lunes y miércoles) y el 18 (martes y jueves)'),
        headerNote: 'Semana 1-7: Prácticum II (Del 1 de febrero al 19 de marzo)',
        footnote:
          '*DESDOBLE Didáctica de las Ciencias de la Naturaleza: del 5 al 23 de abril (antes y después en gran grupo de L a J). Optativas finalizan el 17/18 de mayo.',
      },
    },
  },
  {
    id: 'course-ep-3d',
    degreeId: 'deg-edpri',
    yearNumber: 3,
    groupCode: 'D',
    label: 'TERCERO D (MENCIÓN EDUCACIÓN EMOCIONAL)',
    fullTitle: '3ºD EDUCACIÓN PRIMARIA',
    subtitle: 'MENCIÓN EDUCACIÓN EMOCIONAL Y SOCIAL',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LV,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-04',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
        footnote:
          '*DESDOBLE Ciencias Sociales I (Geografía): 21 sept–27 nov (sin desdoble: L y J 8-10). *DESDOBLE Educación Visual y Plástica: 14 sept–6 nov (sin desdoble: M 12-14 y X 8-10). Las menciones Aulas y Escuelas Interculturales y Educación para la Igualdad de Géneros finalizan el 29 de octubre.',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-04',
        weeksLabel: 'SEMANA 8-15',
        weeksSubLabel: '(del 29 de marzo al 21 de mayo)',
        weekPeriods: thirdYearPeriods('ep-3d', MORNING_SLOTS, '17 (lunes y miércoles) y el 18 (martes y jueves)'),
        headerNote: 'Semana 1-7: Prácticum II (Del 1 de febrero al 19 de marzo)',
        footnote:
          '*DESDOBLE Didáctica de las Ciencias de la Naturaleza: del 5 al 23 de abril (antes y después en gran grupo de L a J). Optativas finalizan el 17/18 de mayo.',
      },
    },
  },
  {
    id: 'course-ep-3e',
    degreeId: 'deg-edpri',
    yearNumber: 3,
    groupCode: 'E',
    label: 'TERCERO E (MENCIÓN EDUCACIÓN MUSICAL Y LENGUA EXTRANJERA: INGLÉS)',
    fullTitle: '3ºE EDUCACIÓN PRIMARIA',
    subtitle: 'MENCIÓN EDUCACIÓN MUSICAL / MENCIÓN LENGUA EXTRANJERA: INGLÉS',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LV,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a12',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
        footnote:
          '*DESDOBLE Ciencias Sociales I: 21 sept–27 nov (sin desdoble: L y X 12-14). *DESDOBLE Educación Visual y Plástica: 14 sept–6 nov (sin desdoble: L y X 8-10). Menciones Inglés (Fonética e Intro. Currículo) y Musical (Formación Vocal y Tecnología) finalizan el 29 de octubre.',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a12',
        weeksLabel: 'SEMANA 8-15',
        weeksSubLabel: '(del 29 de marzo al 21 de mayo)',
        weekPeriods: thirdYearPeriods('ep-3e', MORNING_SLOTS, '17 (lunes y miércoles) y el 18 (martes y jueves)'),
        headerNote: 'Semana 1-7: Prácticum II (Del 1 de febrero al 19 de marzo)',
        footnote:
          '*DESDOBLE Didáctica de las Ciencias de la Naturaleza: del 5 al 23 de abril (antes y después en gran grupo de L a J). Optativas finalizan el 17/18 de mayo.',
      },
    },
  },
  {
    id: 'course-ep-3f',
    degreeId: 'deg-edpri',
    yearNumber: 3,
    groupCode: 'F',
    label: 'TERCERO F (MENCIÓN EDUCACIÓN INCLUSIVA)',
    fullTitle: '3ºF EDUCACIÓN PRIMARIA',
    subtitle: 'MENCIÓN EDUCACIÓN INCLUSIVA',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-11',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
        footnote:
          '*DESDOBLE Ciencias Sociales I (Geografía): 21 sept–27 nov (sin desdoble: L y J 15-17). *DESDOBLE Educación Visual y Plástica: 18 sept–9 nov (sin desdoble: M 19-21 y J 15-17).',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: ['12-14', '15-17', '17-19'],
        defaultRoomId: 'room-11',
        weeksLabel: 'SEMANA 8-15',
        weeksSubLabel: '(del 29 de marzo al 21 de mayo)',
        weekPeriods: thirdYearPeriods('ep-3f', ['12-14', '15-17', '17-19'], '18 (lunes y miércoles) y el 19 (martes y jueves)'),
        headerNote:
          'Semana 1-7: Prácticum II (Del 1 de febrero al 19 de marzo) · Optativas en turno de mañana (12-14) y troncales de tarde (15-19)',
        footnote:
          '*DESDOBLE Didáctica de las Ciencias de la Naturaleza: del 5 al 23 de abril. Optativas (turno de mañana 12-14) finalizan el 18/19 de mayo.',
      },
    },
  },

  // ============ CUARTO ============
  {
    id: 'course-ep-4c',
    degreeId: 'deg-edpri',
    yearNumber: 4,
    groupCode: 'C',
    label: 'CUARTO C (MENCIÓN EDUCACIÓN FÍSICA)',
    fullTitle: '4ºC EDUCACIÓN PRIMARIA',
    subtitle: 'MENCIÓN EDUCACIÓN FÍSICA',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a17',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
        footnote:
          'El DESDOBLE de DIDÁCTICA DE LA FÍSICA, DE LA QUÍMICA, DE LA GEOLOGÍA Y DE LA EDUCACIÓN AMBIENTAL se realizará del 2 al 27 de noviembre. Antes y después de los desdobles la asignatura se imparte los lunes de 8 a 10 y los miércoles de 12 a 14.',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a17',
        weeksLabel: 'SEMANA 1-8',
        weeksSubLabel: '(Desde el 1 de febrero hasta el 1 de abril)',
        postTableNote: 'Semana 10-15: Prácticum III (Del 12 de abril al 21 de mayo)',
      },
    },
  },
  {
    id: 'course-ep-4d',
    degreeId: 'deg-edpri',
    yearNumber: 4,
    groupCode: 'D',
    label: 'CUARTO D (MENCIÓN EDUCACIÓN EMOCIONAL)',
    fullTitle: '4ºD EDUCACIÓN PRIMARIA',
    subtitle: 'MENCIÓN EDUCACIÓN EMOCIONAL Y SOCIAL',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a14',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
        footnote:
          'El DESDOBLE de DIDÁCTICA DE LA FÍSICA, DE LA QUÍMICA, DE LA GEOLOGÍA Y DE LA EDUCACIÓN AMBIENTAL se realizará del 2 al 27 de noviembre. Antes y después de los desdobles la asignatura se imparte los martes de 10 a 12 y los jueves de 8 a 10.',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-a14',
        weeksLabel: 'SEMANA 1-8',
        weeksSubLabel: '(Desde el 1 de febrero hasta el 1 de abril)',
        postTableNote: 'Semana 10-15: Prácticum III (Del 12 de abril al 21 de mayo)',
      },
    },
  },
  {
    id: 'course-ep-4e',
    degreeId: 'deg-edpri',
    yearNumber: 4,
    groupCode: 'E',
    label: 'CUARTO E (MENCIÓN EDUCACIÓN MUSICAL Y LENGUA EXTRANJERA: INGLÉS)',
    fullTitle: '4ºE EDUCACIÓN PRIMARIA',
    subtitle: 'MENCIÓN EDUCACIÓN MUSICAL / MENCIÓN LENGUA EXTRANJERA: INGLÉS',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-22',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
        footnote:
          'El DESDOBLE de DIDÁCTICA DE LA FÍSICA, DE LA QUÍMICA, DE LA GEOLOGÍA Y DE LA EDUCACIÓN AMBIENTAL se realizará del 2 al 27 de noviembre. Antes y después de los desdobles la asignatura se imparte los lunes y miércoles de 10 a 12.',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: MORNING_SLOTS,
        defaultRoomId: 'room-22',
        weeksLabel: 'SEMANA 1-8',
        weeksSubLabel: '(Desde el 1 de febrero hasta el 1 de abril)',
        postTableNote: 'Semana 10-15: Prácticum III (Del 12 de abril al 21 de mayo)',
      },
    },
  },
  {
    id: 'course-ep-4f',
    degreeId: 'deg-edpri',
    yearNumber: 4,
    groupCode: 'F',
    label: 'CUARTO F (MENCIÓN EDUCACIÓN INCLUSIVA)',
    fullTitle: '4ºF EDUCACIÓN PRIMARIA',
    subtitle: 'MENCIÓN EDUCACIÓN INCLUSIVA',
    semesters: {
      S1: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: AFTERNOON_SLOTS,
        defaultRoomId: 'room-12',
        weeksLabel: 'SEMANA 1-15',
        weeksSubLabel: '(del 9 de septiembre al 22 de diciembre)',
        footnote:
          'El DESDOBLE de DIDÁCTICA DE LA FÍSICA, DE LA QUÍMICA, DE LA GEOLOGÍA Y DE LA EDUCACIÓN AMBIENTAL se realizará del 2 al 27 de noviembre. Antes y después de los desdobles la asignatura se imparte los lunes de 15 a 17 y miércoles de 17 a 19.',
      },
      S2: {
        enabled: true,
        days: DAYS_LJ,
        slotIds: ['12-14', '15-17'],
        defaultRoomId: 'room-12',
        weeksLabel: 'SEMANA 1-8',
        weeksSubLabel: '(Desde el 1 de febrero hasta el 1 de abril)',
        headerNote: 'Optativas en turno de mañana (12-14) y Mención en turno de tarde (15-17)',
        postTableNote: 'Semana 10-15: Prácticum III (Del 12 de abril al 21 de mayo)',
      },
    },
  },
];

// Compact builder to keep all 32 course-semester timetables exact and maintainable
interface SlotSpec {
  day: DayId;
  slot: string;
  kind?: SessionKind;
  roomId?: string;
}

interface SubSpec {
  id: string;
  courseId: string;
  sem: SemesterId;
  name: string;
  color: SubjectColorKey;
  prof: string;
  roomId: string;
  reqType?: Subject['requiredRoomType'];
  preferredRoomId?: string;
  desdobladoRoomId?: string;
  isElective?: boolean;
  isMention?: boolean;
  sharedOfferKey?: string;
  hasDesdoble?: boolean;
  gran?: number;
  desd?: number;
  roomNote?: string;
  slots: SlotSpec[];
}

function buildPrimariaData(): { subjects: Subject[]; sessions: ScheduledSession[] } {
  const specs: SubSpec[] = [
    // ==================== 1º PRIMARIA S1 ====================
    // 1ºC S1 (AULA 1.1)
    {
      id: 'sub-ep1c-s1-ing', courseId: 'course-ep-1c', sem: 'S1',
      name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO I',
      color: 'ice', prof: 'prof-ep-ing1', roomId: 'room-11',
      slots: [{ day: 'LUNES', slot: '8-10' }, { day: 'MIERCOLES', slot: '12-14' }],
    },
    {
      id: 'sub-ep1c-s1-org', courseId: 'course-ep-1c', sem: 'S1',
      name: 'ORGANIZACIÓN DE CENTROS EDUCATIVOS',
      color: 'peach', prof: 'prof-ep-org1', roomId: 'room-11',
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep1c-s1-pdes', courseId: 'course-ep-1c', sem: 'S1',
      name: 'PSICOLOGÍA DEL DESARROLLO EN EDAD ESCOLAR',
      color: 'mint', prof: 'prof-ep-psi1', roomId: 'room-11',
      slots: [{ day: 'LUNES', slot: '12-14' }, { day: 'MIERCOLES', slot: '8-10' }],
    },
    {
      id: 'sub-ep1c-s1-pedu', courseId: 'course-ep-1c', sem: 'S1',
      name: 'PSICOLOGÍA DE LA EDUCACIÓN',
      color: 'cream', prof: 'prof-ep-psi2', roomId: 'room-11',
      slots: [{ day: 'MARTES', slot: '8-10' }, { day: 'JUEVES', slot: '8-10' }],
    },
    {
      id: 'sub-ep1c-s1-tec', courseId: 'course-ep-1c', sem: 'S1',
      name: 'TÉCNICAS DE COMUNICACIÓN EN LOS PROCESOS EDUCATIVOS',
      color: 'lavender', prof: 'prof-ep-com1', roomId: 'room-11',
      slots: [{ day: 'MARTES', slot: '10-12' }, { day: 'JUEVES', slot: '10-12' }],
    },

    // 1ºD S1 (AULA 1.2)
    {
      id: 'sub-ep1d-s1-pdes', courseId: 'course-ep-1d', sem: 'S1',
      name: 'PSICOLOGÍA DEL DESARROLLO EN EDAD ESCOLAR',
      color: 'mint', prof: 'prof-ep-psi2', roomId: 'room-12',
      slots: [{ day: 'LUNES', slot: '8-10' }, { day: 'MIERCOLES', slot: '8-10' }],
    },
    {
      id: 'sub-ep1d-s1-tec', courseId: 'course-ep-1d', sem: 'S1',
      name: 'TÉCNICAS DE COMUNICACIÓN EN LOS PROCESOS EDUCATIVOS',
      color: 'lavender', prof: 'prof-ep-com2', roomId: 'room-12',
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep1d-s1-org', courseId: 'course-ep-1d', sem: 'S1',
      name: 'ORGANIZACIÓN DE CENTROS EDUCATIVOS',
      color: 'peach', prof: 'prof-ep-org1', roomId: 'room-12',
      slots: [{ day: 'LUNES', slot: '12-14' }, { day: 'MIERCOLES', slot: '12-14' }],
    },
    {
      id: 'sub-ep1d-s1-ing', courseId: 'course-ep-1d', sem: 'S1',
      name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO I',
      color: 'ice', prof: 'prof-ep-ing1', roomId: 'room-12',
      slots: [{ day: 'MARTES', slot: '8-10' }, { day: 'JUEVES', slot: '8-10' }],
    },
    {
      id: 'sub-ep1d-s1-pedu', courseId: 'course-ep-1d', sem: 'S1',
      name: 'PSICOLOGÍA DE LA EDUCACIÓN',
      color: 'cream', prof: 'prof-ep-psi1', roomId: 'room-12',
      slots: [{ day: 'MARTES', slot: '10-12' }, { day: 'JUEVES', slot: '10-12' }],
    },

    // 1ºE S1 (AULA 2.1 - tarde)
    {
      id: 'sub-ep1e-s1-tec', courseId: 'course-ep-1e', sem: 'S1',
      name: 'TÉCNICAS DE COMUNICACIÓN EN LOS PROCESOS EDUCATIVOS',
      color: 'lavender', prof: 'prof-ep-com1', roomId: 'room-21',
      slots: [{ day: 'LUNES', slot: '15-17' }, { day: 'MIERCOLES', slot: '17-19' }],
    },
    {
      id: 'sub-ep1e-s1-ing', courseId: 'course-ep-1e', sem: 'S1',
      name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO I',
      color: 'ice', prof: 'prof-ep-ing1', roomId: 'room-21',
      slots: [{ day: 'LUNES', slot: '17-19' }, { day: 'MIERCOLES', slot: '15-17' }],
    },
    {
      id: 'sub-ep1e-s1-org', courseId: 'course-ep-1e', sem: 'S1',
      name: 'ORGANIZACIÓN DE CENTROS EDUCATIVOS',
      color: 'peach', prof: 'prof-ep-org1', roomId: 'room-21',
      slots: [{ day: 'LUNES', slot: '19-21' }, { day: 'MIERCOLES', slot: '19-21' }],
    },
    {
      id: 'sub-ep1e-s1-pdes', courseId: 'course-ep-1e', sem: 'S1',
      name: 'PSICOLOGÍA DEL DESARROLLO EN EDAD ESCOLAR',
      color: 'mint', prof: 'prof-ep-psi1', roomId: 'room-21',
      slots: [{ day: 'MARTES', slot: '15-17' }, { day: 'JUEVES', slot: '17-19' }],
    },
    {
      id: 'sub-ep1e-s1-pedu', courseId: 'course-ep-1e', sem: 'S1',
      name: 'PSICOLOGÍA DE LA EDUCACIÓN',
      color: 'cream', prof: 'prof-ep-psi2', roomId: 'room-21',
      slots: [{ day: 'MARTES', slot: '17-19' }, { day: 'JUEVES', slot: '15-17' }],
    },

    // 1ºF S1 (AULA 2.5 - tarde)
    {
      id: 'sub-ep1f-s1-pdes', courseId: 'course-ep-1f', sem: 'S1',
      name: 'PSICOLOGÍA DEL DESARROLLO EN EDAD ESCOLAR',
      color: 'mint', prof: 'prof-ep-psi2', roomId: 'room-25',
      slots: [{ day: 'LUNES', slot: '15-17' }, { day: 'JUEVES', slot: '15-17' }],
    },
    {
      id: 'sub-ep1f-s1-org', courseId: 'course-ep-1f', sem: 'S1',
      name: 'ORGANIZACIÓN DE CENTROS EDUCATIVOS',
      color: 'peach', prof: 'prof-ep-org1', roomId: 'room-25',
      slots: [{ day: 'LUNES', slot: '17-19' }, { day: 'MIERCOLES', slot: '17-19' }],
    },
    {
      id: 'sub-ep1f-s1-ing', courseId: 'course-ep-1f', sem: 'S1',
      name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO I',
      color: 'ice', prof: 'prof-ep-ing2', roomId: 'room-25',
      slots: [{ day: 'LUNES', slot: '19-21' }, { day: 'MIERCOLES', slot: '19-21' }],
    },
    {
      id: 'sub-ep1f-s1-pedu', courseId: 'course-ep-1f', sem: 'S1',
      name: 'PSICOLOGÍA DE LA EDUCACIÓN',
      color: 'cream', prof: 'prof-ep-psi1', roomId: 'room-25',
      slots: [{ day: 'MARTES', slot: '17-19' }, { day: 'JUEVES', slot: '17-19' }],
    },
    {
      id: 'sub-ep1f-s1-tec', courseId: 'course-ep-1f', sem: 'S1',
      name: 'TÉCNICAS DE COMUNICACIÓN EN LOS PROCESOS EDUCATIVOS',
      color: 'lavender', prof: 'prof-ep-com2', roomId: 'room-25',
      slots: [{ day: 'MARTES', slot: '19-21' }, { day: 'MIERCOLES', slot: '15-17' }],
    },

    // ==================== 2º PRIMARIA S1 (SEMANA 1-10) ====================
    // 2ºC S1 (AULA 3.1)
    {
      id: 'sub-ep2c-s1-ef', courseId: 'course-ep-2c', sem: 'S1',
      name: 'EDUCACIÓN FÍSICA',
      color: 'peach', prof: 'prof-ep-ef1', roomId: 'room-31',
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MARTES', slot: '12-14' }, { day: 'MIERCOLES', slot: '12-14' }],
    },
    {
      id: 'sub-ep2c-s1-mag', courseId: 'course-ep-2c', sem: 'S1',
      name: 'DIDÁCTICA DE LAS MAGNITUDES Y DE LA GEOMETRÍA',
      color: 'cream', prof: 'prof-ep-mat1', roomId: 'room-31',
      slots: [{ day: 'LUNES', slot: '12-14' }, { day: 'MIERCOLES', slot: '10-12' }, { day: 'JUEVES', slot: '12-14' }],
    },
    {
      id: 'sub-ep2c-s1-ing', courseId: 'course-ep-2c', sem: 'S1',
      name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO II',
      color: 'ice', prof: 'prof-ep-ing2', roomId: 'room-31',
      slots: [{ day: 'MARTES', slot: '10-12' }, { day: 'MIERCOLES', slot: '8-10' }, { day: 'JUEVES', slot: '10-12' }],
    },

    // 2ºD S1 (AULA 3.2)
    {
      id: 'sub-ep2d-s1-ing', courseId: 'course-ep-2d', sem: 'S1',
      name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO II',
      color: 'ice', prof: 'prof-ep-ing2', roomId: 'room-32',
      slots: [{ day: 'LUNES', slot: '8-10' }, { day: 'MARTES', slot: '8-10' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep2d-s1-mag', courseId: 'course-ep-2d', sem: 'S1',
      name: 'DIDÁCTICA DE LAS MAGNITUDES Y DE LA GEOMETRÍA',
      color: 'cream', prof: 'prof-ep-mat2', roomId: 'room-32',
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '8-10' }, { day: 'JUEVES', slot: '8-10' }],
    },
    {
      id: 'sub-ep2d-s1-ef', courseId: 'course-ep-2d', sem: 'S1',
      name: 'EDUCACIÓN FÍSICA',
      color: 'peach', prof: 'prof-ep-ef2', roomId: 'room-32',
      slots: [{ day: 'LUNES', slot: '12-14' }, { day: 'MARTES', slot: '10-12' }, { day: 'JUEVES', slot: '10-12' }],
    },

    // 2ºE S1 (AULA 3.1 - tarde)
    {
      id: 'sub-ep2e-s1-ef', courseId: 'course-ep-2e', sem: 'S1',
      name: 'EDUCACIÓN FÍSICA',
      color: 'peach', prof: 'prof-ep-ef1', roomId: 'room-31',
      slots: [{ day: 'LUNES', slot: '15-17' }, { day: 'MARTES', slot: '17-19' }, { day: 'MIERCOLES', slot: '15-17' }],
    },
    {
      id: 'sub-ep2e-s1-ing', courseId: 'course-ep-2e', sem: 'S1',
      name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO II',
      color: 'ice', prof: 'prof-ep-ing2', roomId: 'room-31',
      slots: [{ day: 'LUNES', slot: '17-19' }, { day: 'MARTES', slot: '15-17' }, { day: 'JUEVES', slot: '15-17' }],
    },
    {
      id: 'sub-ep2e-s1-mag', courseId: 'course-ep-2e', sem: 'S1',
      name: 'DIDÁCTICA DE LAS MAGNITUDES Y DE LA GEOMETRÍA',
      color: 'cream', prof: 'prof-ep-mat1', roomId: 'room-31',
      slots: [{ day: 'LUNES', slot: '19-21' }, { day: 'MIERCOLES', slot: '17-19' }, { day: 'JUEVES', slot: '17-19' }],
    },

    // 2ºF S1 (AULA 3.2 - tarde)
    {
      id: 'sub-ep2f-s1-ef', courseId: 'course-ep-2f', sem: 'S1',
      name: 'EDUCACIÓN FÍSICA',
      color: 'peach', prof: 'prof-ep-ef2', roomId: 'room-32',
      slots: [{ day: 'LUNES', slot: '15-17' }, { day: 'MARTES', slot: '15-17' }, { day: 'JUEVES', slot: '17-19' }],
    },
    {
      id: 'sub-ep2f-s1-mag', courseId: 'course-ep-2f', sem: 'S1',
      name: 'DIDÁCTICA DE LAS MAGNITUDES Y DE LA GEOMETRÍA',
      color: 'cream', prof: 'prof-ep-mat2', roomId: 'room-32',
      slots: [{ day: 'LUNES', slot: '17-19' }, { day: 'MIERCOLES', slot: '15-17' }, { day: 'JUEVES', slot: '15-17' }],
    },
    {
      id: 'sub-ep2f-s1-ing', courseId: 'course-ep-2f', sem: 'S1',
      name: 'COMUNICACIÓN ORAL Y ESCRITA, INGLÉS B1, PARA UN CONTEXTO EDUCATIVO II',
      color: 'ice', prof: 'prof-ep-ing1', roomId: 'room-32',
      slots: [{ day: 'LUNES', slot: '19-21' }, { day: 'MARTES', slot: '17-19' }, { day: 'MIERCOLES', slot: '17-19' }],
    },

    // ==================== 3º PRIMARIA S1 ====================
    // 3ºC S1 (AULA 2.1 - Mención Educación Física, L-V)
    {
      id: 'sub-ep3c-s1-cs1', courseId: 'course-ep-3c', sem: 'S1',
      name: 'ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES I (GEOGRAFÍA)',
      color: 'ice', prof: 'prof-ep-cs1', roomId: 'room-21', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '8-10', kind: 'gran_grupo' },
        { day: 'MARTES', slot: '12-14', kind: 'desdoblado' },
        { day: 'MIERCOLES', slot: '8-10', kind: 'desdoblado' },
      ],
    },
    {
      id: 'sub-ep3c-s1-vis', courseId: 'course-ep-3c', sem: 'S1',
      name: 'EDUCACIÓN VISUAL Y PLÁSTICA COMO INSTRUMENTO DE APRENDIZAJE',
      color: 'peach', prof: 'prof-ep-pla1', roomId: 'room-21', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '10-12', kind: 'gran_grupo' },
        { day: 'MIERCOLES', slot: '12-14', kind: 'desdoblado' },
        { day: 'JUEVES', slot: '12-14', kind: 'desdoblado' },
      ],
    },
    {
      id: 'sub-ep3c-s1-can', courseId: 'course-ep-3c', sem: 'S1',
      name: 'ENSEÑANZA Y APRENDIZAJE DE LA GEOGRAFÍA, HISTORIA Y NATURALEZA DE CANARIAS',
      color: 'cobalt', prof: 'prof-ep-cs2', roomId: 'room-21',
      slots: [{ day: 'LUNES', slot: '12-14' }, { day: 'VIERNES', slot: '12-14' }],
    },
    {
      id: 'sub-ep3c-s1-ejf', courseId: 'course-ep-3c', sem: 'S1',
      name: 'EJERCICIO FÍSICO Y SALUD',
      color: 'apricot', prof: 'prof-ep-ef1', roomId: 'room-21', isMention: true,
      slots: [{ day: 'MARTES', slot: '8-10' }, { day: 'JUEVES', slot: '8-10' }],
    },
    {
      id: 'sub-ep3c-s1-hab', courseId: 'course-ep-3c', sem: 'S1',
      name: 'HABILIDADES PERCEPTIVAS Y MOTRICES',
      color: 'sage', prof: 'prof-ep-ef1', roomId: 'room-21', isMention: true,
      slots: [{ day: 'MARTES', slot: '10-12' }, { day: 'JUEVES', slot: '10-12' }],
    },
    {
      id: 'sub-ep3c-s1-aco', courseId: 'course-ep-3c', sem: 'S1',
      name: 'TEORÍA Y PRÁCTICA DEL ACONDICIONAMIENTO FÍSICO ESCOLAR',
      color: 'amber', prof: 'prof-ep-ef2', roomId: 'room-21', isMention: true,
      slots: [{ day: 'MIERCOLES', slot: '10-12' }, { day: 'VIERNES', slot: '10-12' }],
    },

    // 3ºD S1 (AULA 0.4 - Mención Educación Emocional y Social, L-V)
    {
      id: 'sub-ep3d-s1-cs1', courseId: 'course-ep-3d', sem: 'S1',
      name: 'ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES I (GEOGRAFÍA)',
      color: 'ice', prof: 'prof-ep-cs2', roomId: 'room-04', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '8-10', kind: 'gran_grupo' },
        { day: 'MARTES', slot: '12-14', kind: 'desdoblado' },
        { day: 'JUEVES', slot: '8-10', kind: 'desdoblado' },
      ],
    },
    {
      id: 'sub-ep3d-s1-can', courseId: 'course-ep-3d', sem: 'S1',
      name: 'ENSEÑANZA Y APRENDIZAJE DE LA GEOGRAFÍA, HISTORIA Y NATURALEZA DE CANARIAS',
      color: 'cobalt', prof: 'prof-ep-cs1', roomId: 'room-04',
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep3d-s1-vis', courseId: 'course-ep-3d', sem: 'S1',
      name: 'EDUCACIÓN VISUAL Y PLÁSTICA COMO INSTRUMENTO DE APRENDIZAJE',
      color: 'peach', prof: 'prof-ep-pla2', roomId: 'room-04', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '12-14', kind: 'gran_grupo' },
        { day: 'MIERCOLES', slot: '8-10', kind: 'desdoblado' },
        { day: 'VIERNES', slot: '12-14', kind: 'desdoblado' },
      ],
    },
    {
      id: 'sub-ep3d-s1-emo', courseId: 'course-ep-3d', sem: 'S1',
      name: 'EDUCACIÓN EMOCIONAL',
      color: 'sage', prof: 'prof-ep-emo1', roomId: 'room-04', isMention: true,
      slots: [{ day: 'MARTES', slot: '10-12' }, { day: 'MIERCOLES', slot: '12-14' }],
    },
    {
      id: 'sub-ep3d-s1-int', courseId: 'course-ep-3d', sem: 'S1',
      name: 'AULAS Y ESCUELAS INTERCULTURALES',
      color: 'apricot', prof: 'prof-ep-emo1', roomId: 'room-04', isMention: true,
      slots: [{ day: 'JUEVES', slot: '10-12' }, { day: 'VIERNES', slot: '8-10' }],
    },
    {
      id: 'sub-ep3d-s1-igu', courseId: 'course-ep-3d', sem: 'S1',
      name: 'EDUCACIÓN PARA LA IGUALDAD DE GÉNEROS',
      color: 'amber', prof: 'prof-ep-emo1', roomId: 'room-04', isMention: true,
      slots: [{ day: 'JUEVES', slot: '12-14' }, { day: 'VIERNES', slot: '10-12' }],
    },

    // 3ºE S1 (AULA A12 - Mención Educación Musical / Lengua Extranjera: Inglés, L-V)
    {
      id: 'sub-ep3e-s1-vis', courseId: 'course-ep-3e', sem: 'S1',
      name: 'EDUCACIÓN VISUAL Y PLÁSTICA COMO INSTRUMENTO DE APRENDIZAJE',
      color: 'peach', prof: 'prof-ep-pla1', roomId: 'room-a12', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '8-10', kind: 'gran_grupo' },
        { day: 'MARTES', slot: '10-12', kind: 'desdoblado' },
        { day: 'MIERCOLES', slot: '8-10', kind: 'desdoblado' },
      ],
    },
    {
      id: 'sub-ep3e-s1-can', courseId: 'course-ep-3e', sem: 'S1',
      name: 'ENSEÑANZA Y APRENDIZAJE DE LA GEOGRAFÍA, HISTORIA Y NATURALEZA DE CANARIAS',
      color: 'cobalt', prof: 'prof-ep-cs2', roomId: 'room-a12',
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep3e-s1-cs1', courseId: 'course-ep-3e', sem: 'S1',
      name: 'ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES I (GEOGRAFÍA)',
      color: 'ice', prof: 'prof-ep-cs1', roomId: 'room-a12', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '12-14', kind: 'gran_grupo' },
        { day: 'MARTES', slot: '8-10', kind: 'desdoblado' },
        { day: 'MIERCOLES', slot: '12-14', kind: 'desdoblado' },
      ],
    },
    // Menciones Inglés (AULA A12) y Musical (Aula de música / Aula Informática 2) en paralelo
    {
      id: 'sub-ep3e-s1-b2', courseId: 'course-ep-3e', sem: 'S1',
      name: 'COMPETENCIA COMUNICATIVA EN INGLÉS B2, PARA UN ENTORNO COMUNICATIVO I',
      color: 'sage', prof: 'prof-ep-ing1', roomId: 'room-a12', isMention: true,
      slots: [{ day: 'MARTES', slot: '12-14' }, { day: 'JUEVES', slot: '10-12' }],
    },
    {
      id: 'sub-ep3e-s1-lmus', courseId: 'course-ep-3e', sem: 'S1',
      name: 'LENGUAJE MUSICAL Y SU APLICACIÓN DIDÁCTICA',
      color: 'mint', prof: 'prof-ep-mus1', roomId: 'room-mus', reqType: 'taller', preferredRoomId: 'room-mus',
      roomNote: '(Aula de música)', isMention: true,
      slots: [{ day: 'MARTES', slot: '12-14' }, { day: 'JUEVES', slot: '10-12' }],
    },
    {
      id: 'sub-ep3e-s1-curr', courseId: 'course-ep-3e', sem: 'S1',
      name: 'INTRODUCCIÓN AL CURRÍCULO DE LENGUA EXTRANJERA (INGLÉS)',
      color: 'apricot', prof: 'prof-ep-ing2', roomId: 'room-a12', isMention: true,
      slots: [{ day: 'JUEVES', slot: '8-10' }, { day: 'VIERNES', slot: '10-12' }],
    },
    {
      id: 'sub-ep3e-s1-tmus', courseId: 'course-ep-3e', sem: 'S1',
      name: 'TECNOLOGÍA Y ENSEÑANZA DE LA EXPRESIÓN MUSICAL',
      color: 'peach', prof: 'prof-ep-mus2', roomId: 'room-inf2', reqType: 'informatica', preferredRoomId: 'room-inf2',
      roomNote: '(Aula de informática)', isMention: true,
      slots: [{ day: 'JUEVES', slot: '8-10' }, { day: 'VIERNES', slot: '10-12' }],
    },
    {
      id: 'sub-ep3e-s1-fon', courseId: 'course-ep-3e', sem: 'S1',
      name: 'FONÉTICA INGLESA PARA UN CONTEXTO EDUCATIVO',
      color: 'amber', prof: 'prof-ep-ing1', roomId: 'room-a12', isMention: true,
      slots: [{ day: 'JUEVES', slot: '12-14' }, { day: 'VIERNES', slot: '8-10' }],
    },
    {
      id: 'sub-ep3e-s1-voc', courseId: 'course-ep-3e', sem: 'S1',
      name: 'FORMACIÓN VOCAL Y AUDITIVA',
      color: 'cream', prof: 'prof-ep-mus1', roomId: 'room-mus', reqType: 'taller', preferredRoomId: 'room-mus',
      roomNote: '(Aula de música)', isMention: true,
      slots: [{ day: 'JUEVES', slot: '12-14' }, { day: 'VIERNES', slot: '8-10' }],
    },

    // 3ºF S1 (AULA 1.1 - tarde - Mención Educación Inclusiva)
    {
      id: 'sub-ep3f-s1-cs1', courseId: 'course-ep-3f', sem: 'S1',
      name: 'ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES I (GEOGRAFÍA)',
      color: 'ice', prof: 'prof-ep-cs1', roomId: 'room-11', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '15-17', kind: 'gran_grupo' },
        { day: 'MIERCOLES', slot: '17-19', kind: 'desdoblado' },
        { day: 'JUEVES', slot: '15-17', kind: 'desdoblado' },
      ],
    },
    {
      id: 'sub-ep3f-s1-can', courseId: 'course-ep-3f', sem: 'S1',
      name: 'ENSEÑANZA Y APRENDIZAJE DE LA GEOGRAFÍA, HISTORIA Y NATURALEZA DE CANARIAS',
      color: 'cobalt', prof: 'prof-ep-cs2', roomId: 'room-11',
      slots: [{ day: 'LUNES', slot: '17-19' }, { day: 'MARTES', slot: '17-19' }],
    },
    {
      id: 'sub-ep3f-s1-sen', courseId: 'course-ep-3f', sem: 'S1',
      name: 'INTERVENCIÓN EDUCATIVA EN LA DISCAPACIDAD SENSORIAL',
      color: 'sage', prof: 'prof-ep-inc1', roomId: 'room-11', isMention: true,
      slots: [{ day: 'LUNES', slot: '19-21' }, { day: 'JUEVES', slot: '17-19' }],
    },
    {
      id: 'sub-ep3f-s1-int', courseId: 'course-ep-3f', sem: 'S1',
      name: 'INTERVENCIÓN EDUCATIVA EN LA DISCAPACIDAD INTELECTUAL',
      color: 'apricot', prof: 'prof-ep-inc1', roomId: 'room-11', isMention: true,
      slots: [{ day: 'MARTES', slot: '15-17' }],
    },
    {
      id: 'sub-ep3f-s1-pra', courseId: 'course-ep-3f', sem: 'S1',
      name: 'PRÁCTICAS EDUCATIVAS EN LA ESCUELA INCLUSIVA',
      color: 'amber', prof: 'prof-ep-inc1', roomId: 'room-11', isMention: true,
      slots: [{ day: 'MIERCOLES', slot: '15-17' }],
    },
    {
      id: 'sub-ep3f-s1-vis', courseId: 'course-ep-3f', sem: 'S1',
      name: 'EDUCACIÓN VISUAL Y PLÁSTICA COMO INSTRUMENTO DE APRENDIZAJE',
      color: 'peach', prof: 'prof-ep-pla2', roomId: 'room-11', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'MARTES', slot: '19-21', kind: 'gran_grupo' },
        { day: 'MIERCOLES', slot: '19-21', kind: 'desdoblado' },
        { day: 'JUEVES', slot: '19-21', kind: 'desdoblado' },
      ],
    },

    // ==================== 4º PRIMARIA S1 ====================
    // 4ºC S1 (AULA A17 - Mención Educación Física)
    {
      id: 'sub-ep4c-s1-fis', courseId: 'course-ep-4c', sem: 'S1',
      name: 'DIDÁCTICA DE LA FÍSICA, DE LA QUÍMICA Y DE LA EDUCACIÓN AMBIENTAL',
      color: 'mint', prof: 'prof-ep-cn1', roomId: 'room-a17', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '8-10', kind: 'gran_grupo' },
        { day: 'MARTES', slot: '8-10', kind: 'desdoblado' },
        { day: 'MIERCOLES', slot: '12-14', kind: 'desdoblado' },
      ],
    },
    {
      id: 'sub-ep4c-s1-lit', courseId: 'course-ep-4c', sem: 'S1',
      name: 'EDUCACIÓN LITERARIA Y ESTÉTICA',
      color: 'cream', prof: 'prof-ep-com1', roomId: 'room-a17',
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep4c-s1-cs2', courseId: 'course-ep-4c', sem: 'S1',
      name: 'ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES II (HISTORIA)',
      color: 'ice', prof: 'prof-ep-cs2', roomId: 'room-a17',
      slots: [{ day: 'LUNES', slot: '12-14' }, { day: 'MIERCOLES', slot: '8-10' }],
    },
    {
      id: 'sub-ep4c-s1-est', courseId: 'course-ep-4c', sem: 'S1',
      name: 'DIDÁCTICA DE LA ESTADÍSTICA Y DEL AZAR',
      color: 'lavender', prof: 'prof-ep-mat1', roomId: 'room-a17',
      slots: [{ day: 'MARTES', slot: '10-12' }, { day: 'JUEVES', slot: '10-12' }],
    },
    {
      id: 'sub-ep4c-s1-jue', courseId: 'course-ep-4c', sem: 'S1',
      name: 'Mención: JUEGOS MOTORES',
      color: 'peach', prof: 'prof-ep-ef2', roomId: 'room-ef', reqType: 'taller', preferredRoomId: 'room-ef',
      roomNote: '(Aula taller Educación física)', isMention: true,
      slots: [{ day: 'MARTES', slot: '12-14' }, { day: 'JUEVES', slot: '12-14' }],
    },

    // 4ºD S1 (AULA A14 - Mención Educación Emocional y Social)
    {
      id: 'sub-ep4d-s1-lit', courseId: 'course-ep-4d', sem: 'S1',
      name: 'EDUCACIÓN LITERARIA Y ESTÉTICA',
      color: 'cream', prof: 'prof-ep-com1', roomId: 'room-a14',
      slots: [{ day: 'LUNES', slot: '8-10' }, { day: 'JUEVES', slot: '10-12' }],
    },
    {
      id: 'sub-ep4d-s1-afe', courseId: 'course-ep-4d', sem: 'S1',
      name: 'Mención: EDUCACIÓN AFECTIVO-SEXUAL',
      color: 'peach', prof: 'prof-ep-emo1', roomId: 'room-a14', isMention: true,
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '12-14' }],
    },
    {
      id: 'sub-ep4d-s1-est', courseId: 'course-ep-4d', sem: 'S1',
      name: 'DIDÁCTICA DE LA ESTADÍSTICA Y DEL AZAR',
      color: 'lavender', prof: 'prof-ep-mat2', roomId: 'room-a14',
      slots: [{ day: 'LUNES', slot: '12-14' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep4d-s1-cs2', courseId: 'course-ep-4d', sem: 'S1',
      name: 'ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES II (HISTORIA)',
      color: 'ice', prof: 'prof-ep-cs1', roomId: 'room-a14',
      slots: [{ day: 'MARTES', slot: '8-10' }, { day: 'JUEVES', slot: '12-14' }],
    },
    {
      id: 'sub-ep4d-s1-fis', courseId: 'course-ep-4d', sem: 'S1',
      name: 'DIDÁCTICA DE LA FÍSICA, DE LA QUÍMICA Y DE LA EDUCACIÓN AMBIENTAL',
      color: 'mint', prof: 'prof-ep-cn2', roomId: 'room-a14', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'MARTES', slot: '10-12', kind: 'gran_grupo' },
        { day: 'MIERCOLES', slot: '8-10', kind: 'desdoblado' },
        { day: 'JUEVES', slot: '8-10', kind: 'desdoblado' },
      ],
    },

    // 4ºE S1 (AULA 2.2 - Mención Musical / Lengua Extranjera: Inglés)
    {
      id: 'sub-ep4e-s1-cs2', courseId: 'course-ep-4e', sem: 'S1',
      name: 'ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES II (HISTORIA)',
      color: 'ice', prof: 'prof-ep-cs1', roomId: 'room-22',
      slots: [{ day: 'LUNES', slot: '8-10' }, { day: 'MIERCOLES', slot: '12-14' }],
    },
    {
      id: 'sub-ep4e-s1-fis', courseId: 'course-ep-4e', sem: 'S1',
      name: 'DIDÁCTICA DE LA FÍSICA, DE LA QUÍMICA, DE LA GEOLOGÍA Y DE LA EDUCACIÓN AMBIENTAL',
      color: 'mint', prof: 'prof-ep-cn1', roomId: 'room-22', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '10-12', kind: 'gran_grupo' },
        { day: 'MIERCOLES', slot: '10-12', kind: 'desdoblado' },
        { day: 'JUEVES', slot: '10-12', kind: 'desdoblado' },
      ],
    },
    {
      id: 'sub-ep4e-s1-ring', courseId: 'course-ep-4e', sem: 'S1',
      name: 'Mención: RECURSOS PARA LA ENSEÑANZA DEL INGLÉS',
      color: 'peach', prof: 'prof-ep-ing1', roomId: 'room-22', isMention: true,
      slots: [{ day: 'LUNES', slot: '12-14' }, { day: 'MARTES', slot: '10-12' }],
    },
    {
      id: 'sub-ep4e-s1-dmus', courseId: 'course-ep-4e', sem: 'S1',
      name: 'Mención: DIDÁCTICA DE LA EXPRESIÓN MUSICAL',
      color: 'apricot', prof: 'prof-ep-mus2', roomId: 'room-mus', reqType: 'taller', preferredRoomId: 'room-mus',
      roomNote: '(Aula de música)', isMention: true,
      slots: [{ day: 'LUNES', slot: '12-14' }, { day: 'MARTES', slot: '10-12' }],
    },
    {
      id: 'sub-ep4e-s1-est', courseId: 'course-ep-4e', sem: 'S1',
      name: 'DIDÁCTICA DE LA ESTADÍSTICA Y DEL AZAR',
      color: 'lavender', prof: 'prof-ep-mat1', roomId: 'room-22',
      slots: [{ day: 'MARTES', slot: '8-10' }, { day: 'JUEVES', slot: '8-10' }],
    },
    {
      id: 'sub-ep4e-s1-lit', courseId: 'course-ep-4e', sem: 'S1',
      name: 'EDUCACIÓN LITERARIA Y ESTÉTICA',
      color: 'cream', prof: 'prof-ep-com2', roomId: 'room-22',
      slots: [{ day: 'MARTES', slot: '12-14' }, { day: 'MIERCOLES', slot: '8-10' }],
    },

    // 4ºF S1 (AULA 1.2 - tarde - Mención Educación Inclusiva)
    {
      id: 'sub-ep4f-s1-fis', courseId: 'course-ep-4f', sem: 'S1',
      name: 'DIDÁCTICA DE LA FÍSICA, DE LA QUÍMICA, DE LA GEOLOGÍA Y DE LA EDUCACIÓN AMBIENTAL',
      color: 'mint', prof: 'prof-ep-cn2', roomId: 'room-12', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '15-17', kind: 'desdoblado' },
        { day: 'MIERCOLES', slot: '17-19', kind: 'gran_grupo' },
        { day: 'JUEVES', slot: '19-21', kind: 'desdoblado' },
      ],
    },
    {
      id: 'sub-ep4f-s1-lit', courseId: 'course-ep-4f', sem: 'S1',
      name: 'EDUCACIÓN LITERARIA Y ESTÉTICA',
      color: 'cream', prof: 'prof-ep-com2', roomId: 'room-12',
      slots: [{ day: 'LUNES', slot: '17-19' }, { day: 'MIERCOLES', slot: '19-21' }],
    },
    {
      id: 'sub-ep4f-s1-cs2', courseId: 'course-ep-4f', sem: 'S1',
      name: 'ENSEÑANZA Y APRENDIZAJE DE LAS CIENCIAS SOCIALES II (HISTORIA)',
      color: 'ice', prof: 'prof-ep-cs2', roomId: 'room-12',
      slots: [{ day: 'LUNES', slot: '19-21' }, { day: 'MIERCOLES', slot: '15-17' }],
    },
    {
      id: 'sub-ep4f-s1-dif', courseId: 'course-ep-4f', sem: 'S1',
      name: 'INTERVENCIÓN EDUCATIVA EN LAS DIFICULTADES DEL LENGUAJE ORAL Y ESCRITO',
      color: 'peach', prof: 'prof-ep-inc1', roomId: 'room-12', isMention: true,
      slots: [{ day: 'MARTES', slot: '15-17' }, { day: 'JUEVES', slot: '17-19' }],
    },
    {
      id: 'sub-ep4f-s1-est', courseId: 'course-ep-4f', sem: 'S1',
      name: 'DIDÁCTICA DE LA ESTADÍSTICA Y DEL AZAR',
      color: 'lavender', prof: 'prof-ep-mat2', roomId: 'room-12',
      slots: [{ day: 'MARTES', slot: '17-19' }, { day: 'JUEVES', slot: '15-17' }],
    },

    // ==================== 1º PRIMARIA S2 ====================
    // 1ºC S2 (AULA 1.1)
    {
      id: 'sub-ep1c-s2-pro', courseId: 'course-ep-1c', sem: 'S2',
      name: 'PROCESOS EDUCATIVOS E INNOVACIÓN',
      color: 'ice', prof: 'prof-ep-inn1', roomId: 'room-11', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '8-10', kind: 'gran_grupo' },
        { day: 'MIERCOLES', slot: '8-10', kind: 'desdoblado' },
        { day: 'JUEVES', slot: '12-14', kind: 'desdoblado' },
      ],
    },
    {
      id: 'sub-ep1c-s2-num', courseId: 'course-ep-1c', sem: 'S2',
      name: 'DIDÁCTICA DE LA NUMERACIÓN',
      color: 'cream', prof: 'prof-ep-mat1', roomId: 'room-mat', reqType: 'taller', preferredRoomId: 'room-mat',
      roomNote: '(aula taller matemáticas)',
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep1c-s2-teo', courseId: 'course-ep-1c', sem: 'S2',
      name: 'TEORÍA EDUCATIVA Y ESCUELA Y FAMILIA',
      color: 'mint', prof: 'prof-ep-org1', roomId: 'room-11',
      slots: [{ day: 'LUNES', slot: '12-14' }, { day: 'MIERCOLES', slot: '12-14' }],
    },
    {
      id: 'sub-ep1c-s2-len', courseId: 'course-ep-1c', sem: 'S2',
      name: 'DIDÁCTICA DE LA LENGUA ORAL',
      color: 'peach', prof: 'prof-ep-com1', roomId: 'room-11',
      slots: [{ day: 'MARTES', slot: '8-10' }, { day: 'JUEVES', slot: '10-12' }],
    },
    {
      id: 'sub-ep1c-s2-soc', courseId: 'course-ep-1c', sem: 'S2',
      name: 'SOCIOLOGÍA DE LA EDUCACIÓN',
      color: 'lavender', prof: 'prof-ep-psi1', roomId: 'room-11',
      slots: [{ day: 'MARTES', slot: '10-12' }, { day: 'JUEVES', slot: '8-10' }],
    },

    // 1ºD S2 (AULA 1.2)
    {
      id: 'sub-ep1d-s2-len', courseId: 'course-ep-1d', sem: 'S2',
      name: 'DIDÁCTICA DE LA LENGUA ORAL',
      color: 'peach', prof: 'prof-ep-com2', roomId: 'room-12',
      slots: [{ day: 'LUNES', slot: '8-10' }, { day: 'JUEVES', slot: '8-10' }],
    },
    {
      id: 'sub-ep1d-s2-teo', courseId: 'course-ep-1d', sem: 'S2',
      name: 'TEORÍA EDUCATIVA Y ESCUELA Y FAMILIA',
      color: 'mint', prof: 'prof-ep-org1', roomId: 'room-12',
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep1d-s2-pro', courseId: 'course-ep-1d', sem: 'S2',
      name: 'PROCESOS EDUCATIVOS E INNOVACIÓN',
      color: 'ice', prof: 'prof-ep-inn2', roomId: 'room-12', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '12-14', kind: 'gran_grupo' },
        { day: 'MARTES', slot: '10-12', kind: 'desdoblado' },
        { day: 'MIERCOLES', slot: '8-10', kind: 'desdoblado' },
      ],
    },
    {
      id: 'sub-ep1d-s2-num', courseId: 'course-ep-1d', sem: 'S2',
      name: 'DIDÁCTICA DE LA NUMERACIÓN',
      color: 'cream', prof: 'prof-ep-mat2', roomId: 'room-mat', reqType: 'taller', preferredRoomId: 'room-mat',
      roomNote: '(aula taller matemáticas)',
      slots: [{ day: 'MARTES', slot: '8-10' }, { day: 'JUEVES', slot: '12-14' }],
    },
    {
      id: 'sub-ep1d-s2-soc', courseId: 'course-ep-1d', sem: 'S2',
      name: 'SOCIOLOGÍA DE LA EDUCACIÓN',
      color: 'lavender', prof: 'prof-ep-psi2', roomId: 'room-12',
      slots: [{ day: 'MIERCOLES', slot: '12-14' }, { day: 'JUEVES', slot: '10-12' }],
    },

    // 1ºE S2 (AULA 2.1 - tarde)
    {
      id: 'sub-ep1e-s2-len', courseId: 'course-ep-1e', sem: 'S2',
      name: 'DIDÁCTICA DE LA LENGUA ORAL',
      color: 'peach', prof: 'prof-ep-com1', roomId: 'room-21',
      slots: [{ day: 'LUNES', slot: '15-17' }, { day: 'JUEVES', slot: '19-21' }],
    },
    {
      id: 'sub-ep1e-s2-teo', courseId: 'course-ep-1e', sem: 'S2',
      name: 'TEORÍA EDUCATIVA Y ESCUELA Y FAMILIA',
      color: 'mint', prof: 'prof-ep-org1', roomId: 'room-21',
      slots: [{ day: 'LUNES', slot: '17-19' }, { day: 'MIERCOLES', slot: '17-19' }],
    },
    {
      id: 'sub-ep1e-s2-pro', courseId: 'course-ep-1e', sem: 'S2',
      name: 'PROCESOS EDUCATIVOS E INNOVACIÓN',
      color: 'ice', prof: 'prof-ep-inn1', roomId: 'room-21', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '19-21', kind: 'gran_grupo' },
        { day: 'MIERCOLES', slot: '15-17', kind: 'desdoblado' },
        { day: 'MIERCOLES', slot: '19-21', kind: 'desdoblado' },
      ],
    },
    {
      id: 'sub-ep1e-s2-num', courseId: 'course-ep-1e', sem: 'S2',
      name: 'DIDÁCTICA DE LA NUMERACIÓN',
      color: 'cream', prof: 'prof-ep-mat1', roomId: 'room-mat', reqType: 'taller', preferredRoomId: 'room-mat',
      roomNote: '(aula taller matemáticas)',
      slots: [{ day: 'MARTES', slot: '15-17' }, { day: 'JUEVES', slot: '15-17' }],
    },
    {
      id: 'sub-ep1e-s2-soc', courseId: 'course-ep-1e', sem: 'S2',
      name: 'SOCIOLOGÍA DE LA EDUCACIÓN',
      color: 'lavender', prof: 'prof-ep-psi1', roomId: 'room-21',
      slots: [{ day: 'MARTES', slot: '17-19' }, { day: 'JUEVES', slot: '17-19' }],
    },

    // 1ºF S2 (AULA 2.5 - tarde)
    {
      id: 'sub-ep1f-s2-teo', courseId: 'course-ep-1f', sem: 'S2',
      name: 'TEORÍA EDUCATIVA Y ESCUELA Y FAMILIA',
      color: 'mint', prof: 'prof-ep-org1', roomId: 'room-25',
      slots: [{ day: 'LUNES', slot: '15-17' }, { day: 'MIERCOLES', slot: '19-21' }],
    },
    {
      id: 'sub-ep1f-s2-num', courseId: 'course-ep-1f', sem: 'S2',
      name: 'DIDÁCTICA DE LA NUMERACIÓN',
      color: 'cream', prof: 'prof-ep-mat2', roomId: 'room-mat', reqType: 'taller', preferredRoomId: 'room-mat',
      roomNote: '(aula taller matemáticas)',
      slots: [{ day: 'LUNES', slot: '17-19' }, { day: 'MIERCOLES', slot: '15-17' }],
    },
    {
      id: 'sub-ep1f-s2-soc', courseId: 'course-ep-1f', sem: 'S2',
      name: 'SOCIOLOGÍA DE LA EDUCACIÓN',
      color: 'lavender', prof: 'prof-ep-psi2', roomId: 'room-25',
      slots: [{ day: 'LUNES', slot: '19-21' }, { day: 'MIERCOLES', slot: '17-19' }],
    },
    {
      id: 'sub-ep1f-s2-len', courseId: 'course-ep-1f', sem: 'S2',
      name: 'DIDÁCTICA DE LA LENGUA ORAL',
      color: 'peach', prof: 'prof-ep-com2', roomId: 'room-25',
      slots: [{ day: 'MARTES', slot: '15-17' }, { day: 'JUEVES', slot: '17-19' }],
    },
    {
      id: 'sub-ep1f-s2-pro', courseId: 'course-ep-1f', sem: 'S2',
      name: 'PROCESOS EDUCATIVOS E INNOVACIÓN',
      color: 'ice', prof: 'prof-ep-inn2', roomId: 'room-25', hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'MARTES', slot: '17-19', kind: 'gran_grupo' },
        { day: 'JUEVES', slot: '15-17', kind: 'desdoblado' },
        { day: 'JUEVES', slot: '19-21', kind: 'desdoblado' },
      ],
    },

    // ==================== 2º PRIMARIA S2 ====================
    // 2ºC S2 (AULA 3.1)
    {
      id: 'sub-ep2c-s2-mus', courseId: 'course-ep-2c', sem: 'S2',
      name: 'EDUCACIÓN MUSICAL',
      color: 'ice', prof: 'prof-ep-mus1', roomId: 'room-31',
      slots: [{ day: 'LUNES', slot: '8-10' }, { day: 'MARTES', slot: '8-10' }],
    },
    {
      id: 'sub-ep2c-s2-lec', courseId: 'course-ep-2c', sem: 'S2',
      name: 'DIDÁCTICA DE LA LECTOESCRITURA',
      color: 'peach', prof: 'prof-ep-com1', roomId: 'room-31',
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep2c-s2-inv', courseId: 'course-ep-2c', sem: 'S2',
      name: 'INTRODUCCIÓN A LA METODOLOGÍA DE LA INVESTIGACIÓN',
      color: 'mint', prof: 'prof-ep-inv1', roomId: 'room-31',
      slots: [{ day: 'LUNES', slot: '12-14' }, { day: 'MIERCOLES', slot: '12-14' }],
    },
    {
      id: 'sub-ep2c-s2-dif', courseId: 'course-ep-2c', sem: 'S2',
      name: 'DIFICULTADES EN EL PROCESO DE APRENDIZAJE',
      color: 'lavender', prof: 'prof-ep-psi2', roomId: 'room-31',
      slots: [{ day: 'MARTES', slot: '10-12' }, { day: 'JUEVES', slot: '10-12' }],
    },
    {
      id: 'sub-ep2c-s2-pla', courseId: 'course-ep-2c', sem: 'S2',
      name: 'EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA',
      color: 'cream', prof: 'prof-ep-pla1', roomId: 'room-31', desdobladoRoomId: 'room-pla',
      hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'MARTES', slot: '12-14', kind: 'gran_grupo', roomId: 'room-31' },
        { day: 'JUEVES', slot: '8-10', kind: 'desdoblado', roomId: 'room-pla' },
        { day: 'JUEVES', slot: '12-14', kind: 'desdoblado', roomId: 'room-pla' },
      ],
    },

    // 2ºD S2 (AULA 3.2)
    {
      id: 'sub-ep2d-s2-dif', courseId: 'course-ep-2d', sem: 'S2',
      name: 'DIFICULTADES EN EL PROCESO DE APRENDIZAJE',
      color: 'lavender', prof: 'prof-ep-psi1', roomId: 'room-32',
      slots: [{ day: 'LUNES', slot: '8-10' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep2d-s2-pla', courseId: 'course-ep-2d', sem: 'S2',
      name: 'EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA',
      color: 'cream', prof: 'prof-ep-pla2', roomId: 'room-32', desdobladoRoomId: 'room-pla',
      hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '10-12', kind: 'gran_grupo', roomId: 'room-32' },
        { day: 'MIERCOLES', slot: '8-10', kind: 'desdoblado', roomId: 'room-pla' },
        { day: 'MIERCOLES', slot: '12-14', kind: 'desdoblado', roomId: 'room-pla' },
      ],
    },
    {
      id: 'sub-ep2d-s2-lec', courseId: 'course-ep-2d', sem: 'S2',
      name: 'DIDÁCTICA DE LA LECTOESCRITURA',
      color: 'peach', prof: 'prof-ep-com2', roomId: 'room-32',
      slots: [{ day: 'LUNES', slot: '12-14' }, { day: 'JUEVES', slot: '10-12' }],
    },
    {
      id: 'sub-ep2d-s2-mus', courseId: 'course-ep-2d', sem: 'S2',
      name: 'EDUCACIÓN MUSICAL',
      color: 'ice', prof: 'prof-ep-mus2', roomId: 'room-32',
      slots: [{ day: 'MARTES', slot: '10-12' }, { day: 'JUEVES', slot: '8-10' }],
    },
    {
      id: 'sub-ep2d-s2-inv', courseId: 'course-ep-2d', sem: 'S2',
      name: 'INTRODUCCIÓN A LA METODOLOGÍA DE LA INVESTIGACIÓN',
      color: 'mint', prof: 'prof-ep-inv1', roomId: 'room-32',
      slots: [{ day: 'MARTES', slot: '12-14' }, { day: 'JUEVES', slot: '12-14' }],
    },

    // 2ºE S2 (AULA 3.1 - tarde)
    {
      id: 'sub-ep2e-s2-inv', courseId: 'course-ep-2e', sem: 'S2',
      name: 'INTRODUCCIÓN A LA METODOLOGÍA DE LA INVESTIGACIÓN',
      color: 'mint', prof: 'prof-ep-inv1', roomId: 'room-31',
      slots: [{ day: 'LUNES', slot: '15-17' }, { day: 'MIERCOLES', slot: '15-17' }],
    },
    {
      id: 'sub-ep2e-s2-lec', courseId: 'course-ep-2e', sem: 'S2',
      name: 'DIDÁCTICA DE LA LECTOESCRITURA',
      color: 'peach', prof: 'prof-ep-com1', roomId: 'room-31',
      slots: [{ day: 'LUNES', slot: '17-19' }, { day: 'MIERCOLES', slot: '19-21' }],
    },
    {
      id: 'sub-ep2e-s2-mus', courseId: 'course-ep-2e', sem: 'S2',
      name: 'EDUCACIÓN MUSICAL',
      color: 'ice', prof: 'prof-ep-mus1', roomId: 'room-31',
      slots: [{ day: 'LUNES', slot: '19-21' }, { day: 'JUEVES', slot: '17-19' }],
    },
    {
      id: 'sub-ep2e-s2-pla', courseId: 'course-ep-2e', sem: 'S2',
      name: 'EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA',
      color: 'cream', prof: 'prof-ep-pla1', roomId: 'room-31', desdobladoRoomId: 'room-pla',
      hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'MARTES', slot: '15-17', kind: 'gran_grupo', roomId: 'room-31' },
        { day: 'JUEVES', slot: '15-17', kind: 'desdoblado', roomId: 'room-pla' },
        { day: 'JUEVES', slot: '19-21', kind: 'desdoblado', roomId: 'room-pla' },
      ],
    },
    {
      id: 'sub-ep2e-s2-dif', courseId: 'course-ep-2e', sem: 'S2',
      name: 'DIFICULTADES EN EL PROCESO DE APRENDIZAJE',
      color: 'lavender', prof: 'prof-ep-psi2', roomId: 'room-31',
      slots: [{ day: 'MARTES', slot: '17-19' }, { day: 'MIERCOLES', slot: '17-19' }],
    },

    // 2ºF S2 (AULA 3.2 - tarde)
    {
      id: 'sub-ep2f-s2-pla', courseId: 'course-ep-2f', sem: 'S2',
      name: 'EXPRESIÓN PLÁSTICA Y SU DIDÁCTICA',
      color: 'cream', prof: 'prof-ep-pla2', roomId: 'room-32', desdobladoRoomId: 'room-pla',
      hasDesdoble: true, gran: 1, desd: 2,
      slots: [
        { day: 'LUNES', slot: '15-17', kind: 'gran_grupo', roomId: 'room-32' },
        { day: 'MARTES', slot: '19-21', kind: 'desdoblado', roomId: 'room-pla' },
        { day: 'MIERCOLES', slot: '15-17', kind: 'desdoblado', roomId: 'room-pla' },
      ],
    },
    {
      id: 'sub-ep2f-s2-dif', courseId: 'course-ep-2f', sem: 'S2',
      name: 'DIFICULTADES EN EL PROCESO DE APRENDIZAJE',
      color: 'peach', prof: 'prof-ep-psi1', roomId: 'room-32',
      slots: [{ day: 'LUNES', slot: '17-19' }, { day: 'JUEVES', slot: '17-19' }],
    },
    {
      id: 'sub-ep2f-s2-lec', courseId: 'course-ep-2f', sem: 'S2',
      name: 'DIDÁCTICA DE LA LECTOESCRITURA',
      color: 'lavender', prof: 'prof-ep-com2', roomId: 'room-32',
      slots: [{ day: 'LUNES', slot: '19-21' }, { day: 'MIERCOLES', slot: '17-19' }],
    },
    {
      id: 'sub-ep2f-s2-inv', courseId: 'course-ep-2f', sem: 'S2',
      name: 'INTRODUCCIÓN A LA METODOLOGÍA DE LA INVESTIGACIÓN',
      color: 'mint', prof: 'prof-ep-inv1', roomId: 'room-32',
      slots: [{ day: 'MARTES', slot: '15-17' }, { day: 'JUEVES', slot: '15-17' }],
    },
    {
      id: 'sub-ep2f-s2-mus', courseId: 'course-ep-2f', sem: 'S2',
      name: 'EDUCACIÓN MUSICAL',
      color: 'ice', prof: 'prof-ep-mus2', roomId: 'room-32',
      slots: [{ day: 'MARTES', slot: '17-19' }, { day: 'JUEVES', slot: '19-21' }],
    },

    // ==================== 3º PRIMARIA S2 (SEMANA 8-13 + OPTATIVAS COMPARTIDAS) ====================
    // 3ºC S2 (AULA 2.1)
    {
      id: 'sub-ep3c-s2-tic', courseId: 'course-ep-3c', sem: 'S2',
      name: 'TIC APLICADAS A LA EDUCACIÓN PRIMARIA',
      color: 'sky', prof: 'prof-ep-tic1', roomId: 'room-21',
      slots: [{ day: 'LUNES', slot: '8-10' }, { day: 'MIERCOLES', slot: '8-10' }, { day: 'JUEVES', slot: '10-12' }],
    },
    {
      id: 'sub-ep3c-s2-cn', courseId: 'course-ep-3c', sem: 'S2',
      name: 'DIDÁCTICA DE LAS CIENCIAS DE LA NATURALEZA Y DE LA EDUCACIÓN PARA LA SALUD',
      color: 'sage', prof: 'prof-ep-cn1', roomId: 'room-21', hasDesdoble: true, gran: 2, desd: 2,
      slots: [
        { day: 'LUNES', slot: '10-12', kind: 'gran_grupo' },
        { day: 'MARTES', slot: '10-12', kind: 'desdoblado' },
        { day: 'MIERCOLES', slot: '10-12', kind: 'gran_grupo' },
        { day: 'JUEVES', slot: '8-10', kind: 'desdoblado' },
      ],
    },

    // 3ºD S2 (AULA 0.4)
    {
      id: 'sub-ep3d-s2-tic', courseId: 'course-ep-3d', sem: 'S2',
      name: 'TIC APLICADAS A LA EDUCACIÓN PRIMARIA',
      color: 'sky', prof: 'prof-ep-tic1', roomId: 'room-04',
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '10-12' }, { day: 'JUEVES', slot: '8-10' }],
    },
    {
      id: 'sub-ep3d-s2-cn', courseId: 'course-ep-3d', sem: 'S2',
      name: 'DIDÁCTICA DE LAS CIENCIAS DE LA NATURALEZA Y DE LA EDUCACIÓN PARA LA SALUD',
      color: 'sage', prof: 'prof-ep-cn2', roomId: 'room-04', hasDesdoble: true, gran: 2, desd: 2,
      slots: [
        { day: 'LUNES', slot: '8-10', kind: 'desdoblado' },
        { day: 'MARTES', slot: '10-12', kind: 'gran_grupo' },
        { day: 'MIERCOLES', slot: '8-10', kind: 'desdoblado' },
        { day: 'JUEVES', slot: '10-12', kind: 'gran_grupo' },
      ],
    },

    // 3ºE S2 (AULA A12)
    {
      id: 'sub-ep3e-s2-tic', courseId: 'course-ep-3e', sem: 'S2',
      name: 'TIC APLICADAS A LA EDUCACIÓN PRIMARIA',
      color: 'sky', prof: 'prof-ep-tic2', roomId: 'room-a12',
      slots: [{ day: 'LUNES', slot: '8-10' }, { day: 'MARTES', slot: '8-10' }, { day: 'MIERCOLES', slot: '8-10' }],
    },
    {
      id: 'sub-ep3e-s2-cn', courseId: 'course-ep-3e', sem: 'S2',
      name: 'DIDÁCTICA DE LAS CIENCIAS DE LA NATURALEZA Y DE LA EDUCACIÓN PARA LA SALUD',
      color: 'sage', prof: 'prof-ep-cn1', roomId: 'room-a12', hasDesdoble: true, gran: 2, desd: 2,
      slots: [
        { day: 'LUNES', slot: '10-12', kind: 'gran_grupo' },
        { day: 'MARTES', slot: '10-12', kind: 'gran_grupo' },
        { day: 'MIERCOLES', slot: '10-12', kind: 'desdoblado' },
        { day: 'JUEVES', slot: '10-12', kind: 'desdoblado' },
      ],
    },

    // 3ºF S2 (AULA 1.1 tarde + optativas 12-14)
    {
      id: 'sub-ep3f-s2-tic', courseId: 'course-ep-3f', sem: 'S2',
      name: 'TIC APLICADAS A LA EDUCACIÓN PRIMARIA',
      color: 'sky', prof: 'prof-ep-tic2', roomId: 'room-11',
      slots: [{ day: 'MARTES', slot: '15-17' }, { day: 'MIERCOLES', slot: '15-17' }, { day: 'JUEVES', slot: '15-17' }],
    },
    {
      id: 'sub-ep3f-s2-cn', courseId: 'course-ep-3f', sem: 'S2',
      name: 'DIDÁCTICA DE LAS CIENCIAS DE LA NATURALEZA Y DE LA EDUCACIÓN PARA LA SALUD',
      color: 'sage', prof: 'prof-ep-cn2', roomId: 'room-11', hasDesdoble: true, gran: 2, desd: 2,
      slots: [
        { day: 'LUNES', slot: '17-19', kind: 'gran_grupo' },
        { day: 'MARTES', slot: '17-19', kind: 'gran_grupo' },
        { day: 'MIERCOLES', slot: '17-19', kind: 'desdoblado' },
        { day: 'JUEVES', slot: '17-19', kind: 'desdoblado' },
      ],
    },

    // ==================== 4º PRIMARIA S2 (SEMANA 1-8 + OPTATIVAS COMPARTIDAS) ====================
    // 4ºC S2 (AULA A17)
    {
      id: 'sub-ep4c-s2-ini', courseId: 'course-ep-4c', sem: 'S2',
      name: 'Mención: INICIACIÓN DEPORTIVA',
      color: 'lavender', prof: 'prof-ep-ef1', roomId: 'room-a17', isMention: true,
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep4c-s2-acu', courseId: 'course-ep-4c', sem: 'S2',
      name: 'Mención: LA EDUCACIÓN FÍSICA Y LA RECREACIÓN EN EL MEDIO ACUÁTICO Y SU ENTORNO',
      color: 'amber', prof: 'prof-ep-ef2', roomId: 'room-a17', isMention: true,
      slots: [{ day: 'MARTES', slot: '10-12' }, { day: 'JUEVES', slot: '10-12' }],
    },

    // 4ºD S2 (AULA A14)
    {
      id: 'sub-ep4d-s2-ciu', courseId: 'course-ep-4d', sem: 'S2',
      name: 'Mención: CIUDADANÍA GLOBAL Y EDUCACIÓN PARA EL DESARROLLO',
      color: 'lavender', prof: 'prof-ep-emo1', roomId: 'room-a14', isMention: true,
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep4d-s2-neu', courseId: 'course-ep-4d', sem: 'S2',
      name: 'Mención: NEUROEDUCACIÓN E INTELIGENCIAS MÚLTIPLES',
      color: 'amber', prof: 'prof-ep-emo1', roomId: 'room-a14', isMention: true,
      slots: [{ day: 'MARTES', slot: '10-12' }, { day: 'JUEVES', slot: '10-12' }],
    },

    // 4ºE S2 (AULA 2.2 / Aula de música)
    {
      id: 'sub-ep4e-s2-b2', courseId: 'course-ep-4e', sem: 'S2',
      name: 'Mención: COMPETENCIA COMUNICATIVA EN INGLÉS B2, PARA UN ENTORNO EDUCATIVO II',
      color: 'lavender', prof: 'prof-ep-ing1', roomId: 'room-22', isMention: true,
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep4e-s2-hmus', courseId: 'course-ep-4e', sem: 'S2',
      name: 'Mención: LA HISTORIA DE LA MÚSICA COMO RECURSO DIDÁCTICO',
      color: 'rose', prof: 'prof-ep-mus1', roomId: 'room-mus', reqType: 'taller', preferredRoomId: 'room-mus',
      roomNote: '(Aula de música)', isMention: true,
      slots: [{ day: 'LUNES', slot: '10-12' }, { day: 'MIERCOLES', slot: '10-12' }],
    },
    {
      id: 'sub-ep4e-s2-eur', courseId: 'course-ep-4e', sem: 'S2',
      name: 'Mención: LA ENSEÑANZA DEL INGLÉS EN PRIMARIA DESDE UNA PERSPECTIVA EUROPEA',
      color: 'amber', prof: 'prof-ep-ing2', roomId: 'room-22', isMention: true,
      slots: [{ day: 'MARTES', slot: '10-12' }, { day: 'JUEVES', slot: '10-12' }],
    },
    {
      id: 'sub-ep4e-s2-agr', courseId: 'course-ep-4e', sem: 'S2',
      name: 'Mención: LAS AGRUPACIONES MUSICALES EN EL AULA DE PRIMARIA',
      color: 'cream', prof: 'prof-ep-mus2', roomId: 'room-mus', reqType: 'taller', preferredRoomId: 'room-mus',
      roomNote: '(Aula de música)', isMention: true,
      slots: [{ day: 'MARTES', slot: '10-12' }, { day: 'JUEVES', slot: '10-12' }],
    },

    // 4ºF S2 (AULA 1.2 tarde 15-17 + optativas mañana 12-14)
    {
      id: 'sub-ep4f-s2-mot', courseId: 'course-ep-4f', sem: 'S2',
      name: 'Mención: INTERVENCIÓN EDUCATIVA EN LOS TRASTORNOS DE LA DISCAPACIDAD MOTRIZ',
      color: 'lavender', prof: 'prof-ep-inc1', roomId: 'room-12', isMention: true,
      slots: [{ day: 'LUNES', slot: '15-17' }, { day: 'MIERCOLES', slot: '15-17' }],
    },
    {
      id: 'sub-ep4f-s2-con', courseId: 'course-ep-4f', sem: 'S2',
      name: 'Mención: INTERVENCIÓN EDUCATIVA EN LOS TRASTORNOS DEL DESARROLLO Y DE LA CONDUCTA',
      color: 'amber', prof: 'prof-ep-inc1', roomId: 'room-12', isMention: true,
      slots: [{ day: 'MARTES', slot: '15-17' }, { day: 'JUEVES', slot: '15-17' }],
    },
  ];

  // Shared cross-group Optativas for 3º Primaria S2 (3ºC, 3ºD, 3ºE, 3ºF at 12-14)
  const ep3Groups = ['course-ep-3c', 'course-ep-3d', 'course-ep-3e', 'course-ep-3f'];
  const ep3SharedOptativas = [
    {
      key: 'ep3-s2-opt-cont',
      name: 'ACCIONES EDUCATIVAS PARA LA CONTINUIDAD ESCOLAR',
      color: 'pearl' as SubjectColorKey,
      prof: 'prof-ep-opt1',
      roomId: 'room-22',
      roomNote: '(Aula 2.2)',
      slots: [{ day: 'LUNES' as DayId, slot: '12-14' }, { day: 'MIERCOLES' as DayId, slot: '12-14' }],
    },
    {
      key: 'ep3-s2-opt-pos',
      name: 'TALLER DE HÁBITOS POSTURALES SALUDABLES',
      color: 'pearl' as SubjectColorKey,
      prof: 'prof-ep-ef1',
      roomId: 'room-ef',
      reqType: 'taller' as Subject['requiredRoomType'],
      roomNote: '(Aula taller de Educación Física)',
      slots: [{ day: 'LUNES' as DayId, slot: '12-14' }, { day: 'MIERCOLES' as DayId, slot: '12-14' }],
    },
    {
      key: 'ep3-s2-opt-bie',
      name: 'BIENESTAR DOCENTE',
      color: 'pearl' as SubjectColorKey,
      prof: 'prof-ep-opt2',
      roomId: 'room-21',
      roomNote: '(Aula 2.1)',
      slots: [{ day: 'LUNES' as DayId, slot: '12-14' }, { day: 'MIERCOLES' as DayId, slot: '12-14' }],
    },
    {
      key: 'ep3-s2-opt-comp',
      name: 'ENTRENAMIENTO EN COMPETENCIAS SOCIALES',
      color: 'apricot' as SubjectColorKey,
      prof: 'prof-ep-opt1',
      roomId: 'room-22',
      roomNote: '(Aula 2.2)',
      slots: [{ day: 'MARTES' as DayId, slot: '12-14' }, { day: 'JUEVES' as DayId, slot: '12-14' }],
    },
    {
      key: 'ep3-s2-opt-efa',
      name: 'EDUCACIÓN FÍSICA ACCESIBLE',
      color: 'peach' as SubjectColorKey,
      prof: 'prof-ep-ef2',
      roomId: 'room-ef',
      reqType: 'taller' as Subject['requiredRoomType'],
      roomNote: '(Aula taller de Educación Física)',
      slots: [{ day: 'MARTES' as DayId, slot: '12-14' }, { day: 'JUEVES' as DayId, slot: '12-14' }],
    },
    {
      key: 'ep3-s2-opt-rel',
      name: 'ENSEÑANZA RELIGIOSA ESCOLAR CATÓLICA',
      color: 'cream' as SubjectColorKey,
      prof: 'prof-ep-opt2',
      roomId: 'room-21',
      roomNote: '(Aula 2.1)',
      slots: [{ day: 'MARTES' as DayId, slot: '12-14' }, { day: 'JUEVES' as DayId, slot: '12-14' }],
    },
  ];

  for (const cid of ep3Groups) {
    const grp = cid.slice(-2);
    for (const opt of ep3SharedOptativas) {
      specs.push({
        id: `sub-ep${grp}-${opt.key}`,
        courseId: cid,
        sem: 'S2',
        name: opt.name,
        color: opt.color,
        prof: opt.prof,
        roomId: opt.roomId,
        reqType: opt.reqType,
        preferredRoomId: opt.roomId,
        isElective: true,
        sharedOfferKey: opt.key,
        roomNote: opt.roomNote,
        slots: opt.slots,
      });
    }
  }

  // Shared cross-group Optativas for 4º Primaria S2 (4ºC, 4ºD, 4ºE, 4ºF at 12-14)
  const ep4Groups = ['course-ep-4c', 'course-ep-4d', 'course-ep-4e', 'course-ep-4f'];
  const ep4SharedOptativas = [
    {
      key: 'ep4-s2-opt-can',
      name: 'ANÁLISIS DE LA REALIDAD SOCIOPOLÍTICA CANARIA Y EDUCACIÓN',
      color: 'ice' as SubjectColorKey,
      prof: 'prof-ep-cs1',
      roomId: 'room-a17',
      roomNote: '(Aula A17)',
      slots: [{ day: 'LUNES' as DayId, slot: '12-14' }, { day: 'MIERCOLES' as DayId, slot: '12-14' }],
    },
    {
      key: 'ep4-s2-opt-tic',
      name: 'LAS TIC COMO RECURSO PARA EL AULA',
      color: 'sky' as SubjectColorKey,
      prof: 'prof-ep-tic1',
      roomId: 'room-inf2',
      reqType: 'informatica' as Subject['requiredRoomType'],
      roomNote: '(Aula de informática)',
      slots: [{ day: 'LUNES' as DayId, slot: '12-14' }, { day: 'MIERCOLES' as DayId, slot: '12-14' }],
    },
    {
      key: 'ep4-s2-opt-lid',
      name: 'LIDERAZGO Y DIRECCIÓN DE CENTROS',
      color: 'apricot' as SubjectColorKey,
      prof: 'prof-ep-org1',
      roomId: 'room-a17',
      roomNote: '(Aula A17)',
      slots: [{ day: 'MARTES' as DayId, slot: '12-14' }, { day: 'JUEVES' as DayId, slot: '12-14' }],
    },
    {
      key: 'ep4-s2-opt-voz',
      name: 'TALLER DE LA VOZ',
      color: 'peach' as SubjectColorKey,
      prof: 'prof-ep-mus1',
      roomId: 'room-a12',
      roomNote: '(Aula A12)',
      slots: [{ day: 'MARTES' as DayId, slot: '12-14' }, { day: 'JUEVES' as DayId, slot: '12-14' }],
    },
    {
      key: 'ep4-s2-opt-sal',
      name: 'EDUCACIÓN PARA LA SALUD Y SU DIDÁCTICA',
      color: 'cream' as SubjectColorKey,
      prof: 'prof-ep-cn1',
      roomId: 'room-33',
      roomNote: '(Aula 3.3)',
      slots: [{ day: 'MARTES' as DayId, slot: '12-14' }, { day: 'JUEVES' as DayId, slot: '12-14' }],
    },
  ];

  for (const cid of ep4Groups) {
    const grp = cid.slice(-2);
    for (const opt of ep4SharedOptativas) {
      specs.push({
        id: `sub-ep${grp}-${opt.key}`,
        courseId: cid,
        sem: 'S2',
        name: opt.name,
        color: opt.color,
        prof: opt.prof,
        roomId: opt.roomId,
        reqType: opt.reqType,
        preferredRoomId: opt.roomId,
        isElective: true,
        sharedOfferKey: opt.key,
        roomNote: opt.roomNote,
        slots: opt.slots,
      });
    }
  }

  const subjects: Subject[] = [];
  const sessions: ScheduledSession[] = [];
  let sesCounter = 1;

  for (const sp of specs) {
    subjects.push({
      id: sp.id,
      degreeId: 'deg-edpri',
      courseId: sp.courseId,
      semesterId: sp.sem,
      name: sp.name,
      color: sp.color,
      sessionsPerWeek: sp.slots.length,
      requiredRoomType: sp.reqType ?? 'ordinaria',
      preferredRoomId: sp.preferredRoomId,
      desdobladoRoomId: sp.desdobladoRoomId,
      professorId: '',
      isElective: Boolean(sp.isElective),
      isMention: Boolean(sp.isMention),
      sharedOfferKey: sp.sharedOfferKey,
      hasDesdoble: Boolean(sp.hasDesdoble),
      granGrupoSessions: sp.hasDesdoble ? (sp.gran ?? 1) : undefined,
      desdobladoSessions: sp.hasDesdoble ? (sp.desd ?? 2) : undefined,
      roomNote: sp.roomNote,
    });

    for (const sl of sp.slots) {
      sessions.push({
        id: `ses-ep-${sesCounter++}`,
        degreeId: 'deg-edpri',
        courseId: sp.courseId,
        semesterId: sp.sem,
        subjectId: sp.id,
        day: sl.day,
        slotId: sl.slot,
        roomId: sl.roomId ?? sp.roomId,
        professorId: '',
        kind: sl.kind ?? 'normal',
        sharedOfferKey: sp.sharedOfferKey,
      });
    }
  }

  addThirdYearLateWeeks(subjects, sessions);
  return { subjects, sessions };
}

/** Clases de las semanas 14-15. Usan identificadores propios para no desplazar los ya guardados. */
function addThirdYearLateWeeks(subjects: Subject[], sessions: ScheduledSession[]) {
  const allWeek: DayId[] = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES'];
  const cn = (g: string, days: DayId[], slot: string): [string, DayId, string][] => days.map((d) => [`sub-ep${g}-s2-cn`, d, slot]);
  const core: Record<string, [string, DayId, string][]> = {
    '3c': [['sub-ep3c-s2-tic', 'MIERCOLES', '8-10'], ...cn('3c', allWeek, '10-12')],
    '3d': [['sub-ep3d-s2-tic', 'LUNES', '10-12'], ...cn('3d', ['LUNES'], '8-10'), ...cn('3d', ['MARTES', 'MIERCOLES', 'JUEVES'], '10-12')],
    '3e': [['sub-ep3e-s2-tic', 'LUNES', '8-10'], ...cn('3e', allWeek, '10-12')],
    '3f': [['sub-ep3f-s2-tic', 'MARTES', '15-17'], ...cn('3f', allWeek, '17-19')],
  };
  let n = 1;
  for (const [g, rows] of Object.entries(core)) {
    const early = sessions.filter((s) => s.courseId === `course-ep-${g}` && s.semesterId === 'S2');
    early.forEach((s) => { s.periodId = `ep-${g}-s2-w813`; });
    const late = (base: ScheduledSession, day: DayId, slotId: string, kind: ScheduledSession['kind']) =>
      sessions.push({ ...base, id: `ses-ep3-late-${n++}`, periodId: `ep-${g}-s2-w1415`, day, slotId, kind });
    for (const [subjectId, day, slotId] of rows) {
      const base = early.find((s) => s.subjectId === subjectId);
      if (!base) throw new Error(`Falta la oferta ${subjectId}`);
      late(base, day, slotId, subjectId.endsWith('-cn') ? 'gran_grupo' : 'normal');
    }
    for (const s of early) if (subjects.find((x) => x.id === s.subjectId)?.isElective) late(s, s.day, s.slotId, s.kind);
  }
}

const built = buildPrimariaData();
export const primariaSubjects: Subject[] = built.subjects;
export const primariaSessions: ScheduledSession[] = built.sessions;
