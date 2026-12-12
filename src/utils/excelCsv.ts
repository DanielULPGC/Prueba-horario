import readXlsxFile from 'read-excel-file/browser';
import writeXlsxFile, { Row } from 'write-excel-file/browser';
import {
  AppState,
  DAY_LABELS,
  DayId,
  Professor,
  ROOM_TYPE_LABELS,
  Room,
  RoomType,
  ScheduledSession,
  SemesterId,
  SessionKind,
  SUBJECT_COLORS,
  Subject,
  SubjectColorKey,
} from '../types/schedule';
import {
  computeScheduleMetrics,
  deduplicateSharedSessions,
  detectConflicts,
  getProfessorSemesterHoursMap,
  getRoomSemesterHoursMap,
  getSessionWeekRange,
} from '../engine/conflictDetector';
import { resolveUlpgcSubjectCode } from '../data/ulpgcSubjectCodes';

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5 MB safety limit

function normalizeStr(val: unknown): string {
  return String(val ?? '')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

function parseDay(raw: unknown): DayId | null {
  const n = normalizeStr(raw);
  if (n.startsWith('lun')) return 'LUNES';
  if (n.startsWith('mar')) return 'MARTES';
  if (n.startsWith('mie')) return 'MIERCOLES';
  if (n.startsWith('jue')) return 'JUEVES';
  if (n.startsWith('vie')) return 'VIERNES';
  return null;
}

function parseRoomType(raw: unknown): RoomType {
  const n = normalizeStr(raw);
  if (n.includes('inform') || n.includes('tic') || n.includes('pc')) return 'informatica';
  if (n.includes('tall') || n.includes('mus') || n.includes('gim') || n.includes('plast')) return 'taller';
  if (n.includes('lab')) return 'laboratorio';
  if (n.includes('sem')) return 'seminario';
  return 'ordinaria';
}

function parseSlotId(raw: unknown): string {
  const s = String(raw ?? '').trim();
  // Match e.g. "08:00 - 10:00", "8 a 10", "8-10", "15:00-17:00"
  const m = s.match(/(\d{1,2})(?::\d{2})?\s*(?:-|–|—|a|hasta|to)\s*(\d{1,2})(?::\d{2})?/i);
  if (m) {
    return `${parseInt(m[1], 10)}-${parseInt(m[2], 10)}`;
  }
  return s;
}

function pickCol(row: Record<string, string>, aliases: string[]): string {
  for (const [k, v] of Object.entries(row)) {
    const nk = normalizeStr(k).replace(/[^a-z0-9]/g, '');
    if (aliases.includes(nk) && v.trim()) {
      return v.trim();
    }
  }
  return '';
}

function parseSemester(raw: unknown): SemesterId {
  const n = normalizeStr(raw);
  if (n.includes('2') || n.includes('segund')) return 'S2';
  return 'S1';
}

function parseKind(raw: unknown): SessionKind {
  const n = normalizeStr(raw);
  if (n.includes('gran')) return 'gran_grupo';
  if (n.includes('desd')) return 'desdoblado';
  return 'normal';
}

function parseColor(raw: unknown): SubjectColorKey {
  const n = normalizeStr(raw);
  const keys = Object.keys(SUBJECT_COLORS) as SubjectColorKey[];
  for (const k of keys) {
    if (k === n || normalizeStr(SUBJECT_COLORS[k].label) === n) return k;
  }
  return 'ice';
}

const AUTO_COLORS: SubjectColorKey[] = [
  'ice',
  'mint',
  'cream',
  'peach',
  'lavender',
  'sky',
  'olive',
  'rose',
  'amber',
  'apricot',
];

// Neutralize potential spreadsheet formula execution in exported text cells
function sanitizeCellText(val: unknown): string {
  const str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function makeHeaderRow(labels: string[]): Row {
  return labels.map((label) => ({
    value: label,
    fontWeight: 'bold' as const,
    color: '#FFFFFF',
    backgroundColor: '#005A8C',
  }));
}

function strCell(val: unknown) {
  return { type: String, value: sanitizeCellText(val) };
}

function numCell(val: number) {
  return { type: Number, value: Number.isFinite(val) ? val : 0 };
}

export async function exportFullExcel(state: AppState): Promise<void> {
  const degMap = new Map(state.degrees.map((d) => [d.id, d]));
  const crsMap = new Map(state.courses.map((c) => [c.id, c]));
  const roomMap = new Map(state.rooms.map((r) => [r.id, r]));
  const profMap = new Map(state.professors.map((p) => [p.id, p]));
  const subMap = new Map(state.subjects.map((s) => [s.id, s]));

  // Sheet 1: Horarios (includes optional round-trip metadata columns for lossless re-import)
  const horariosData: Row[] = [
    makeHeaderRow([
      'Titulacion',
      'Curso',
      'Semestre',
      'Dia',
      'Franja',
      'Codigo_Asignatura',
      'Asignatura',
      'Aula',
      'Edificio',
      'Docente',
      'Modalidad',
      'Fijado',
      'Tramo_ID',
      'Clave_Compartida',
      'Aula_Paralela',
    ]),
    ...state.sessions.map((ses) => {
      const deg = degMap.get(ses.degreeId);
      const crs = crsMap.get(ses.courseId);
      const sub = subMap.get(ses.subjectId);
      const rm = roomMap.get(ses.roomId);
      const pr = profMap.get(ses.professorId);
      const pRm = ses.parallelRoomId ? roomMap.get(ses.parallelRoomId) : undefined;
      return [
        strCell(deg?.shortName ?? ses.degreeId),
        strCell(crs?.fullTitle ?? ses.courseId),
        strCell(ses.semesterId),
        strCell(DAY_LABELS[ses.day]),
        strCell(ses.slotId),
        strCell(sub?.code ?? ''),
        strCell(sub?.name ?? ses.subjectId),
        strCell(rm?.name ?? ses.roomId),
        strCell(rm?.building ?? ''),
        strCell(pr?.name ?? ''),
        strCell(
          ses.kind === 'gran_grupo'
            ? 'Gran grupo'
            : ses.kind === 'desdoblado'
            ? 'Grupo desdoblado'
            : 'Normal'
        ),
        strCell(ses.locked ? 'SI' : 'NO'),
        strCell(ses.periodId ?? ''),
        strCell(ses.sharedOfferKey ?? ''),
        strCell(pRm?.name ?? ses.parallelRoomId ?? ''),
      ];
    }),
  ];

  // Sheet 2: Asignaturas
  const subjectsData: Row[] = [
    makeHeaderRow([
      'ID',
      'Titulacion',
      'Curso',
      'Semestre',
      'Codigo_Asignatura',
      'Asignatura',
      'Color',
      'Bloques_Semana',
      'Tipo_Aula',
      'Docente',
      'Optativa',
      'Mencion',
      'Desdoble',
      'Gran_Grupo',
      'Desdoblado',
      'Clave_Compartida',
      'Aula_Preferente',
      'Aula_Desdoble',
    ]),
    ...state.subjects.map((sub) => {
      const deg = degMap.get(sub.degreeId);
      const crs = crsMap.get(sub.courseId);
      const pr = profMap.get(sub.professorId);
      const prefRm = sub.preferredRoomId ? roomMap.get(sub.preferredRoomId) : undefined;
      const desdRm = sub.desdobladoRoomId ? roomMap.get(sub.desdobladoRoomId) : undefined;
      return [
        strCell(sub.id),
        strCell(deg?.shortName ?? sub.degreeId),
        strCell(crs?.fullTitle ?? sub.courseId),
        strCell(sub.semesterId),
        strCell(sub.code ?? ''),
        strCell(sub.name),
        strCell(sub.color),
        numCell(sub.sessionsPerWeek),
        strCell(ROOM_TYPE_LABELS[sub.requiredRoomType]),
        strCell(pr?.name ?? ''),
        strCell(sub.isElective ? 'SI' : 'NO'),
        strCell(sub.isMention ? 'SI' : 'NO'),
        strCell(sub.hasDesdoble ? 'SI' : 'NO'),
        numCell(sub.granGrupoSessions ?? 0),
        numCell(sub.desdobladoSessions ?? 0),
        strCell(sub.sharedOfferKey ?? ''),
        strCell(prefRm?.name ?? ''),
        strCell(desdRm?.name ?? ''),
      ];
    }),
  ];

  // Sheet 3: Aulas
  const roomsData: Row[] = [
    makeHeaderRow(['ID', 'Nombre', 'Edificio', 'Tipo', 'Capacidad']),
    ...state.rooms.map((r) => [
      strCell(r.id),
      strCell(r.name),
      strCell(r.building),
      strCell(ROOM_TYPE_LABELS[r.type]),
      numCell(r.capacity),
    ]),
  ];

  // Sheet 4: Docentes
  const profsData: Row[] = [
    makeHeaderRow(['ID', 'Nombre', 'Departamento', 'Horas_Max']),
    ...state.professors.map((p) => [
      strCell(p.id),
      strCell(p.name),
      strCell(p.department),
      numCell(p.maxWeeklyHours),
    ]),
  ];

  const safeYear = state.config.academicYear.replace(/[^0-9a-zA-Z-_]/g, '_');
  const blob = await writeXlsxFile([
    {
      sheet: 'Horarios',
      data: horariosData,
      columns: [
        { width: 20 },
        { width: 32 },
        { width: 10 },
        { width: 12 },
        { width: 10 },
        { width: 16 },
        { width: 44 },
        { width: 18 },
        { width: 28 },
        { width: 26 },
        { width: 18 },
        { width: 9 },
        { width: 18 },
        { width: 28 },
        { width: 18 },
      ],
    },
    {
      sheet: 'Asignaturas',
      data: subjectsData,
      columns: [
        { width: 18 },
        { width: 20 },
        { width: 32 },
        { width: 10 },
        { width: 16 },
        { width: 44 },
        { width: 12 },
        { width: 14 },
        { width: 18 },
        { width: 26 },
        { width: 10 },
        { width: 10 },
        { width: 10 },
        { width: 11 },
        { width: 11 },
        { width: 28 },
        { width: 20 },
        { width: 20 },
      ],
    },
    {
      sheet: 'Aulas',
      data: roomsData,
      columns: [{ width: 16 }, { width: 20 }, { width: 32 }, { width: 18 }, { width: 12 }],
    },
    {
      sheet: 'Docentes',
      data: profsData,
      columns: [{ width: 16 }, { width: 28 }, { width: 36 }, { width: 12 }],
    },
  ]).toBlob();
  triggerDownload(blob, `horarios_facultad_${safeYear}.xlsx`);
}

export function exportScheduleCsv(state: AppState, semesterFilter?: SemesterId): void {
  const degMap = new Map(state.degrees.map((d) => [d.id, d]));
  const crsMap = new Map(state.courses.map((c) => [c.id, c]));
  const roomMap = new Map(state.rooms.map((r) => [r.id, r]));
  const profMap = new Map(state.professors.map((p) => [p.id, p]));
  const subMap = new Map(state.subjects.map((s) => [s.id, s]));

  const rows = state.sessions
    .filter((s) => !semesterFilter || s.semesterId === semesterFilter)
    .map((ses) => [
      degMap.get(ses.degreeId)?.shortName ?? ses.degreeId,
      crsMap.get(ses.courseId)?.fullTitle ?? ses.courseId,
      ses.semesterId,
      DAY_LABELS[ses.day],
      ses.slotId,
      subMap.get(ses.subjectId)?.code ?? '',
      subMap.get(ses.subjectId)?.name ?? ses.subjectId,
      roomMap.get(ses.roomId)?.name ?? ses.roomId,
      roomMap.get(ses.roomId)?.building ?? '',
      profMap.get(ses.professorId)?.name ?? '',
      ses.kind === 'gran_grupo'
        ? 'Gran grupo'
        : ses.kind === 'desdoblado'
        ? 'Grupo desdoblado'
        : 'Normal',
    ]);

  const headers = [
    'Titulacion',
    'Curso',
    'Semestre',
    'Dia',
    'Franja',
    'Codigo_Asignatura',
    'Asignatura',
    'Aula',
    'Edificio',
    'Docente',
    'Modalidad',
  ];

  const escapeCsv = (raw: string) => {
    const safe = sanitizeCellText(raw);
    if (/[",;\n\r]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
    return safe;
  };

  const csvBody = [
    headers.join(';'),
    ...rows.map((r) => r.map((cell) => escapeCsv(String(cell))).join(';')),
  ].join('\r\n');

  const blob = new Blob(['\uFEFF' + csvBody], { type: 'text/csv;charset=utf-8;' });
  triggerDownload(blob, `horarios_${semesterFilter ?? 'completo'}_${state.config.academicYear}.csv`);
}

export async function downloadImportTemplate(): Promise<void> {
  const blob = await writeXlsxFile([
    {
      sheet: 'Aulas',
      data: [
        makeHeaderRow(['Nombre', 'Edificio', 'Tipo', 'Capacidad']),
        [strCell('AULA A16'), strCell('Aulario del Obelisco'), strCell('Ordinaria'), numCell(60)],
        [
          strCell('Aula Informática 2'),
          strCell('Edificio FCEDU'),
          strCell('Aula informática'),
          numCell(45),
        ],
      ],
      columns: [{ width: 22 }, { width: 28 }, { width: 18 }, { width: 12 }],
    },
    {
      sheet: 'Docentes',
      data: [
        makeHeaderRow(['Nombre', 'Departamento', 'Horas_Max']),
        [strCell('Nombre y Apellidos (Ejemplo)'), strCell('Educación'), numCell(12)],
      ],
      columns: [{ width: 30 }, { width: 28 }, { width: 12 }],
    },
    {
      sheet: 'Asignaturas',
      data: [
        makeHeaderRow([
          'Curso',
          'Semestre',
          'Codigo_Asignatura',
          'Asignatura',
          'Color',
          'Bloques_Semana',
          'Tipo_Aula',
          'Docente',
          'Optativa',
          'Desdoble',
          'Gran_Grupo',
          'Desdoblado',
        ]),
        [
          strCell('PRIMERO DE EDUCACIÓN SOCIAL'),
          strCell('S1'),
          strCell('43801'),
          strCell('NUEVA ASIGNATURA DE EJEMPLO'),
          strCell('sky'),
          numCell(2),
          strCell('Ordinaria'),
          strCell('Nombre y Apellidos (Ejemplo)'),
          strCell('NO'),
          strCell('NO'),
          numCell(0),
          numCell(0),
        ],
      ],
      columns: [
        { width: 32 },
        { width: 10 },
        { width: 16 },
        { width: 36 },
        { width: 12 },
        { width: 15 },
        { width: 18 },
        { width: 28 },
        { width: 10 },
        { width: 10 },
        { width: 12 },
        { width: 12 },
      ],
    },
  ]).toBlob();
  triggerDownload(blob, 'plantilla_importacion_horarios_educ.xlsx');
}

// Parse RFC-4180 CSV supporting both `;` and `,` delimiters
function parseCsvText(text: string): Record<string, string>[] {
  const clean = text.replace(/^\uFEFF/, '');
  const lines: string[][] = [];
  let row: string[] = [];
  let field = '';
  let inQuotes = false;

  const firstLine = clean.split(/\r?\n/)[0] ?? '';
  const delim =
    (firstLine.match(/;/g)?.length ?? 0) >= (firstLine.match(/,/g)?.length ?? 0) ? ';' : ',';

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"' && clean[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delim) {
      row.push(field.trim());
      field = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && clean[i + 1] === '\n') i++;
      row.push(field.trim());
      if (row.some((cell) => cell.length > 0)) lines.push(row);
      row = [];
      field = '';
    } else {
      field += ch;
    }
  }
  row.push(field.trim());
  if (row.some((cell) => cell.length > 0)) lines.push(row);

  if (lines.length < 2) return [];
  const headers = lines[0];
  return lines.slice(1).map((vals) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, idx) => {
      if (h && h !== '__proto__' && h !== 'constructor' && h !== 'prototype') {
        obj[h] = vals[idx] ?? '';
      }
    });
    return obj;
  });
}

function matrixToRecords(matrix: unknown[][]): Record<string, string>[] {
  if (matrix.length < 2) return [];
  const headers = matrix[0].map((cell) => String(cell ?? '').trim());
  const rows: Record<string, string>[] = [];
  for (let i = 1; i < matrix.length; i++) {
    const line = matrix[i];
    const rec: Record<string, string> = {};
    let hasValue = false;
    headers.forEach((h, colIdx) => {
      if (!h || h === '__proto__' || h === 'constructor' || h === 'prototype') return;
      const val = String(line[colIdx] ?? '').trim();
      if (val) hasValue = true;
      rec[h] = val;
    });
    if (hasValue) rows.push(rec);
  }
  return rows;
}

export interface ParsedImportPreview {
  fileName: string;
  detectedFormat: 'tabular' | 'matrix' | 'mixed';
  rooms: Room[];
  professors: Professor[];
  subjects: Subject[];
  sessions: ScheduledSession[];
  warnings: string[];
}

export interface SmartImportOptions {
  fallbackCourseId?: string;
  fallbackSemesterId?: SemesterId;
}

function isMatrixSheet(matrix: unknown[][]): {
  isMatrix: boolean;
  headerRowIdx: number;
  dayCols: { colIdx: number; day: DayId }[];
  slotColIdx: number;
} {
  for (let r = 0; r < Math.min(matrix.length, 10); r++) {
    const row = matrix[r] ?? [];
    const dayCols: { colIdx: number; day: DayId }[] = [];
    row.forEach((cell, cIdx) => {
      const d = parseDay(cell);
      if (d && !dayCols.some((x) => x.day === d)) {
        dayCols.push({ colIdx: cIdx, day: d });
      }
    });
    if (dayCols.length >= 3) {
      const firstDayCol = Math.min(...dayCols.map((d) => d.colIdx));
      const slotColIdx = Math.max(0, firstDayCol - 1);
      return { isMatrix: true, headerRowIdx: r, dayCols, slotColIdx };
    }
  }
  return { isMatrix: false, headerRowIdx: -1, dayCols: [], slotColIdx: 0 };
}

export async function parseSpreadsheetFile(
  file: File,
  currentState: AppState,
  options?: SmartImportOptions
): Promise<ParsedImportPreview> {
  if (file.size > MAX_UPLOAD_BYTES) {
    throw new Error('El archivo supera el límite de seguridad de 5 MB.');
  }

  const sheets = new Map<string, Record<string, string>[]>();
  const rawMatrices = new Map<string, unknown[][]>();
  const isCsv = file.name.toLowerCase().endsWith('.csv');

  if (isCsv) {
    const text = await file.text();
    const records = parseCsvText(text);
    sheets.set('csv', records);
  } else {
    const parsedSheets = await readXlsxFile(file);
    for (const sh of parsedSheets) {
      const mat = sh.data as unknown[][];
      rawMatrices.set(sh.sheet, mat);
      sheets.set(sh.sheet, matrixToRecords(mat));
    }
  }

  const warnings: string[] = [];
  const rooms: Room[] = [];
  const professors: Professor[] = [];
  const subjects: Subject[] = [];
  const sessions: ScheduledSession[] = [];

  const existingRooms = [...currentState.rooms];
  const existingProfs = [...currentState.professors];
  const existingSubjects = [...currentState.subjects];
  const existingSessions = [...currentState.sessions];

  const findRoomByName = (name: string) =>
    [...existingRooms, ...rooms].find(
      (r) =>
        normalizeStr(r.name) === normalizeStr(name) ||
        normalizeStr(r.shortName) === normalizeStr(name)
    );

  const findProfByName = (name: string) =>
    [...existingProfs, ...professors].find((p) => normalizeStr(p.name) === normalizeStr(name));

  const findCourseByTitle = (title: string) => {
    const nt = normalizeStr(title);
    if (!nt) return undefined;
    return currentState.courses.find(
      (c) =>
        normalizeStr(c.fullTitle) === nt ||
        normalizeStr(c.label) === nt ||
        normalizeStr(c.id) === nt ||
        (c.groupCode && nt === normalizeStr(`${c.yearNumber}º${c.groupCode}`)) ||
        (c.groupCode && nt === normalizeStr(`${c.yearNumber}${c.groupCode}`)) ||
        normalizeStr(c.fullTitle).includes(nt)
    );
  };

  const getSheetJson = (names: string[]): Record<string, string>[] => {
    for (const [sName, rows] of sheets.entries()) {
      if (names.some((n) => normalizeStr(sName).includes(n))) {
        return rows;
      }
    }
    return [];
  };

  const stamp = Date.now();
  let hadTabular = false;
  let hadMatrix = false;

  // 1. Aulas (deduplicated by normalized name)
  const rawRooms = getSheetJson(['aula', 'room', 'espacio']);
  if (rawRooms.length > 0) hadTabular = true;
  rawRooms.forEach((row, idx) => {
    const name = pickCol(row, ['nombre', 'aula', 'espacio', 'room']);
    if (!name) return;
    const existing = findRoomByName(name);
    const id = pickCol(row, ['id']) || existing?.id || `room-imp-${stamp}-${idx}`;
    if (!rooms.some((r) => r.id === id)) {
      rooms.push({
        id,
        name,
        shortName: name,
        building: pickCol(row, ['edificio', 'building', 'centro']) || existing?.building || 'Aulario del Obelisco',
        type: parseRoomType(pickCol(row, ['tipo', 'type']) || existing?.type),
        capacity: Number(pickCol(row, ['capacidad', 'aforo', 'capacity'])) || existing?.capacity || 60,
      });
    }
  });

  // 2. Docentes (deduplicated by normalized name)
  const rawProfs = getSheetJson(['docent', 'profesor', 'teacher']);
  if (rawProfs.length > 0) hadTabular = true;
  rawProfs.forEach((row, idx) => {
    const name = pickCol(row, ['nombre', 'docente', 'profesor', 'profesora', 'teacher']);
    if (!name) return;
    const existing = findProfByName(name);
    const id = pickCol(row, ['id']) || existing?.id || `prof-imp-${stamp}-${idx}`;
    if (!professors.some((p) => p.id === id)) {
      professors.push({
        id,
        name,
        department: pickCol(row, ['departamento', 'area', 'department']) || existing?.department || 'Educación',
        maxWeeklyHours: Number(pickCol(row, ['horasmax', 'maxhoras', 'horas'])) || existing?.maxWeeklyHours || 12,
        availability: existing?.availability ?? {},
      });
    }
  });

  // 3. Asignaturas (tabular sheet)
  let rawSubjects = getSheetJson(['asignat', 'materi', 'subject']);
  if (rawSubjects.length === 0 && sheets.size === 1) {
    const onlyRows = Array.from(sheets.values())[0] ?? [];
    if (
      onlyRows.length > 0 &&
      (pickCol(onlyRows[0], ['bloquessemana', 'tipoaula', 'bloques']) !== '')
    ) {
      rawSubjects = onlyRows;
    }
  }
  if (rawSubjects.length > 0) hadTabular = true;

  rawSubjects.forEach((row, idx) => {
    const name = pickCol(row, ['asignatura', 'materia', 'nombre', 'subject']);
    if (!name) return;
    const courseTitle = pickCol(row, ['curso', 'grupo', 'course']);
    const matchedCourse =
      findCourseByTitle(courseTitle) ??
      currentState.courses.find((c) => c.id === options?.fallbackCourseId) ??
      currentState.courses[0];
    if (!matchedCourse) {
      warnings.push(`Asignatura "${name}": no se encontró el curso "${courseTitle}".`);
      return;
    }
    const semRaw = pickCol(row, ['semestre', 'cuatrimestre', 'periodo', 'sem']);
    const sem = semRaw ? parseSemester(semRaw) : (options?.fallbackSemesterId ?? 'S1');
    const existingByComposite = existingSubjects.find(
      (s) =>
        s.courseId === matchedCourse.id &&
        s.semesterId === sem &&
        normalizeStr(s.name) === normalizeStr(name)
    );
    const profName = pickCol(row, ['docente', 'profesor', 'profesora', 'teacher']);
    let matchedProf = profName ? findProfByName(profName) : undefined;
    if (profName && !matchedProf) {
      matchedProf = {
        id: `prof-auto-${stamp}-${professors.length}`,
        name: profName,
        department: 'Educación',
        maxWeeklyHours: 14,
        availability: {},
      };
      professors.push(matchedProf);
    }

    const hasDesdoble = normalizeStr(pickCol(row, ['desdoble'])) === 'si';
    const requiredRoomType = parseRoomType(pickCol(row, ['tipoaula', 'tipo']));
    const id =
      pickCol(row, ['id']) ||
      existingByComposite?.id ||
      `sub-imp-${stamp}-${idx}`;
    const mentionRaw = pickCol(row, ['mencion', 'mention']);
    const sharedKeyRaw = pickCol(row, ['clavecompartida', 'sharedofferkey', 'compartida']);
    const prefRoomName = pickCol(row, ['aulapreferente', 'preferredroom']);
    const desdRoomName = pickCol(row, ['auladesdoble', 'desdobladoroom']);
    const codeRaw = pickCol(row, ['codigoasignatura', 'codigo', 'cod', 'code']);
    const prefRoomObj = prefRoomName ? findRoomByName(prefRoomName) : undefined;
    const desdRoomObj = desdRoomName ? findRoomByName(desdRoomName) : undefined;

    if (!subjects.some((s) => s.id === id)) {
      subjects.push({
        id,
        code:
          codeRaw ||
          existingByComposite?.code ||
          resolveUlpgcSubjectCode(matchedCourse.degreeId, name),
        degreeId: matchedCourse.degreeId,
        courseId: matchedCourse.id,
        semesterId: sem,
        name,
        color: parseColor(pickCol(row, ['color']) || existingByComposite?.color || AUTO_COLORS[idx % AUTO_COLORS.length]),
        sessionsPerWeek: Number(pickCol(row, ['bloquessemana', 'bloques', 'sesiones'])) || 2,
        requiredRoomType,
        preferredRoomId: prefRoomObj?.id ?? existingByComposite?.preferredRoomId,
        desdobladoRoomId: desdRoomObj?.id ?? existingByComposite?.desdobladoRoomId,
        professorId: matchedProf?.id ?? existingByComposite?.professorId ?? '',
        isElective: normalizeStr(pickCol(row, ['optativa', 'electiva'])) === 'si',
        isMention: mentionRaw ? normalizeStr(mentionRaw) === 'si' : existingByComposite?.isMention,
        sharedOfferKey: sharedKeyRaw || existingByComposite?.sharedOfferKey,
        preferredParallelRoomId: existingByComposite?.preferredParallelRoomId,
        hasDesdoble,
        granGrupoSessions: hasDesdoble ? Number(pickCol(row, ['grangrupo']) || 1) || 1 : undefined,
        desdobladoSessions: hasDesdoble ? Number(pickCol(row, ['desdoblado']) || 2) || 2 : undefined,
        roomNote: existingByComposite?.roomNote ?? (requiredRoomType === 'informatica' ? '(aula informática)' : undefined),
      });
    }
  });

  // 4. Horarios (tabular sheet — auto-creates missing room/professor/subject cleanly)
  let rawSessions = getSheetJson(['horario', 'sesion', 'schedule']);
  if (rawSessions.length === 0 && sheets.size === 1) {
    const onlyRows = Array.from(sheets.values())[0] ?? [];
    if (
      onlyRows.length > 0 &&
      (pickCol(onlyRows[0], ['dia', 'day', 'diasemana']) !== '' ||
        pickCol(onlyRows[0], ['franja', 'hora', 'horario', 'tramo', 'slot']) !== '')
    ) {
      rawSessions = onlyRows;
    }
  }
  if (rawSessions.length > 0) hadTabular = true;

  rawSessions.forEach((row, idx) => {
    const subName = pickCol(row, ['asignatura', 'materia', 'subject']);
    const day = parseDay(pickCol(row, ['dia', 'day', 'diasemana']));
    const slotId = parseSlotId(pickCol(row, ['franja', 'hora', 'horario', 'tramo', 'slot', 'horas']));
    if (!subName || !day || !slotId) return;

    const semRaw = pickCol(row, ['semestre', 'cuatrimestre', 'periodo', 'sem']);
    const sem = semRaw ? parseSemester(semRaw) : (options?.fallbackSemesterId ?? 'S1');
    const crs =
      findCourseByTitle(pickCol(row, ['curso', 'grupo', 'course'])) ??
      currentState.courses.find((c) => c.id === options?.fallbackCourseId) ??
      currentState.courses[0];

    const subCodeRaw = pickCol(row, ['codigoasignatura', 'codigo', 'cod', 'code']);
    const allSubs = [...existingSubjects, ...subjects];
    let sub = allSubs.find(
      (s) =>
        s.semesterId === sem &&
        (!crs || s.courseId === crs.id) &&
        (normalizeStr(s.name) === normalizeStr(subName) ||
          (Boolean(subCodeRaw) && Boolean(s.code) && normalizeStr(s.code) === normalizeStr(subCodeRaw)))
    );

    const roomName = pickCol(row, ['aula', 'espacio', 'room', 'clase']);
    let rm = roomName ? findRoomByName(roomName) : undefined;
    if (roomName && !rm) {
      rm = {
        id: `room-auto-${stamp}-${rooms.length}`,
        name: roomName,
        shortName: roomName,
        building: pickCol(row, ['edificio', 'building']) || 'Edificio FCEDU',
        type: parseRoomType(roomName),
        capacity: 60,
      };
      rooms.push(rm);
    }

    const profName = pickCol(row, ['docente', 'profesor', 'profesora', 'teacher']);
    let pr = profName ? findProfByName(profName) : undefined;
    if (profName && !pr) {
      pr = {
        id: `prof-auto-${stamp}-${professors.length}`,
        name: profName,
        department: 'Educación',
        maxWeeklyHours: 14,
        availability: {},
      };
      professors.push(pr);
    }

    if (!sub && crs) {
      sub = {
        id: `sub-auto-${stamp}-${subjects.length}`,
        code: subCodeRaw || resolveUlpgcSubjectCode(crs.degreeId, subName),
        degreeId: crs.degreeId,
        courseId: crs.id,
        semesterId: sem,
        name: subName.toUpperCase(),
        color: AUTO_COLORS[subjects.length % AUTO_COLORS.length],
        sessionsPerWeek: 2,
        requiredRoomType: rm?.type ?? 'ordinaria',
        professorId: pr?.id ?? '',
        isElective: false,
        hasDesdoble: false,
      };
      subjects.push(sub);
    }
    if (!sub) return;

    const periodIdRaw = pickCol(row, ['tramoid', 'periodid', 'tramosemanas']);
    const sharedKeyRaw = pickCol(row, ['clavecompartida', 'sharedofferkey', 'compartida']);
    const parallelRoomRaw = pickCol(row, ['aulaparalela', 'parallelroomid']);
    const parallelRm = parallelRoomRaw ? findRoomByName(parallelRoomRaw) : undefined;
    const lockedNorm = normalizeStr(pickCol(row, ['fijado', 'bloqueado', 'locked']));
    const isLocked = lockedNorm === 'si' || lockedNorm === 'true' || lockedNorm === '1' || lockedNorm === 'yes';

    const existingSes = existingSessions.find(
      (s) =>
        s.courseId === sub!.courseId &&
        s.semesterId === sem &&
        s.day === day &&
        s.slotId === slotId &&
        s.subjectId === sub!.id &&
        (!periodIdRaw || s.periodId === periodIdRaw)
    );
    const id = existingSes?.id ?? `ses-imp-${stamp}-${idx}`;
    const courseObj = currentState.courses.find((c) => c.id === sub!.courseId);
    const roomId =
      rm?.id ??
      existingSes?.roomId ??
      courseObj?.semesters[sem]?.defaultRoomId ??
      currentState.rooms[0]?.id ??
      '';
    const hasParallel = Boolean(
      courseObj?.semesters[sem]?.parallelRoomIds &&
        courseObj.semesters[sem].parallelRoomIds!.length > 1
    );

    if (!sessions.some((s) => s.id === id)) {
      sessions.push({
        id,
        degreeId: sub.degreeId,
        courseId: sub.courseId,
        semesterId: sem,
        subjectId: sub.id,
        day,
        slotId,
        roomId,
        parallelRoomId:
          parallelRm?.id ??
          (parallelRoomRaw || undefined) ??
          existingSes?.parallelRoomId ??
          (hasParallel ? roomId : undefined),
        sharedOfferKey: sharedKeyRaw || existingSes?.sharedOfferKey || sub.sharedOfferKey,
        periodId: periodIdRaw || existingSes?.periodId,
        professorId: pr?.id ?? sub.professorId,
        kind: parseKind(pickCol(row, ['modalidad', 'tipo', 'grupo'])),
        locked: isLocked,
      });
    }
  });

  // 5. Weekly Grid / Matrix Sheets Auto-Parser (e.g. faculty timetable spreadsheets with LUNES..VIERNES columns)
  for (const [sheetName, matrix] of rawMatrices.entries()) {
    const info = isMatrixSheet(matrix);
    if (!info.isMatrix) continue;
    hadMatrix = true;

    // Look for course title & semester clues in rows above header or in sheet name
    const headerContext = matrix
      .slice(0, info.headerRowIdx)
      .flat()
      .map((c) => String(c ?? '').trim())
      .filter(Boolean)
      .join(' ');
    const semFromSheet: SemesterId = detectMatrixSemester(
      sheetName,
      headerContext,
      options?.fallbackSemesterId ?? 'S1'
    );

    const targetCourse =
      findCourseByTitle(sheetName) ??
      currentState.courses.find((c) =>
        normalizeStr(headerContext).includes(normalizeStr(c.fullTitle))
      ) ??
      currentState.courses.find((c) => c.id === options?.fallbackCourseId) ??
      currentState.courses[0];

    if (!targetCourse) continue;
    const defaultRoomId =
      targetCourse.semesters[semFromSheet]?.defaultRoomId ?? currentState.rooms[0]?.id ?? '';

    const subjectCountMap = new Map<string, number>();

    for (let r = info.headerRowIdx + 1; r < matrix.length; r++) {
      const row = matrix[r] ?? [];
      const rawSlot = row[info.slotColIdx] ?? row[0];
      const slotId = parseSlotId(rawSlot);
      if (!/^\d{1,2}-\d{1,2}$/.test(slotId)) continue;

      for (const { colIdx, day } of info.dayCols) {
        const rawCell = String(row[colIdx] ?? '').trim();
        if (!rawCell) continue;

        const cleanName = rawCell
          .replace(/\(grupo desdoblado\)/gi, '')
          .replace(/\(gran grupo\)/gi, '')
          .replace(/\(desdoble\)/gi, '')
          .replace(/\(aula inform[aá]tica\)/gi, '')
          .replace(/\s+/g, ' ')
          .trim();
        if (!cleanName) continue;

        const kind: SessionKind = /desdobl/i.test(rawCell)
          ? 'desdoblado'
          : /gran grupo/i.test(rawCell)
          ? 'gran_grupo'
          : 'normal';
        const isInfo = /inform[aá]tic/i.test(rawCell);

        const allSubs = [...existingSubjects, ...subjects];
        let sub = allSubs.find(
          (s) =>
            s.courseId === targetCourse.id &&
            s.semesterId === semFromSheet &&
            normalizeStr(s.name) === normalizeStr(cleanName)
        );
        if (!sub) {
          const normName = normalizeStr(cleanName);
          const inheritedProfSub =
            allSubs.find(
              (s) =>
                s.degreeId === targetCourse.degreeId &&
                s.semesterId === semFromSheet &&
                normalizeStr(s.name) === normName &&
                Boolean(s.professorId)
            ) ??
            allSubs.find(
              (s) =>
                s.degreeId === targetCourse.degreeId &&
                normalizeStr(s.name) === normName &&
                Boolean(s.professorId)
            ) ??
            allSubs.find((s) => normalizeStr(s.name) === normName && Boolean(s.professorId));

          sub = {
            id: `sub-mat-${stamp}-${subjects.length}`,
            code: resolveUlpgcSubjectCode(targetCourse.degreeId, cleanName),
            degreeId: targetCourse.degreeId,
            courseId: targetCourse.id,
            semesterId: semFromSheet,
            name: cleanName.toUpperCase(),
            color: AUTO_COLORS[subjects.length % AUTO_COLORS.length],
            sessionsPerWeek: 2,
            requiredRoomType: isInfo ? 'informatica' : 'ordinaria',
            professorId: inheritedProfSub?.professorId ?? '',
            isElective: false,
            hasDesdoble: kind !== 'normal',
            roomNote: isInfo ? '(aula informática)' : undefined,
          };
          subjects.push(sub);
        }

        subjectCountMap.set(sub.id, (subjectCountMap.get(sub.id) ?? 0) + 1);

        const infRoom = isInfo
          ? [...existingRooms, ...rooms].find((rm) => rm.type === 'informatica')
          : undefined;

        sessions.push({
          id: `ses-mat-${stamp}-${sessions.length}`,
          degreeId: targetCourse.degreeId,
          courseId: targetCourse.id,
          semesterId: semFromSheet,
          subjectId: sub.id,
          day,
          slotId,
          roomId: infRoom?.id ?? defaultRoomId,
          professorId: sub.professorId,
          kind,
        });
      }
    }

    // Sync inferred sessionsPerWeek for newly created matrix subjects
    for (const sub of subjects) {
      const cnt = subjectCountMap.get(sub.id);
      if (cnt && sub.id.startsWith('sub-mat-')) {
        sub.sessionsPerWeek = cnt;
      }
    }
  }

  if (rooms.length === 0 && professors.length === 0 && subjects.length === 0 && sessions.length === 0) {
    warnings.push(
      'No se detectaron hojas tabulares ni cuadrantes semanales (LUNES–VIERNES) compatibles. Descarga la plantilla Excel como referencia.'
    );
  }

  const detectedFormat: ParsedImportPreview['detectedFormat'] =
    hadMatrix && hadTabular ? 'mixed' : hadMatrix ? 'matrix' : 'tabular';

  return {
    fileName: file.name,
    detectedFormat,
    rooms,
    professors,
    subjects,
    sessions,
    warnings,
  };
}

export function detectMatrixSemester(
  sheetName: string,
  headerContext: string,
  fallback: SemesterId
): SemesterId {
  const combined = `${normalizeStr(sheetName)} ${normalizeStr(headerContext)}`;
  if (
    /\bs2\b|segundo\s*semestre|2[oºa]?\s*semestre|2[oº]?\s*sem\b|cuatrimestre\s*2|semestre\s*2/.test(
      combined
    )
  ) {
    return 'S2';
  }
  if (
    /\bs1\b|primer\s*semestre|1[erºa]*\s*semestre|1[erº]?\s*sem\b|cuatrimestre\s*1|semestre\s*1/.test(
      combined
    )
  ) {
    return 'S1';
  }
  return fallback;
}

function parsePracticumExcludedWeeks(notes: Array<string | undefined>): number[] {
  const excluded = new Set<number>();
  for (const raw of notes) {
    if (!raw) continue;
    const norm = normalizeStr(raw);
    if (!norm.includes('practicum')) continue;
    const match = norm.match(/semanas?\s*(\d{1,2})\s*(?:-|a|al)\s*(\d{1,2})/);
    if (match) {
      const start = Math.max(1, Number(match[1]));
      const end = Math.min(15, Number(match[2]));
      for (let w = start; w <= end; w++) excluded.add(w);
    }
  }
  return Array.from(excluded).sort((a, b) => a - b);
}

const SPANISH_MONTHS: Record<string, number> = {
  enero: 0,
  febrero: 1,
  marzo: 2,
  abril: 3,
  mayo: 4,
  junio: 5,
  julio: 6,
  agosto: 7,
  septiembre: 8,
  octubre: 9,
  noviembre: 10,
  diciembre: 11,
};

function parseSpanishDateRange(
  text: string | undefined,
  baseYear: number,
  semesterId: SemesterId
): { start: Date; end: Date } | null {
  if (!text) return null;
  const norm = normalizeStr(text).toLowerCase();
  const yearForMonth = (m: number) => (semesterId === 'S1' && m >= 7 ? baseYear : baseYear + 1);

  // Format 1: "del 29 de marzo al 21 de mayo"
  const fullMatch = norm.match(
    /del?\s+(\d{1,2})\s+de\s+([a-z]+)\s+al?\s+(\d{1,2})\s+de\s+([a-z]+)/
  );
  if (fullMatch) {
    const d1 = Number(fullMatch[1]);
    const m1 = SPANISH_MONTHS[fullMatch[2]];
    const d2 = Number(fullMatch[3]);
    const m2 = SPANISH_MONTHS[fullMatch[4]];
    if (m1 !== undefined && m2 !== undefined) {
      return {
        start: new Date(Date.UTC(yearForMonth(m1), m1, d1)),
        end: new Date(Date.UTC(yearForMonth(m2), m2, d2)),
      };
    }
  }

  // Format 2: "del 17 al 21 de mayo"
  const sameMonthMatch = norm.match(/del?\s+(\d{1,2})\s+al?\s+(\d{1,2})\s+de\s+([a-z]+)/);
  if (sameMonthMatch) {
    const d1 = Number(sameMonthMatch[1]);
    const d2 = Number(sameMonthMatch[2]);
    const m = SPANISH_MONTHS[sameMonthMatch[3]];
    if (m !== undefined) {
      const y = yearForMonth(m);
      return {
        start: new Date(Date.UTC(y, m, d1)),
        end: new Date(Date.UTC(y, m, d2)),
      };
    }
  }

  return null;
}

function parseIsoUtcDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso.trim());
  if (!m) return null;
  return new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
}

function firstWeekdayOnOrAfter(startDate: Date, targetJsDay: number): Date {
  // targetJsDay: 1=Mon..5=Fri
  const curDay = startDate.getUTCDay();
  const delta = (targetJsDay - curDay + 7) % 7;
  return new Date(startDate.getTime() + delta * 86400000);
}

// Export valid RFC-5545 iCalendar (.ics) for Google Calendar / Outlook / Apple Calendar
// Deduplicates sharedOfferKey for professors, reads real ULPGC date bounds (weeksSubLabel / semester dateRange),
// and emits EXDATE for Prácticum weeks AND configured non-teaching holidays (Semana Santa, festivos).
export function buildIcsCalendarContent(
  state: AppState,
  semesterId: SemesterId,
  filter: { type: 'course' | 'professor'; id: string }
): string {
  const jsDayByDayId: Record<DayId, number> = {
    LUNES: 1,
    MARTES: 2,
    MIERCOLES: 3,
    JUEVES: 4,
    VIERNES: 5,
  };
  const icsDay: Record<DayId, string> = {
    LUNES: 'MO',
    MARTES: 'TU',
    MIERCOLES: 'WE',
    JUEVES: 'TH',
    VIERNES: 'FR',
  };

  const baseYear = parseInt(state.config.academicYear.split('-')[0] ?? '2026', 10) || 2026;
  const parsedSemRange = parseSpanishDateRange(
    state.config.semesters[semesterId].dateRange,
    baseYear,
    semesterId
  );
  const semStartDate =
    parsedSemRange?.start ??
    (semesterId === 'S1'
      ? new Date(Date.UTC(baseYear, 8, 9))
      : new Date(Date.UTC(baseYear + 1, 1, 1)));
  const semEndDate =
    parsedSemRange?.end ??
    (semesterId === 'S1'
      ? new Date(Date.UTC(baseYear, 11, 22))
      : new Date(Date.UTC(baseYear + 1, 4, 21)));

  // Monday of week 1 containing semStartDate (for week-number calculations when no explicit dates exist)
  const startDow = semStartDate.getUTCDay();
  const diffToMonday = startDow === 0 ? -6 : 1 - startDow;
  const week1Monday = new Date(semStartDate.getTime() + diffToMonday * 86400000);

  // Collect configured non-teaching holiday dates for this semester
  const holidayDates: Date[] = [];
  const fullHolidayWeekMondays = new Set<number>();
  for (const nt of state.config.nonTeachingPeriods ?? []) {
    if (nt.semesterId !== semesterId) continue;
    const d1 = parseIsoUtcDate(nt.startDate);
    const d2 = parseIsoUtcDate(nt.endDate);
    if (!d1 || !d2 || d2 < d1) continue;
    let weekdayCount = 0;
    for (let t = d1.getTime(); t <= d2.getTime(); t += 86400000) {
      const d = new Date(t);
      const dow = d.getUTCDay();
      if (dow >= 1 && dow <= 5) {
        holidayDates.push(d);
        weekdayCount++;
      }
    }
    if (weekdayCount >= 5) {
      const mDow = d1.getUTCDay();
      const mon = new Date(d1.getTime() + (mDow === 0 ? -6 : 1 - mDow) * 86400000);
      fullHolidayWeekMondays.add(mon.getTime());
    }
  }

  // Helper: map teaching week number (1..15) to real calendar Monday, skipping full-week vacations (e.g. Semana Santa)
  const getTeachingWeekMonday = (weekNum: number): Date => {
    let cur = new Date(week1Monday.getTime());
    let teachingCount = 1;
    while (teachingCount < weekNum) {
      cur = new Date(cur.getTime() + 7 * 86400000);
      if (!fullHolidayWeekMondays.has(cur.getTime())) {
        teachingCount++;
      }
    }
    return cur;
  };

  const pad = (n: number) => String(n).padStart(2, '0');
  const fmtDate = (d: Date, hour: number) =>
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(hour)}0000`;
  const fmtUntilUtc = (d: Date) =>
    `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T235959Z`;

  const subMap = new Map(state.subjects.map((s) => [s.id, s]));
  const roomMap = new Map(state.rooms.map((r) => [r.id, r]));
  const profMap = new Map(state.professors.map((p) => [p.id, p]));
  const courseMap = new Map(state.courses.map((c) => [c.id, c]));
  const slotMap = new Map(state.config.timeSlots.map((t) => [t.id, t]));

  const rawFiltered = state.sessions.filter((s) => {
    if (s.semesterId !== semesterId) return false;
    return filter.type === 'course' ? s.courseId === filter.id : s.professorId === filter.id;
  });

  // For professor exports, deduplicate cross-group sharedOfferKey sessions and list all participating groups
  const filteredSessions =
    filter.type === 'professor' ? deduplicateSharedSessions(rawFiltered) : rawFiltered;

  const escapeIcs = (str: string) =>
    str.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ULPGC eDUC//Gestor Horario//ES',
    'CALSCALE:GREGORIAN',
    `X-WR-CALNAME:${escapeIcs(`Horario ${state.config.facultyAcronym} ${semesterId}`)}`,
    'X-WR-TIMEZONE:Atlantic/Canary',
  ];

  const dtStamp = `${new Date().toISOString().replace(/[-:]/g, '').split('.')[0]}Z`;

  filteredSessions.forEach((ses, idx) => {
    const sub = subMap.get(ses.subjectId);
    const rm = roomMap.get(ses.roomId);
    const pr = profMap.get(ses.professorId);
    const crs = courseMap.get(ses.courseId);
    const slot = slotMap.get(ses.slotId);
    if (!sub || !slot) return;

    const semCfg = crs?.semesters[semesterId];
    const matchedPeriod = ses.periodId
      ? semCfg?.weekPeriods?.find((p) => p.id === ses.periodId)
      : undefined;
    const [startWeek, endWeek] = getSessionWeekRange(crs, ses);

    // Prefer explicit real ULPGC date range from weeksSubLabel (period or semester) before week-number math
    const explicitRange =
      parseSpanishDateRange(matchedPeriod?.weeksSubLabel, baseYear, semesterId) ??
      parseSpanishDateRange(semCfg?.weeksSubLabel, baseYear, semesterId);

    const rangeStart =
      explicitRange?.start ??
      (startWeek <= 1 ? semStartDate : getTeachingWeekMonday(startWeek));
    const rangeEnd =
      explicitRange?.end ??
      (endWeek >= 15
        ? semEndDate
        : new Date(getTeachingWeekMonday(endWeek).getTime() + 6 * 86400000));

    const targetJsDay = jsDayByDayId[ses.day];
    const evDate = firstWeekdayOnOrAfter(rangeStart, targetJsDay);
    if (evDate > rangeEnd) return;

    const untilStr = fmtUntilUtc(rangeEnd);

    const sharedGroupsLabel =
      filter.type === 'professor' && ses.sharedOfferKey
        ? rawFiltered
            .filter(
              (r) =>
                r.sharedOfferKey === ses.sharedOfferKey &&
                r.day === ses.day &&
                r.slotId === ses.slotId
            )
            .map((r) => courseMap.get(r.courseId)?.fullTitle)
            .filter(Boolean)
            .join(', ')
        : crs?.fullTitle ?? '';

    const summary =
      ses.kind === 'desdoblado'
        ? `${sub.name} (Desdoble)`
        : ses.kind === 'gran_grupo'
        ? `${sub.name} (Gran grupo)`
        : sub.name;
    const location = rm ? `${rm.name} (${rm.building})` : '';
    const desc = [
      sub.code ? `Código ULPGC: ${sub.code}` : '',
      sharedGroupsLabel ? `Grupo(s): ${sharedGroupsLabel}` : '',
      pr ? `Docente: ${pr.name}` : '',
      `Semestre: ${state.config.semesters[semesterId].name} (Semanas ${startWeek}-${endWeek})`,
    ]
      .filter(Boolean)
      .join(' | ');

    // Build RFC-5545 EXDATE set: Prácticum weeks + configured ULPGC holidays falling on this weekday
    const exDateSet = new Set<string>();
    const practWeeks = parsePracticumExcludedWeeks([semCfg?.headerNote, semCfg?.postTableNote]);
    for (const w of practWeeks) {
      if (w >= startWeek && w <= endWeek) {
        const mon = getTeachingWeekMonday(w);
        const d = new Date(mon.getTime() + (targetJsDay - 1) * 86400000);
        if (d >= evDate && d <= rangeEnd) {
          exDateSet.add(fmtDate(d, slot.startHour));
        }
      }
    }
    for (const hd of holidayDates) {
      if (hd.getUTCDay() === targetJsDay && hd >= evDate && hd <= rangeEnd) {
        exDateSet.add(fmtDate(hd, slot.startHour));
      }
    }
    const exDates = Array.from(exDateSet).sort();

    lines.push(
      'BEGIN:VEVENT',
      `UID:${ses.id}-${idx}@educ.ulpgc.es`,
      `DTSTAMP:${dtStamp}`,
      `DTSTART;TZID=Atlantic/Canary:${fmtDate(evDate, slot.startHour)}`,
      `DTEND;TZID=Atlantic/Canary:${fmtDate(evDate, slot.endHour)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${icsDay[ses.day]};UNTIL=${untilStr}`
    );
    if (exDates.length > 0) {
      lines.push(`EXDATE;TZID=Atlantic/Canary:${exDates.join(',')}`);
    }
    lines.push(
      `SUMMARY:${escapeIcs(summary)}`,
      `LOCATION:${escapeIcs(location)}`,
      `DESCRIPTION:${escapeIcs(desc)}`,
      'END:VEVENT'
    );
  });

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function exportIcsCalendar(
  state: AppState,
  semesterId: SemesterId,
  filter: { type: 'course' | 'professor'; id: string }
): void {
  const courseMap = new Map(state.courses.map((c) => [c.id, c]));
  const profMap = new Map(state.professors.map((p) => [p.id, p]));
  const icsContent = buildIcsCalendarContent(state, semesterId, filter);

  const label =
    filter.type === 'course'
      ? (courseMap.get(filter.id)?.fullTitle ?? filter.id)
      : (profMap.get(filter.id)?.name ?? filter.id);
  const safeName = label
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');

  const blob = new Blob([icsContent], { type: 'text/calendar;charset=utf-8;' });
  triggerDownload(blob, `horario_${safeName}_${semesterId}.ics`);
}

// =========================================================================
// EXPORTABLE TECHNICAL & ACADEMIC AUDIT REPORTS (EXCEL + PRINTABLE HTML)
// =========================================================================
export async function exportAuditReportExcel(
  state: AppState,
  semesterId: SemesterId
): Promise<void> {
  const conflicts = detectConflicts(state, semesterId);
  const metrics = computeScheduleMetrics(state, semesterId);
  const semSessions = state.sessions.filter((s) => s.semesterId === semesterId);
  const maxRoomHours = state.config.activeDays.length * state.config.timeSlots.length * 2;
  const errors = conflicts.filter((c) => c.severity === 'error');
  const warnings = conflicts.filter((c) => c.severity === 'warning');

  const summarySheet: Row[] = [
    makeHeaderRow(['Indicador_CB_CTT', 'Valor']),
    [strCell('Facultad'), strCell(`${state.config.facultyName} (${state.config.facultyAcronym})`)],
    [strCell('Curso académico'), strCell(state.config.academicYear)],
    [strCell('Semestre auditado'), strCell(`${semesterId} — ${state.config.semesters[semesterId].name}`)],
    [strCell('Titulaciones'), numCell(state.degrees.length)],
    [strCell('Cursos / grupos'), numCell(state.courses.length)],
    [strCell('Aulas totales'), numCell(state.rooms.length)],
    [strCell('Docentes totales'), numCell(state.professors.length)],
    [strCell('Bloques físicos semanales'), numCell(deduplicateSharedSessions(semSessions).length)],
    [strCell('Errores críticos (solapamientos / restricciones duras)'), numCell(errors.length)],
    [strCell('Avisos (aforo, sobrecarga, pendientes)'), numCell(warnings.length)],
    [strCell('Huecos muertos alumnado (Mañana)'), numCell(metrics.morningStudentGaps ?? metrics.studentGaps)],
    [strCell('Huecos muertos alumnado (Tarde)'), numCell(metrics.afternoonStudentGaps ?? 0)],
    [strCell('Cambios edificio alumnado (Obelisco <-> FCEDU)'), numCell(metrics.studentBuildingSwitches)],
    [strCell('Cambios edificio docentes'), numCell(metrics.profBuildingSwitches)],
    [strCell('Asignaturas con aulas inestables'), numCell(metrics.roomInstabilityCount)],
    [strCell('Docentes con sobrecarga semanal'), numCell(metrics.overloadedProfessors ?? 0)],
    [strCell('Franjas preferentes docentes cumplidas'), numCell(metrics.preferredSlotsHit)],
    [strCell('Penalización compuesta CB-CTT'), numCell(metrics.objectivePenalty)],
  ];

  const conflictsSheet: Row[] = [
    makeHeaderRow(['Severidad', 'Tipo', 'Semestre', 'Dia', 'Franja', 'Titulo', 'Detalle']),
    ...(conflicts.length > 0
      ? conflicts.map((c) => [
          strCell(c.severity === 'error' ? 'ERROR' : 'AVISO'),
          strCell(c.type),
          strCell(c.semesterId),
          strCell(c.day ? DAY_LABELS[c.day] : ''),
          strCell(c.slotId ?? ''),
          strCell(c.title),
          strCell(c.detail),
        ])
      : [[strCell('OK'), strCell('none'), strCell(semesterId), strCell(''), strCell(''), strCell('Sin incidencias detectadas'), strCell('0 errores y 0 avisos en el semestre.')]]),
  ];

  const byRoom = new Map<string, ScheduledSession[]>();
  const byProf = new Map<string, ScheduledSession[]>();
  for (const s of semSessions) {
    const rl = byRoom.get(s.roomId) ?? [];
    rl.push(s);
    byRoom.set(s.roomId, rl);
    if (s.professorId) {
      const pl = byProf.get(s.professorId) ?? [];
      pl.push(s);
      byProf.set(s.professorId, pl);
    }
  }

  const roomHoursMap = getRoomSemesterHoursMap(state, semesterId);
  const roomsSheet: Row[] = [
    makeHeaderRow(['Aula', 'Edificio', 'Tipo', 'Capacidad', 'Horas_Semanales', 'Ocupacion_Pct']),
    ...state.rooms
      .map((r) => {
        const hrs = roomHoursMap.get(r.id) ?? 0;
        const pct = maxRoomHours > 0 ? Math.round((hrs / maxRoomHours) * 100) : 0;
        return { r, hrs, pct };
      })
      .sort((a, b) => b.hrs - a.hrs)
      .map(({ r, hrs, pct }) => [
        strCell(r.name),
        strCell(r.building),
        strCell(ROOM_TYPE_LABELS[r.type]),
        numCell(r.capacity),
        numCell(hrs),
        numCell(pct),
      ]),
  ];

  const profHoursMap = getProfessorSemesterHoursMap(state, semesterId);
  const profsSheet: Row[] = [
    makeHeaderRow(['Docente', 'Departamento', 'Horas_Asignadas', 'Max_Semanal', 'Uso_Pct', 'Estado']),
    ...state.professors
      .map((p) => {
        const hrs = profHoursMap.get(p.id) ?? 0;
        const pct = p.maxWeeklyHours > 0 ? Math.round((hrs / p.maxWeeklyHours) * 100) : 0;
        return { p, hrs, pct };
      })
      .sort((a, b) => b.pct - a.pct || b.hrs - a.hrs)
      .map(({ p, hrs, pct }) => [
        strCell(p.name),
        strCell(p.department),
        numCell(hrs),
        numCell(p.maxWeeklyHours),
        numCell(pct),
        strCell(pct > 100 ? 'SOBRECARGA' : pct >= 85 ? 'ALTA' : 'EQUILIBRADA'),
      ]),
  ];

  const safeYear = state.config.academicYear.replace(/[^0-9a-zA-Z-_]/g, '_');
  const blob = await writeXlsxFile([
    { sheet: 'Resumen_CB_CTT', data: summarySheet, columns: [{ width: 46 }, { width: 32 }] },
    {
      sheet: 'Incidencias',
      data: conflictsSheet,
      columns: [{ width: 10 }, { width: 22 }, { width: 10 }, { width: 12 }, { width: 10 }, { width: 34 }, { width: 60 }],
    },
    {
      sheet: 'Ocupacion_Aulas',
      data: roomsSheet,
      columns: [{ width: 24 }, { width: 28 }, { width: 18 }, { width: 12 }, { width: 16 }, { width: 15 }],
    },
    {
      sheet: 'Carga_Docente',
      data: profsSheet,
      columns: [{ width: 32 }, { width: 34 }, { width: 16 }, { width: 14 }, { width: 12 }, { width: 16 }],
    },
  ]).toBlob();

  triggerDownload(blob, `auditoria_horarios_educ_${semesterId}_${safeYear}.xlsx`);
}

export function exportAuditReportHtml(state: AppState, semesterId: SemesterId): void {
  const esc = (s: string) =>
    s
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');

  const conflicts = detectConflicts(state, semesterId);
  const metrics = computeScheduleMetrics(state, semesterId);
  const semSessions = state.sessions.filter((s) => s.semesterId === semesterId);
  const errors = conflicts.filter((c) => c.severity === 'error');
  const warnings = conflicts.filter((c) => c.severity === 'warning');
  const maxRoomHours = state.config.activeDays.length * state.config.timeSlots.length * 2;

  const byRoom = new Map<string, ScheduledSession[]>();
  const byProf = new Map<string, ScheduledSession[]>();
  for (const s of semSessions) {
    const rl = byRoom.get(s.roomId) ?? [];
    rl.push(s);
    byRoom.set(s.roomId, rl);
    if (s.professorId) {
      const pl = byProf.get(s.professorId) ?? [];
      pl.push(s);
      byProf.set(s.professorId, pl);
    }
  }

  const roomHoursMap = getRoomSemesterHoursMap(state, semesterId);
  const topRooms = state.rooms
    .map((r) => {
      const hrs = roomHoursMap.get(r.id) ?? 0;
      const pct = maxRoomHours > 0 ? Math.round((hrs / maxRoomHours) * 100) : 0;
      return { r, hrs, pct };
    })
    .sort((a, b) => b.hrs - a.hrs)
    .slice(0, 15);

  const profHoursMap = getProfessorSemesterHoursMap(state, semesterId);
  const topProfs = state.professors
    .map((p) => {
      const hrs = profHoursMap.get(p.id) ?? 0;
      const pct = p.maxWeeklyHours > 0 ? Math.round((hrs / p.maxWeeklyHours) * 100) : 0;
      return { p, hrs, pct };
    })
    .sort((a, b) => b.pct - a.pct || b.hrs - a.hrs)
    .slice(0, 15);

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Informe de Auditoría Horaria · ${esc(state.config.facultyAcronym)} ${esc(semesterId)}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; color: #0f172a; margin: 32px auto; max-width: 920px; padding: 0 20px; line-height: 1.5; }
    header { border-bottom: 2px solid #005A8C; padding-bottom: 14px; margin-bottom: 24px; display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; }
    h1 { font-size: 20px; margin: 0; color: #005A8C; }
    h2 { font-size: 14px; text-transform: uppercase; letter-spacing: 0.04em; color: #334155; margin: 28px 0 10px; border-bottom: 1px solid #e2e8f0; padding-bottom: 4px; }
    .meta { font-size: 12px; color: #475569; }
    .kpis { display: grid; grid-template-columns: repeat(4, 1fr); gap: 12px; margin-bottom: 20px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; }
    .kpi-label { font-size: 11px; color: #64748b; }
    .kpi-val { font-size: 20px; font-weight: 700; font-family: ui-monospace, SFMono-Regular, monospace; margin-top: 2px; }
    .ok { color: #15803d; } .err { color: #b91c1c; } .warn { color: #b45309; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; margin-top: 8px; }
    th, td { border: 1px solid #cbd5e1; padding: 6px 10px; text-align: left; }
    th { background: #f8fafc; font-weight: 600; }
    .num { text-align: right; font-family: ui-monospace, SFMono-Regular, monospace; }
    @media print { body { margin: 12mm; } .no-print { display: none; } }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>INFORME DE AUDITORÍA ACADÉMICA Y TÉCNICA (CB-CTT)</h1>
      <div class="meta">${esc(state.config.universityName)} · ${esc(state.config.facultyName)}</div>
      <div class="meta">Curso ${esc(state.config.academicYear)} · ${esc(state.config.semesters[semesterId].name)} (${esc(state.config.semesters[semesterId].dateRange)})</div>
    </div>
    <div class="meta" style="text-align:right">
      Generado: ${esc(new Date().toLocaleString('es-ES'))}<br/>
      <button class="no-print" onclick="window.print()" style="margin-top:6px;padding:6px 12px;background:#005A8C;color:#fff;border:none;border-radius:6px;cursor:pointer;font-size:12px;">Imprimir / Guardar PDF</button>
    </div>
  </header>

  <div class="kpis">
    <div class="kpi"><div class="kpi-label">Errores críticos</div><div class="kpi-val ${errors.length === 0 ? 'ok' : 'err'}">${errors.length}</div></div>
    <div class="kpi"><div class="kpi-label">Avisos activos</div><div class="kpi-val ${warnings.length === 0 ? 'ok' : 'warn'}">${warnings.length}</div></div>
    <div class="kpi"><div class="kpi-label">Huecos Mañana / Tarde</div><div class="kpi-val">${metrics.morningStudentGaps ?? metrics.studentGaps} / ${metrics.afternoonStudentGaps ?? 0}</div></div>
    <div class="kpi"><div class="kpi-label">Penalización CB-CTT</div><div class="kpi-val">${metrics.objectivePenalty}</div></div>
  </div>

  <h2>1. Resumen de calidad y restricciones</h2>
  <table>
    <tbody>
      <tr><td>Titulaciones / Cursos / Aulas / Docentes</td><td class="num">${state.degrees.length} / ${state.courses.length} / ${state.rooms.length} / ${state.professors.length}</td></tr>
      <tr><td>Bloques físicos semanales programados</td><td class="num">${deduplicateSharedSessions(semSessions).length}</td></tr>
      <tr><td>Cambios de edificio consecutivos (Alumnado / Profesorado)</td><td class="num">${metrics.studentBuildingSwitches} / ${metrics.profBuildingSwitches}</td></tr>
      <tr><td>Asignaturas con aulas inestables</td><td class="num">${metrics.roomInstabilityCount}</td></tr>
      <tr><td>Docentes por encima del límite semanal</td><td class="num">${metrics.overloadedProfessors ?? 0}</td></tr>
      <tr><td>Franjas preferentes del profesorado respetadas</td><td class="num">${metrics.preferredSlotsHit}</td></tr>
    </tbody>
  </table>

  <h2>2. Incidencias detectadas (${conflicts.length})</h2>
  ${
    conflicts.length === 0
      ? '<p class="ok"><strong>0 errores y 0 avisos:</strong> el cuadrante cumple todas las restricciones duras y de equilibrio en toda la facultad.</p>'
      : `<table><thead><tr><th>Severidad</th><th>Franja</th><th>Incidencia</th><th>Detalle</th></tr></thead><tbody>${conflicts
          .map(
            (c) =>
              `<tr><td><strong>${c.severity === 'error' ? 'ERROR' : 'AVISO'}</strong></td><td>${esc(c.day ? `${DAY_LABELS[c.day]} ${c.slotId ?? ''}` : c.semesterId)}</td><td>${esc(c.title)}</td><td>${esc(c.detail)}</td></tr>`
          )
          .join('')}</tbody></table>`
  }

  <h2>3. Ocupación de aulas (Top 15)</h2>
  <table>
    <thead><tr><th>Aula</th><th>Edificio</th><th>Tipo</th><th class="num">Capacidad</th><th class="num">Horas/sem</th><th class="num">Ocupación</th></tr></thead>
    <tbody>
      ${topRooms
        .map(
          ({ r, hrs, pct }) =>
            `<tr><td>${esc(r.name)}</td><td>${esc(r.building)}</td><td>${esc(ROOM_TYPE_LABELS[r.type])}</td><td class="num">${r.capacity}</td><td class="num">${hrs} h</td><td class="num">${pct}%</td></tr>`
        )
        .join('')}
    </tbody>
  </table>

  <h2>4. Carga docente más alta (Top 15)</h2>
  ${
    topProfs.length === 0
      ? '<p class="meta">No hay docentes registrados en el catálogo. Cuando se añadan docentes reales desde el catálogo o Excel aparecerán aquí sus horas semanales.</p>'
      : `<table>
    <thead><tr><th>Docente</th><th>Departamento</th><th class="num">Asignadas</th><th class="num">Máximo</th><th class="num">Uso</th></tr></thead>
    <tbody>
      ${topProfs
        .map(
          ({ p, hrs, pct }) =>
            `<tr><td>${esc(p.name)}</td><td>${esc(p.department)}</td><td class="num">${hrs} h</td><td class="num">${p.maxWeeklyHours} h</td><td class="num">${pct}%</td></tr>`
        )
        .join('')}
    </tbody>
  </table>`
  }
</body>
</html>`;

  const safeYear = state.config.academicYear.replace(/[^0-9a-zA-Z-_]/g, '_');
  const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
  triggerDownload(blob, `informe_auditoria_educ_${semesterId}_${safeYear}.html`);
}

export function exportJsonBackup(state: AppState): void {
  const blob = new Blob([JSON.stringify(state, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  triggerDownload(blob, `respaldo_horarios_educ_${state.config.academicYear}.json`);
}

export function validateImportedJsonState(raw: unknown): {
  valid: boolean;
  data?: AppState;
  error?: string;
} {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { valid: false, error: 'El archivo JSON no contiene un objeto de proyecto válido.' };
  }
  const obj = raw as Record<string, unknown>;
  delete obj['__proto__'];
  delete obj['constructor'];
  delete obj['prototype'];

  const config = obj.config as Record<string, unknown> | undefined;
  if (
    !config ||
    typeof config !== 'object' ||
    !Array.isArray(config.activeDays) ||
    config.activeDays.length === 0 ||
    !Array.isArray(config.timeSlots) ||
    config.timeSlots.length === 0 ||
    !config.semesters ||
    typeof config.semesters !== 'object'
  ) {
    return {
      valid: false,
      error: 'Falta la configuración de calendario (días, franjas o semestres) en el respaldo JSON.',
    };
  }

  const sems = config.semesters as Record<string, unknown>;
  if (!sems.S1 || !sems.S2) {
    return { valid: false, error: 'El respaldo debe incluir la configuración de S1 y S2.' };
  }

  if (
    !Array.isArray(obj.degrees) ||
    !Array.isArray(obj.courses) ||
    !Array.isArray(obj.rooms) ||
    !Array.isArray(obj.professors) ||
    !Array.isArray(obj.subjects) ||
    !Array.isArray(obj.sessions)
  ) {
    return {
      valid: false,
      error: 'El respaldo JSON no contiene todas las tablas requeridas (titulaciones, cursos, aulas, docentes, asignaturas y sesiones).',
    };
  }

  return { valid: true, data: obj as unknown as AppState };
}
