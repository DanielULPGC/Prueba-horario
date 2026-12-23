import assert from 'node:assert/strict';
import { createGenerationDraft, draftCanApply } from '../src/engine/generationDraft';
import { migrateToV6 } from '../src/store/migrateV6';
import { previewTeacherImport, parseTeacherCsv, teamTemplateRows } from '../src/engine/teacherImport';
import { validateState } from '../src/engine/stateValidation';
import {
  STORAGE_SCHEMA_VERSION,
  createSeedState,
  isLegacyInventedProfessorId,
} from '../src/data/seedData';
import {
  detectConflicts,
  computeScheduleMetrics,
  getProfessorSemesterHoursMap,
  getRoomSemesterHoursMap,
} from '../src/engine/conflictDetector';
import { generateAutomatedSchedule } from '../src/engine/schedulerSolver';
import { decodeLedgers, encodeLedgers, ledgerErrors, ledgerStatus, semesterAnchor } from '../src/engine/weeklyLedger';
import { evaluateIncidents, type Incident } from '../src/engine/weeklyIncidents';
import { searchReservationRooms, validateReservations, type ReservationRequest } from '../src/engine/roomReservations';
import { compareSnapshots, decodeVersions, encodeVersions } from '../src/engine/versionHistory';
import { academicDashboard } from '../src/engine/academicDashboard';
import { sessionInTeachingWeek } from '../src/engine/academicCalendar';
import { excludeRooms } from '../src/engine/generationLimits';
import { prepareGenericImport } from '../src/engine/importAdmission';
import { buildGridSheets, parseSpreadsheetSheets, buildIcsCalendarContent, buildExamsIcsContent, buildExamsWorkbook, detectMatrixSemester } from '../src/utils/excelCsv';
import { courseMoment, dateTexts, formatRange, nextHoliday, outdatedDates, syncDates, weekShort } from '../src/engine/teachingDates';
import { AppState, Professor, ScheduledSession, Subject } from '../src/types/schedule';
import { zipSync, strToU8 } from 'fflate';
import { peopleOfCell } from '../src/engine/equipoDocenteWord';
import { parseDate, parseExamLayout, parseHours, parseWindow } from '../src/engine/examCalendar';
import { guessDegreeId, hourLabel, matchExam, normalizeName, planExamImport, planExams } from '../src/engine/examPlan';
import { examClusters, examIssues, proposeExams, splitByGroup, subjectUnits } from '../src/engine/examSchedule';
import { mirrorExam, sharedOffers } from '../src/engine/examShared';
import { HELP, helpText, searchHelp } from '../src/data/helpContent';
import { deletionSummary, keepReferences } from '../src/engine/references';
import { matchRoom } from '../src/engine/roomMatch';
import { buildExamDocument } from '../src/engine/examDocument';
import { daysToRemind, noteBackup, noteChange, parseBackupLog, snooze } from '../src/engine/backupReminder';
import type { PageLayout } from '../src/utils/pdfLayout';
import { chainReplacement, kindsOf, reconcileSessions, replaceInSubject } from '../src/engine/teachingTeam';
import { docxSheets } from '../src/utils/docxReader';
import { parseOfficialCalendar, planCalendarImport } from '../src/engine/officialCalendar';
import { linesFromItems } from '../src/utils/pdfText';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { withoutAllProfessors, teamOf, subjectsOfProfessor } from '../src/engine/teachingTeam';
import { planDateChange, staleChanges } from '../src/engine/subjectDateChanges';
import { subjectClassDays } from '../src/engine/occurrences';
import { courseChecks, pendingCount, subjectsWithoutTeacher } from '../src/engine/pendingItems';
import { summarize, takeBaseline, isEmptySummary } from '../src/engine/exportSummary';
import { sessionChangeNotes } from '../src/engine/subjectDateChanges';

interface TestResult {
  name: string;
  passed: boolean;
  detail: string;
  ms: number;
}

const results: TestResult[] = [];

function runTest(name: string, fn: () => string) {
  const t0 = performance.now();
  try {
    const detail = fn();
    results.push({ name, passed: true, detail, ms: Math.round(performance.now() - t0) });
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    results.push({ name, passed: false, detail: msg, ms: Math.round(performance.now() - t0) });
  }
}

function countDesyncedSharedKeys(state: AppState, semesterId: 'S1' | 'S2'): number {
  const byKey = new Map<string, ScheduledSession[]>();
  for (const s of state.sessions) {
    if (s.semesterId !== semesterId || !s.sharedOfferKey) continue;
    const arr = byKey.get(s.sharedOfferKey) ?? [];
    arr.push(s);
    byKey.set(s.sharedOfferKey, arr);
  }
  let desyncs = 0;
  for (const [, list] of byKey) {
    const byCourse = new Map<string, Set<string>>();
    for (const s of list) {
      const set = byCourse.get(s.courseId) ?? new Set<string>();
      set.add(`${s.day}|${s.slotId}|${s.roomId}`);
      byCourse.set(s.courseId, set);
    }
    const sets = Array.from(byCourse.values()).sort((a, b) => b.size - a.size);
    if (sets.length <= 1) continue;
    const hostSet = sets[0];
    // Every participating course's shared slots must be an exact subset of the host course's slots
    const anyOrphan = sets.slice(1).some((subSet) => {
      for (const sig of subSet) {
        if (!hostSet.has(sig)) return true;
      }
      return false;
    });
    if (anyOrphan) desyncs++;
  }
  return desyncs;
}

const seed = createSeedState();

// 1. Seed dataset integrity (no invented professors, 0 errors, 0 warnings, v5 schema)
runTest('Datos ULPGC 2026-2027: integridad, 0 docentes inventados, 0 errores, 0 avisos', () => {
  assert.equal(STORAGE_SCHEMA_VERSION, 6, 'Expected STORAGE_SCHEMA_VERSION === 6');
  assert.equal(seed.degrees.length, 4, 'Expected 4 degrees');
  assert.equal(seed.courses.length, 34, 'Expected 34 courses');
  assert.equal(seed.subjects.length, 387, 'Expected 387 subjects');
  assert.equal(seed.sessions.length, 955, 'Expected 955 sessions');
  assert.equal(seed.professors.length, 0, 'Expected 0 invented professors in seed');

  const assignedSubProfs = seed.subjects.filter((s) => s.professorId.trim().length > 0).length;
  const assignedSesProfs = seed.sessions.filter((s) => s.professorId.trim().length > 0).length;
  assert.equal(assignedSubProfs, 0, `Expected 0 seeded subject professorIds, got ${assignedSubProfs}`);
  assert.equal(assignedSesProfs, 0, `Expected 0 seeded session professorIds, got ${assignedSesProfs}`);

  const s1Conflicts = detectConflicts(seed, 'S1');
  const s2Conflicts = detectConflicts(seed, 'S2');
  const totalErrors = [...s1Conflicts, ...s2Conflicts].filter((c) => c.severity === 'error').length;
  const totalWarnings = [...s1Conflicts, ...s2Conflicts].filter((c) => c.severity === 'warning').length;
  assert.equal(totalErrors, 0, `Expected 0 seed errors, got ${totalErrors}`);
  assert.equal(totalWarnings, 0, `Expected 0 seed warnings, got ${totalWarnings}`);
  assert.ok(
    (seed.config.nonTeachingPeriods?.length ?? 0) >= 4,
    'Expected official ULPGC 26-27 nonTeachingPeriods'
  );
  return `v${seed.version} · 4 grados · 34 cursos · 387 asignaturas · 955 sesiones · 0 docentes ficticios · 0 errores · 0 avisos`;
});

// 2. Official ULPGC 5-digit subject codes + v4->v5 invented-professor migration classifier
runTest('Codigos oficiales ULPGC (387/387 asignaturas) y clasificador migracion v4->v5', () => {
  const missingCodes = seed.subjects.filter((s) => !s.code || !/^\d{5}$/.test(s.code));
  assert.equal(
    missingCodes.length,
    0,
    `Expected all 387 subjects to have 5-digit ULPGC codes, missing: ${missingCodes
      .slice(0, 5)
      .map((s) => `${s.degreeId}:${s.name}`)
      .join(', ')}`
  );

  const priPsico = seed.subjects.find(
    (s) =>
      s.degreeId === 'deg-edpri' &&
      s.semesterId === 'S1' &&
      /PSICOLOG[IÍ]A DEL DESARROLLO/i.test(s.name)
  );
  assert.equal(priPsico?.code, '46300', `Expected Primaria Psicología del Desarrollo = 46300, got ${priPsico?.code}`);

  const infPsico = seed.subjects.find(
    (s) =>
      s.degreeId === 'deg-edinf' &&
      s.semesterId === 'S1' &&
      /PSICOLOG[IÍ]A DEL DESARROLLO/i.test(s.name)
  );
  assert.equal(infPsico?.code, '40243', `Expected Infantil Psicología del Desarrollo = 40243, got ${infPsico?.code}`);

  const edsocDer = seed.subjects.find(
    (s) =>
      s.degreeId === 'deg-edsoc' &&
      s.semesterId === 'S1' &&
      /DERECHOS DE CIUDADAN/i.test(s.name)
  );
  assert.equal(edsocDer?.code, '43801', `Expected EdSoc Derechos de Ciudadanía = 43801, got ${edsocDer?.code}`);

  const dgPsicoEsc = seed.subjects.find(
    (s) =>
      s.degreeId === 'deg-doble' &&
      s.semesterId === 'S1' &&
      /PSICOLOG[IÍ]A DEL DESARROLLO EN EDAD ESCOLAR/i.test(s.name)
  );
  assert.equal(dgPsicoEsc?.code, '46300', `Expected Doble Grado host code 46300, got ${dgPsicoEsc?.code}`);

  // Migration classifier: must flag legacy invented IDs and keep real user IDs
  assert.equal(isLegacyInventedProfessorId('prof-1'), true);
  assert.equal(isLegacyInventedProfessorId('prof-28'), true);
  assert.equal(isLegacyInventedProfessorId('prof-ep-ing1'), true);
  assert.equal(isLegacyInventedProfessorId('prof-ei-edu4'), true);
  assert.equal(isLegacyInventedProfessorId('prof-1760000000000'), false);
  assert.equal(isLegacyInventedProfessorId('prof-imp-1760000000000-0'), false);
  assert.equal(isLegacyInventedProfessorId('prof-custom-real'), false);

  return `387/387 codigos oficiales 5 digitos (46300/40243/43801 + herencia Doble Grado) · filtro migracion v5 OK`;
});

// 3. Unified peak weekly room hours (deduplicated shared offers + disjoint week periods)
runTest('Calculo unificado de horas pico semanales de aulas (sin doble conteo)', () => {
  const s1Rooms = getRoomSemesterHoursMap(seed, 'S1');
  const s2Rooms = getRoomSemesterHoursMap(seed, 'S2');

  const efS1 = s1Rooms.get('room-ef') ?? 0;
  const efRawS1 =
    seed.sessions.filter((s) => s.semesterId === 'S1' && s.roomId === 'room-ef').length * 2;
  const a25S2 = s2Rooms.get('room-a25') ?? 0;
  assert.equal(efS1, 16, `Expected room-ef peak S1 hours = 16h, got ${efS1}h`);
  assert.ok(efS1 < efRawS1, `Expected peak (${efS1}h) < raw session hours (${efRawS1}h)`);
  assert.equal(a25S2, 44, `Expected room-a25 peak S2 hours = 44h, got ${a25S2}h`);

  // Peak hours must never exceed total physical slots available in a week (5 days * 6 slots * 2h = 60h)
  for (const r of seed.rooms) {
    const h1 = s1Rooms.get(r.id) ?? 0;
    const h2 = s2Rooms.get(r.id) ?? 0;
    assert.ok(h1 <= 60, `Room ${r.name} S1 peak ${h1}h exceeds 60h`);
    assert.ok(h2 <= 60, `Room ${r.name} S2 peak ${h2}h exceeds 60h`);
  }

  return `room-ef S1=${efS1}h · room-a25 S2=${a25S2}h · 34 aulas dentro de cota semanal real`;
});

// 4. CB-CTT Full Faculty S1 (Multi-start + Ejection Chain + Scoped Phase 2)
runTest('CB-CTT Full Faculty S1 (0 errores, 100% colocacion)', () => {
  const { sessions, report } = generateAutomatedSchedule(seed, {
    semesterId: 'S1',
    scope: 'faculty',
    degreeId: seed.degrees[0].id,
    courseId: seed.courses[0].id,
    respectLocked: true,
    avoidSameDayRepeat: true,
    preferDefaultRoom: true,
    respectProfessorPreferences: true,
    minimizeBuildingSwitches: true,
    enforceProfessorMaxHours: false,
    optimizeLocalSearch: true,
    multiStartRuns: 3,
    syncLinkedGroups: true,
  });
  const nextState: AppState = { ...seed, sessions };
  const conflicts = detectConflicts(nextState, 'S1');
  const errors = conflicts.filter((c) => c.severity === 'error');
  const sameDayWarns = conflicts.filter((c) => c.type === 'same_subject_same_day');
  const desyncs = countDesyncedSharedKeys(nextState, 'S1');
  assert.equal(errors.length, 0, `S1 errors: ${errors.map((e) => e.title).join('; ')}`);
  assert.equal(
    report.issues.length,
    0,
    `S1 unplaced: ${report.issues.map((i) => `${i.subjectName} (${i.courseTitle})`).join('; ')}`
  );
  assert.equal(desyncs, 0, `S1 desynced shared keys: ${desyncs}`);
  assert.ok(
    sameDayWarns.length <= 4,
    `Expected <= 4 same_subject_same_day warnings in S1, got ${sameDayWarns.length}`
  );
  return `${report.totalPlaced}/${report.totalRequested} bloques · 0 errores · ${sameDayWarns.length} avisos mismo dia · ${report.repairMoves ?? 0} reparaciones · run #${report.bestRunIndex ?? 1} · ${report.durationMs}ms`;
});

// 5. CB-CTT Full Faculty S2 (Multi-start + Ejection Chain + Scoped Phase 2)
runTest('CB-CTT Full Faculty S2 (0 errores, 100% colocacion)', () => {
  const { sessions, report } = generateAutomatedSchedule(seed, {
    semesterId: 'S2',
    scope: 'faculty',
    degreeId: seed.degrees[0].id,
    courseId: seed.courses[0].id,
    respectLocked: true,
    avoidSameDayRepeat: true,
    preferDefaultRoom: true,
    respectProfessorPreferences: true,
    minimizeBuildingSwitches: true,
    enforceProfessorMaxHours: false,
    optimizeLocalSearch: true,
    multiStartRuns: 3,
    syncLinkedGroups: true,
  });
  const nextState: AppState = { ...seed, sessions };
  const conflicts = detectConflicts(nextState, 'S2');
  const errors = conflicts.filter((c) => c.severity === 'error');
  const sameDayWarns = conflicts.filter((c) => c.type === 'same_subject_same_day');
  const desyncs = countDesyncedSharedKeys(nextState, 'S2');
  assert.equal(errors.length, 0, `S2 errors: ${errors.map((e) => e.title).join('; ')}`);
  assert.equal(
    report.issues.length,
    0,
    `S2 unplaced: ${report.issues.map((i) => `${i.subjectName} (${i.courseTitle})`).join('; ')}`
  );
  assert.equal(desyncs, 0, `S2 desynced shared keys: ${desyncs}`);
  assert.ok(
    sameDayWarns.length <= 4,
    `Expected <= 4 same_subject_same_day warnings in S2, got ${sameDayWarns.length}`
  );
  return `${report.totalPlaced}/${report.totalRequested} bloques · 0 errores · ${sameDayWarns.length} avisos mismo dia · ${report.repairMoves ?? 0} reparaciones · run #${report.bestRunIndex ?? 1} · ${report.durationMs}ms`;
});

// S2 con aforo exigido: puede dejar bloques sin colocar, pero solo por aforo.
runTest('Aforo exigido S2 (0 errores; pendientes solo por aforo)', () => {
  const { sessions, report } = generateAutomatedSchedule(seed, {
    semesterId: 'S2',
    scope: 'faculty',
    degreeId: seed.degrees[0].id,
    courseId: seed.courses[0].id,
    respectLocked: true,
    avoidSameDayRepeat: true,
    preferDefaultRoom: true,
    respectProfessorPreferences: true,
    minimizeBuildingSwitches: true,
    enforceProfessorMaxHours: false,
    optimizeLocalSearch: true,
    multiStartRuns: 3,
    syncLinkedGroups: true,
  });
  const errors = detectConflicts({ ...seed, sessions }, 'S2').filter((c) => c.severity === 'error');
  assert.equal(errors.length, 0, `S2 errors: ${errors.map((e) => e.title).join('; ')}`);
  const other = report.issues.filter((i) => !i.reason.startsWith('Aforo'));
  assert.equal(other.length, 0, `Pendientes por otra causa: ${other.map((i) => i.reason).join('; ')}`);
  return `${report.totalPlaced}/${report.totalRequested} bloques · ${report.issues.length} pendientes por aforo`;
});

// Sin datos de matrícula, una propuesta completa y sin incumplimientos se puede aplicar.
runTest('Propuesta completa: se puede aplicar sin datos de matricula', () => {
  const options = {
    semesterId: 'S1' as const, scope: 'faculty' as const, degreeId: seed.degrees[0].id, courseId: seed.courses[0].id,
    respectLocked: true, avoidSameDayRepeat: true, preferDefaultRoom: true, respectProfessorPreferences: true,
    minimizeBuildingSwitches: true, enforceProfessorMaxHours: true,
    optimizeLocalSearch: true, multiStartRuns: 3, syncLinkedGroups: true,
  };
  const draft = createGenerationDraft(seed, options, generateAutomatedSchedule(seed, options));
  assert.equal(draftCanApply(draft, seed), true, 'La propuesta completa debe poder aplicarse');
  assert.equal(draftCanApply(draft, { ...seed }), false, 'Horario cambiado');
  return 'aplicable';
});

// 6. Partial-scope regeneration with strict sharedOfferKey synchronization
runTest('Regeneracion parcial Ed. Primaria S1 con syncLinkedGroups (0 desincronizaciones)', () => {
  const { sessions, report } = generateAutomatedSchedule(seed, {
    semesterId: 'S1',
    scope: 'degree',
    degreeId: 'deg-edpri',
    courseId: seed.courses[0].id,
    respectLocked: true,
    avoidSameDayRepeat: true,
    preferDefaultRoom: true,
    respectProfessorPreferences: true,
    minimizeBuildingSwitches: true,
    enforceProfessorMaxHours: false,
    optimizeLocalSearch: true,
    syncLinkedGroups: true,
    multiStartRuns: 2,
  });
  const nextState: AppState = { ...seed, sessions };
  const errors = detectConflicts(nextState, 'S1').filter((c) => c.severity === 'error');
  const desyncs = countDesyncedSharedKeys(nextState, 'S1');
  assert.equal(errors.length, 0, `Partial Pri S1 errors: ${errors.map((e) => e.title).join('; ')}`);
  assert.equal(desyncs, 0, `Partial Pri S1 desynced shared keys: ${desyncs}`);
  return `${report.totalPlaced}/${report.totalRequested} bloques · 0 errores · 0 desincronizaciones Doble Grado`;
});

// 7. ICS RFC-5545 + ULPGC real calendar dates, codes & holidays EXDATE + professor deduplication
runTest('ICS RFC-5545: fechas reales ULPGC, codigos, EXDATE festivos y deduplicacion docente', () => {
  const dg3Ing = seed.courses.find(
    (c) => c.degreeId === 'deg-doble' && c.yearNumber === 3 && /ingl/i.test(c.fullTitle)
  );
  assert.ok(dg3Ing, 'Expected 3ºDG Mención Lengua Inglesa course');

  const icsS2 = buildIcsCalendarContent(seed, 'S2', {
    type: 'course',
    id: dg3Ing.id,
  });
  assert.ok(icsS2.includes('BEGIN:VCALENDAR'), 'Missing VCALENDAR header');
  assert.ok(icsS2.includes('TZID=Atlantic/Canary'), 'Missing Atlantic/Canary TZID');
  assert.ok(icsS2.includes('Código ULPGC:'), 'Expected ULPGC subject code in ICS DESCRIPTION');
  // 3ºDG Mención Inglés S2 starts March 29, 2027 (Week 8 after Semana Santa!)
  assert.ok(
    icsS2.includes('DTSTART;TZID=Atlantic/Canary:20270329T'),
    'Expected 3ºDG S2 Monday classes to start 2027-03-29 after Semana Santa'
  );
  assert.ok(
    !icsS2.includes('DTSTART;TZID=Atlantic/Canary:20270322T'),
    '3ºDG S2 must NOT start during Semana Santa (2027-03-22)'
  );

  // S1 course should include EXDATE for Oct 12 (Monday) & Dec 7-8 (Monday-Tuesday)
  const pri1c = seed.courses.find(
    (c) => c.degreeId === 'deg-edpri' && c.yearNumber === 1 && c.groupCode === 'C'
  );
  assert.ok(pri1c, 'Expected 1ºC Ed. Primaria course');
  const icsS1 = buildIcsCalendarContent(seed, 'S1', {
    type: 'course',
    id: pri1c.id,
  });
  assert.ok(
    icsS1.includes('EXDATE;TZID=Atlantic/Canary:20261012T'),
    'Expected EXDATE for Fiesta Nacional 2026-10-12 in S1 ICS'
  );
  assert.ok(
    icsS1.includes('20261207T') || icsS1.includes('20261208T'),
    'Expected EXDATE for Puente Constitucion/Inmaculada Dec 7-8 in S1 ICS'
  );

  // Professor ICS deduplication using a synthetic professor on a shared offer
  const sharedKey = seed.sessions.find((s) => s.semesterId === 'S1' && s.sharedOfferKey)?.sharedOfferKey;
  assert.ok(sharedKey, 'Expected at least one sharedOfferKey in S1');
  const synthProf: Professor = {
    id: 'test-prof-ics',
    name: 'Docente Prueba ICS',
    department: 'Educación',
    maxWeeklyHours: 12,
    availability: {},
  };
  const stateWithProf: AppState = {
    ...seed,
    professors: [synthProf],
    sessions: seed.sessions.map((s) =>
      s.semesterId === 'S1' && s.sharedOfferKey === sharedKey ? { ...s, professorId: synthProf.id } : s
    ),
  };
  const icsProf = buildIcsCalendarContent(stateWithProf, 'S1', {
    type: 'professor',
    id: synthProf.id,
  });
  assert.ok(icsProf.includes('BEGIN:VEVENT'), 'Expected professor VEVENTs');
  assert.ok(icsProf.includes('Grupo(s):'), 'Expected deduplicated participating groups in description');

  return '3ºDG S2 inicia 2027-03-29 · Codigo ULPGC y EXDATE verificados · Deduplicacion docente OK';
});

// 8. Excel matrix semester detection & compact scenario snapshot sizing
runTest('Deteccion semestre matriz Excel y reduccion de escenarios por semestre', () => {
  assert.equal(detectMatrixSemester('Segundo Semestre 2026-27', 'Hoja1', 'S1'), 'S2');
  assert.equal(detectMatrixSemester('Primer Semestre (9 sept - 22 dic)', 'S1', 'S2'), 'S1');
  assert.equal(detectMatrixSemester('Horario 1ºA', '2º Semestre', 'S1'), 'S2');

  const fullBytes = JSON.stringify(seed.sessions).length;
  const s1Bytes = JSON.stringify(seed.sessions.filter((s) => s.semesterId === 'S1')).length;
  const ratio = s1Bytes / fullBytes;
  assert.ok(ratio < 0.55, `Expected S1 compact snapshot < 55% of full sessions, got ${(ratio * 100).toFixed(1)}%`);

  const metricsS1 = computeScheduleMetrics(seed, 'S1');
  assert.ok(metricsS1.totalSessions > 350, 'Expected >350 S1 sessions');
  return `detectMatrixSemester OK · Snapshot S1=${Math.round(ratio * 100)}% del total · S1 sesiones=${metricsS1.totalSessions}`;
});

// 9. Synthetic professor audit suite: peak hours across disjoint periods + 4 assignment detectors
runTest('Auditor docente (docentes sinteticos): horas pico sin doble conteo y 4 alertas', () => {
  const profA: Professor = {
    id: 'test-prof-a',
    name: 'Docente A Prueba',
    department: 'Psicología, Sociología y Trabajo Social',
    maxWeeklyHours: 12,
    availability: {},
  };
  const profB: Professor = {
    id: 'test-prof-b',
    name: 'Docente B Prueba',
    department: 'Educación',
    maxWeeklyHours: 12,
    availability: {},
  };

  // 9a. Multi-period peak hours (2ºA Infantil S1 Atención Temprana has W1-6 + W7-10)
  const sub2a = seed.subjects.find(
    (s) => s.courseId === 'course-ei-2a' && s.semesterId === 'S1' && s.name.includes('ATENCIÓN TEMPRANA')
  );
  assert.ok(sub2a, 'Expected 2ºA Infantil S1 Atención Temprana');
  const stateMultiPeriod: AppState = {
    ...seed,
    professors: [profA, profB],
    subjects: seed.subjects.map((s) => (s.id === sub2a.id ? { ...s, professorId: profA.id } : s)),
    sessions: seed.sessions.map((s) => (s.subjectId === sub2a.id ? { ...s, professorId: profA.id } : s)),
  };
  const s1ProfHours = getProfessorSemesterHoursMap(stateMultiPeriod, 'S1');
  const rawSesCount = stateMultiPeriod.sessions.filter(
    (s) => s.semesterId === 'S1' && s.professorId === profA.id
  ).length;
  const peakH = s1ProfHours.get(profA.id) ?? 0;
  assert.ok(
    peakH > 0 && peakH < rawSesCount * 2,
    `Expected peak hours (${peakH}h) < raw session hours (${rawSesCount * 2}h)`
  );

  // 9b. professor_unassigned (both broken ref and blank session when subject has titular)
  const targetSes = stateMultiPeriod.sessions.find((s) => s.subjectId === sub2a.id)!;
  const sUnassignedTitular: AppState = {
    ...stateMultiPeriod,
    sessions: stateMultiPeriod.sessions.map((s) =>
      s.id === targetSes.id ? { ...s, professorId: '' } : s
    ),
  };
  assert.ok(
    detectConflicts(sUnassignedTitular, 'S1').some(
      (c) => c.type === 'professor_unassigned' && c.sessionIds.includes(targetSes.id)
    ),
    'Expected professor_unassigned when subject has titular but session is blank'
  );

  const sBrokenRef: AppState = {
    ...seed,
    sessions: seed.sessions.map((s, idx) => (idx === 0 ? { ...s, professorId: 'prof-deleted-999' } : s)),
  };
  assert.ok(
    detectConflicts(sBrokenRef, seed.sessions[0].semesterId).some(
      (c) => c.type === 'professor_unassigned' && c.sessionIds.includes(seed.sessions[0].id)
    ),
    'Expected professor_unassigned on broken professorId reference'
  );

  // 9c. professor_subject_mismatch
  const sSubMismatch: AppState = {
    ...stateMultiPeriod,
    sessions: stateMultiPeriod.sessions.map((s) =>
      s.id === targetSes.id ? { ...s, professorId: profB.id } : s
    ),
  };
  assert.ok(
    detectConflicts(sSubMismatch, 'S1').some(
      (c) => c.type === 'professor_subject_mismatch' && c.sessionIds.includes(targetSes.id)
    ),
    'Expected professor_subject_mismatch warning'
  );

  // 9d. shared_professor_mismatch
  const sharedSes = seed.sessions.find((s) => s.semesterId === 'S1' && s.sharedOfferKey)!;
  const sSharedMismatch: AppState = {
    ...seed,
    professors: [profA, profB],
    sessions: seed.sessions.map((s) => {
      if (s.semesterId === 'S1' && s.sharedOfferKey === sharedSes.sharedOfferKey) {
        return { ...s, professorId: s.id === sharedSes.id ? profB.id : profA.id };
      }
      return s;
    }),
  };
  assert.ok(
    detectConflicts(sSharedMismatch, 'S1').some(
      (c) => c.type === 'shared_professor_mismatch' && c.severity === 'error'
    ),
    'Expected shared_professor_mismatch error'
  );

  // 9e. professor_extreme_day (8-10 + 19-21 on the same day)
  const sampleCourse = seed.courses[0];
  const sampleSub = seed.subjects.find((s) => s.courseId === sampleCourse.id && s.semesterId === 'S1')!;
  const sExtreme: AppState = {
    ...seed,
    professors: [profA],
    sessions: [
      ...seed.sessions,
      {
        id: 'test-ext-early',
        degreeId: sampleCourse.degreeId,
        courseId: sampleCourse.id,
        semesterId: 'S1',
        subjectId: sampleSub.id,
        day: 'VIERNES',
        slotId: '8-10',
        roomId: seed.rooms[0].id,
        professorId: profA.id,
        kind: 'normal',
      },
      {
        id: 'test-ext-late',
        degreeId: sampleCourse.degreeId,
        courseId: sampleCourse.id,
        semesterId: 'S1',
        subjectId: sampleSub.id,
        day: 'VIERNES',
        slotId: '19-21',
        roomId: seed.rooms[0].id,
        professorId: profA.id,
        kind: 'normal',
      },
    ],
  };
  assert.ok(
    detectConflicts(sExtreme, 'S1').some(
      (c) => c.type === 'professor_extreme_day' && c.professorId === profA.id
    ),
    'Expected professor_extreme_day warning'
  );

  return `Tramos sin doble conteo (${peakH}h reales vs ${rawSesCount * 2}h brutas) · 5/5 detecciones docentes OK`;
});

// 10. Solver avoids professor extreme days (8-10 + 19-21) when scheduling afternoon course for morning teacher
runTest('Motor CB-CTT evita jornadas extremas docentes (8-10 + 19-21 y >6h/dia)', () => {
  const testProf: Professor = {
    id: 'test-prof-solver',
    name: 'Docente Turno Mixto Prueba',
    department: 'Educación',
    maxWeeklyHours: 14,
    availability: {},
  };
  // Lock a morning 8-10 session on LUNES for testProf in 1º Ed. Social, then schedule an afternoon course (1ºF Ed. Primaria)
  const afternoonCourse = seed.courses.find(
    (c) => c.degreeId === 'deg-edpri' && c.yearNumber === 1 && c.groupCode === 'F'
  )!;
  const afternoonSub = seed.subjects.find(
    (s) => s.courseId === afternoonCourse.id && s.semesterId === 'S1' && !s.sharedOfferKey
  ) ?? seed.subjects.find((s) => s.courseId === afternoonCourse.id && s.semesterId === 'S1')!;
  const morningCourse = seed.courses.find((c) => c.id === 'course-edsoc-1')!;
  const morningSub = seed.subjects.find((s) => s.courseId === morningCourse.id && s.semesterId === 'S1')!;

  const customState: AppState = {
    ...seed,
    professors: [testProf],
    subjects: seed.subjects.map((s) =>
      s.id === afternoonSub.id ? { ...s, professorId: testProf.id } : s
    ),
    sessions: [
      ...seed.sessions.filter((s) => !(s.courseId === afternoonCourse.id && s.semesterId === 'S1')),
      {
        id: 'locked-morning-mon-8-10',
        degreeId: morningCourse.degreeId,
        courseId: morningCourse.id,
        semesterId: 'S1',
        subjectId: morningSub.id,
        day: 'LUNES',
        slotId: '8-10',
        roomId: 'room-a12',
        professorId: testProf.id,
        kind: 'normal',
        locked: true,
      },
    ],
  };

  const { sessions } = generateAutomatedSchedule(customState, {
    semesterId: 'S1',
    scope: 'course',
    degreeId: afternoonCourse.degreeId,
    courseId: afternoonCourse.id,
    respectLocked: true,
    avoidSameDayRepeat: true,
    preferDefaultRoom: true,
    respectProfessorPreferences: true,
    minimizeBuildingSwitches: true,
    enforceProfessorMaxHours: true,
    optimizeLocalSearch: true,
    syncLinkedGroups: false,
    multiStartRuns: 1,
  });

  const nextState: AppState = { ...customState, sessions };
  const extremeWarns = detectConflicts(nextState, 'S1').filter(
    (c) => c.type === 'professor_extreme_day' && c.professorId === testProf.id
  );
  assert.equal(
    extremeWarns.length,
    0,
    `Expected solver to avoid 8-10 + 19-21 extreme day for ${testProf.name}, got: ${extremeWarns
      .map((w) => w.detail)
      .join('; ')}`
  );

  return '0 jornadas extremas (8-10 + 19-21 evitado activamente por el motor)';
});

runTest('Registro semanal: incidencia, reserva y huella', () => {
  const state = createSeedState();
  const before = JSON.stringify(state);
  const source = state.sessions.find((s) => s.semesterId === 'S1' && !s.locked && sessionInTeachingWeek(state, s, 3))!;
  const incident: Incident = { id: 'inc-t', semester: 'S1', week: 3, sessionId: source.id, kind: 'cancel', reason: 'Prueba' };
  assert.deepEqual(ledgerErrors(state, 'S1', [incident], []), []);
  const projection = evaluateIncidents(state, 'S1', 3, [incident]);
  assert.ok(projection.cancelled.some((s) => s.id === source.id));
  assert.ok(!projection.rows.some((s) => s.id === source.id));
  const request: ReservationRequest = { id: 'res-t', semester: 'S1', startWeek: 2, endWeek: 4, day: state.config.activeDays[0], slotId: state.config.timeSlots[0].id, kind: 'meeting', title: 'Prueba', attendees: 5 };
  const found = searchReservationRooms(state, 'S1', request, [], [incident]);
  assert.deepEqual(found.errors, []);
  assert.ok(found.rooms.length > 0);
  const reservation = { ...request, roomId: found.rooms[0].id };
  assert.deepEqual(validateReservations(state, 'S1', [reservation], [incident]), []);
  assert.ok(validateReservations(state, 'S1', [reservation, { ...reservation, id: 'res-2' }], [incident]).length > 0);
  const ledger = { anchor: semesterAnchor(state, 'S1'), incidents: [incident], reservations: [reservation] };
  assert.equal(ledgerStatus(state, 'S1', ledger), 'current');
  assert.deepEqual(decodeLedgers(encodeLedgers({ S1: ledger })), { S1: ledger });
  assert.throws(() => decodeLedgers('{"format":"otro"}'));
  const changed = { ...state, sessions: state.sessions.filter((s) => s.id !== source.id) };
  assert.equal(ledgerStatus(changed, 'S1', ledger), 'stale');
  assert.equal(JSON.stringify(state), before);
  return `${found.rooms.length} aulas libres; horario ordinario intacto`;
});

runTest('Versiones e indicadores', () => {
  const state = createSeedState();
  const moved = { ...state, sessions: state.sessions.slice(1) };
  const version = { id: 'v-test', name: 'Base', note: '', created: new Date().toISOString(), state, weekly: {} };
  assert.equal(decodeVersions(encodeVersions([version])).length, 1);
  assert.throws(() => decodeVersions('{"format":"otro"}'));
  const rows = compareSnapshots(version, { state: moved, weekly: {} }, state.sessions[0].semesterId);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].change, 'Baja');
  const report = academicDashboard(state, 'S1', 1);
  assert.equal(report.coverage.records, state.sessions.filter((s) => s.semesterId === 'S1').length);
  assert.ok(report.occupancy.availableMinutes > 0);
  assert.equal(report.exceptional.errors.length, 0);
  return `${report.coverage.scheduledOffers}/${report.coverage.offers} ofertas con sesiones en S1`;
});

runTest('Generador: respeta reservas y aulas excluidas', () => {
  const state = createSeedState();
  const options: Parameters<typeof generateAutomatedSchedule>[1] = { scope: 'faculty', semesterId: 'S1', courseId: '', degreeId: '', respectLocked: true, avoidSameDayRepeat: true, preferDefaultRoom: true, respectProfessorPreferences: true, minimizeBuildingSwitches: true, enforceProfessorMaxHours: true, optimizeLocalSearch: false, syncLinkedGroups: true, multiStartRuns: 1, seed: 1 };
  const usage = new Map<string, number>();
  for (const s of state.sessions) if (s.semesterId === 'S1') usage.set(s.roomId, (usage.get(s.roomId) ?? 0) + 1);
  const excluded = [...usage].sort((a, b) => b[1] - a[1])[0][0];
  const slot = state.config.timeSlots[0].id, day = state.config.activeDays[0];
  const kept = [...usage.keys()].find((id) => id !== excluded)!;
  const reservations = [{ id: 'r', semester: 'S1' as const, startWeek: 1, endWeek: 15, day, slotId: slot, roomId: kept, kind: 'maintenance' as const, title: 'Obras', attendees: 0 }];
  const plain = generateAutomatedSchedule(state, options);
  const limited = generateAutomatedSchedule(state, options, undefined, reservations, excludeRooms([excluded]));
  const inExcluded = (rows: ScheduledSession[]) => rows.filter((s) => s.semesterId === 'S1' && s.roomId === excluded).length;
  const onReservation = limited.sessions.filter((s) => s.semesterId === 'S1' && s.roomId === kept && s.day === day && s.slotId === slot).length;
  assert.equal(onReservation, 0);
  const originalIds = new Set(state.sessions.map((s) => s.id));
  assert.equal(limited.sessions.filter((s) => s.semesterId === 'S1' && s.roomId === excluded && !originalIds.has(s.id)).length, 0);
  assert.ok(inExcluded(limited.sessions) < inExcluded(plain.sessions));
  return `aula excluida ${excluded}: ${inExcluded(plain.sessions)} clases antes, ${inExcluded(limited.sessions)} despues; ${limited.report.totalPlaced}/${limited.report.totalRequested} colocados`;
});

runTest('Excel: cuadrante semanal de ida y vuelta', () => {
  const state = createSeedState();
  let groups = 0;
  for (const semester of ['S1', 'S2'] as const) for (const course of state.courses) {
    if (!course.semesters[semester].enabled || (course.semesters[semester].parallelRoomIds?.length ?? 0) > 1) continue;
    const same = parseSpreadsheetSheets('c.xlsx', buildGridSheets(state, course.id, semester), state, { fallbackSemesterId: semester });
    assert.equal(same.sessions.length + (same.removedSessionIds?.length ?? 0) + same.subjects.length, 0, `${semester} ${course.fullTitle}`);
    groups++;
  }
  const course = state.courses.find((c) => c.id === 'course-edsoc-1')!;
  const sheets = buildGridSheets(state, course.id, 'S1');
  const header = sheets[0].data.findIndex((r) => r[0] === 'Franja');
  const row = sheets[0].data.findIndex((r, i) => i > header && r.slice(1).some(Boolean));
  const col = sheets[0].data[row].findIndex((v, i) => i > 0 && v);
  sheets[0].data[row][col] = 'Asignatura de prueba';
  const edited = parseSpreadsheetSheets('c.xlsx', sheets, state, {});
  assert.equal(edited.subjects.length, 1);
  assert.equal(edited.sessions.length, 1);
  assert.ok((edited.removedSessionIds?.length ?? 0) >= 1);
  const result = prepareGenericImport(state, edited);
  assert.equal(result.sessions.length, state.sessions.length + 1 - edited.removedSessionIds!.length);
  assert.throws(() => parseSpreadsheetSheets('c.xlsx', [{ sheet: 'x', data: [['Franja', 'LUNES', 'MARTES', 'MIERCOLES'], ['8-10', 'Algo', '', '']] }], state, {}), /grupo/);
  return `${groups} cuadrantes sin cambios al resubirlos; edicion aplicada`;
});

runTest('Calendario: fechas de periodos derivadas de las semanas', () => {
  const state = createSeedState();
  assert.equal(dateTexts(state).length, 72);
  // Solo difieren las semanas 7-10 de 2.º del doble grado; se avisa, no se cambian solas.
  // 4.º de Primaria no tiene clase los viernes: «hasta el 1 de abril» (jueves) es correcto.
  assert.deepEqual(outdatedDates(state).map((o) => `${o.courseId} ${o.semester} ${o.weeks.join('-')}`), ['course-dg-2g1 S1 7-10', 'course-dg-2g2 S1 7-10']);
  const fixed = syncDates(state, state, 'outdated');
  assert.equal(outdatedDates(fixed).length, 0);
  return '72 textos; 2 difieren en los datos iniciales';
});

runTest('Calendario: diez cursos siguientes sin fechas heredadas ni fallos .ics', () => {
  let previous = createSeedState();
  for (let year = 2027; year <= 2036; year++) {
    const draft = structuredClone(previous);
    draft.config.academicYear = `${year}-${year + 1}`;
    const weekday = (month: number, day: number, y: number, step: number) => {
      let d = new Date(Date.UTC(y, month, day));
      while (d.getUTCDay() % 6 === 0) d = new Date(d.getTime() + step * 86400000);
      return d;
    };
    draft.config.semesters.S1.dateRange = formatRange(weekday(8, 9, year, 1), weekday(11, 22, year, -1));
    draft.config.semesters.S2.dateRange = formatRange(weekday(1, 1, year + 1, 1), weekday(4, 24, year + 1, -1));
    draft.config.nonTeachingPeriods = [];
    previous = syncDates(previous, draft, 'all');
    assert.equal(outdatedDates(previous).length, 0, `fechas heredadas en ${year}`);
    for (const sem of ['S1', 'S2'] as const) for (const course of previous.courses) buildIcsCalendarContent(previous, sem, { type: 'course', id: course.id });
  }
  return '2027-2028 a 2036-2037';
});

runTest('Calendario: semana actual en distintos momentos del curso', () => {
  const state = createSeedState();
  const at = (iso: string) => courseMoment(state, new Date(`${iso}T00:00:00Z`));
  assert.match(at('2026-09-01'), /empieza el 9 de septiembre de 2026/);
  assert.match(at('2026-09-09'), /Esta semana: semana 1 del 1\.er semestre/);
  assert.match(at('2026-10-12'), /semana 6 del 1\.er semestre, del 13 al 16 de octubre/);
  assert.match(at('2026-12-13'), /La semana que viene: semana 15/);
  assert.match(at('2026-12-21'), /Han terminado las 15 semanas/);
  assert.match(at('2027-01-10'), /2\.º semestre empieza el 1 de febrero de 2027/);
  assert.match(at('2027-03-24'), /no hay clase/);
  assert.match(at('2027-06-15'), /curso 2026-2027 ha terminado/);
  assert.match(nextHoliday(state, new Date('2026-12-13T00:00:00Z')), /2027/);
  assert.equal(weekShort(state, 'S1', 4), '28 sep-2 oct');
  return 'antes, durante, entre semestres y al final';
});

runTest('Datos de fabrica sin matriculas ni aforos, con festivos y semanas 14-15', () => {
  const state = createSeedState();
  assert.ok(!JSON.stringify(state).includes('enrolledStudents'), 'No debe haber matriculas');
  assert.ok(state.rooms.every((r) => r.capacity === 0), 'Ningun aforo sin fuente');
  const holidays = state.config.nonTeachingPeriods ?? [];
  const free = (iso: string) => holidays.some((h) => h.startDate <= iso && h.endDate >= iso);
  assert.ok(free('2026-11-02'), '2 de noviembre festivo');
  assert.ok(!free('2026-12-07'), '7 de diciembre lectivo');
  for (const courseId of ['course-ep-3c', 'course-ep-3d', 'course-ep-3e', 'course-ep-3f']) {
    const late = state.sessions.filter((x) => x.courseId === courseId && x.semesterId === 'S2' && x.periodId?.endsWith('-w1415'));
    assert.ok(late.length > 0, `${courseId} sin clases en las semanas 14-15`);
  }
  return 'correcto';
});

runTest('Datos guardados antiguos: se actualizan sin perder cambios propios', () => {
  const seed6 = createSeedState();
  const old = {
    ...seed6,
    version: 5,
    sharedAttendance: [],
    courses: seed6.courses.map((c) => ({ ...c, enrolledStudents: 60 })),
    rooms: seed6.rooms.map((r) => (r.id === 'room-a11' ? { ...r, capacity: 65 } : r.id === 'room-a15' ? { ...r, capacity: 80 } : r)),
    config: {
      ...seed6.config,
      nonTeachingPeriods: (seed6.config.nonTeachingPeriods ?? [])
        .filter((h) => h.id !== 'nt-s1-difuntos')
        .map((h) => (h.id === 'nt-s1-puente-dic' ? { ...h, startDate: '2026-12-07' } : h)),
    },
  } as unknown as AppState;
  const next = migrateToV6(old, seed6);
  const check = validateState(next);
  assert.ok(check.valid, check.error);
  assert.ok(!JSON.stringify(next).includes('enrolledStudents') && !('sharedAttendance' in next));
  assert.equal(next.rooms.find((r) => r.id === 'room-a11')!.capacity, 0, 'Aforo de fabrica retirado');
  assert.equal(next.rooms.find((r) => r.id === 'room-a15')!.capacity, 80, 'Aforo escrito por la persona conservado');
  assert.ok(next.config.nonTeachingPeriods?.some((h) => h.id === 'nt-s1-difuntos'));
  return 'correcto';
});

runTest('Profesorado: toda asignatura admite docente y la plantilla vacia no cambia nada', () => {
  const s = createSeedState();
  const failed = s.subjects.filter((o) => {
    const p = previewTeacherImport(s, [{ name: 'a', rows: [['oferta_id', 'docente'], [o.id, 'Ana P\u00e9rez']] }]);
    return p.errors.length > 0 || p.candidate === s;
  });
  assert.deepEqual(failed.map((o) => o.id), []);
  const empty = previewTeacherImport(s, [{ name: 't', rows: teamTemplateRows(s) }]);
  assert.deepEqual(empty.errors, [], 'una plantilla sin nombres no es un error');
  assert.match(empty.warnings.join(' '), /ningún nombre/);
  assert.equal(empty.candidate, s);
  assert.ok(empty.withoutTeacher.length > 0, 'se informa de las asignaturas sin docente');
  return `${s.subjects.length} asignaturas`;
});

runTest('Docente sin nombre: celdas vacías o «Por asignar» no dan error ni crean docentes', () => {
  const s = createSeedState();
  const rows = teamTemplateRows(s).slice(0, 6);
  const withNames = (names: string[]) => [rows[0], ...rows.slice(1, 1 + names.length).map((r, i) => { const x = [...r]; x[5] = names[i]; return x; })];
  const p = previewTeacherImport(s, [{ name: 't', rows: withNames(['Ana Prueba', '', 'Por asignar', '-', ' Pendiente ']) }]);
  assert.deepEqual(p.errors, []);
  assert.equal(p.newTeachers, 1, 'solo Ana Prueba es una persona');
  assert.deepEqual(p.newTeacherNames, ['Ana Prueba']);
  assert.equal(p.withoutTeacher.length, 4);
  assert.ok(p.assignments.length >= 1 && validateState(p.candidate).valid);
  // Equipo con un marcador: se importa a la persona y se ignora el marcador.
  const team = previewTeacherImport(s, [{ name: 't', rows: withNames(['Ana Prueba / Por asignar']) }]);
  assert.deepEqual(team.errors, []);
  assert.deepEqual(team.newTeacherNames, ['Ana Prueba']);
  // Formato avanzado de docentes y disponibilidad: fila sin nombre = aviso, no error.
  const adv = previewTeacherImport(s, [{ name: 'adv', rows: [['curso_academico', 'docente_id', 'nombre', 'departamento', 'max_horas_semana'], ['', '', '', 'Didáctica', ''], ['', 'd-uno', 'Eva Sol', '', '']] }]);
  assert.deepEqual(adv.errors, []);
  assert.equal(adv.newTeachers, 1);
  assert.match(adv.warnings.join(' '), /sin nombre de docente/);
  // Un nombre que no es nombre (solo cifras) sigue siendo un error.
  assert.equal(previewTeacherImport(s, [{ name: 'x', rows: withNames(['12345']) }]).errors.length, 1);
  return 'vacío, marcadores y equipos mixtos';
});

runTest('Equipos docentes: varias personas, filas erroneas aparte y sin sustituir', () => {
  const s = createSeedState();
  const offer = s.subjects.find((o) => !o.sharedOfferKey && s.sessions.some((x) => x.subjectId === o.id))!;
  const first = previewTeacherImport(s, [{ name: 'f', rows: parseTeacherCsv(`oferta_id,docente,rol\n${offer.id},Luis Gil / Ana Ruiz,\n${offer.id},Eva Sol,Coordinadora\nno-existe,Otro,`) }]);
  assert.equal(first.errors.length, 1);
  const team = first.candidate.subjects.find((o) => o.id === offer.id)!.teamIds!;
  assert.deepEqual(team.map((id) => first.candidate.professors.find((p) => p.id === id)!.name), ['Eva Sol', 'Luis Gil', 'Ana Ruiz']);
  assert.ok(first.candidate.sessions.filter((x) => x.subjectId === offer.id).every((x) => !x.professorId), 'No se atribuyen sesiones sin indicarlo');
  assert.ok(validateState(first.candidate).valid);
  const again = previewTeacherImport(first.candidate, [{ name: 't', rows: teamTemplateRows(first.candidate) }]);
  assert.equal(again.candidate, first.candidate, 'Reimportar la plantilla no duplica');
  const assigned = first.candidate.sessions.map((x) => (x.subjectId === offer.id ? { ...x, professorId: team[1] } : x));
  const mismatches = detectConflicts({ ...first.candidate, sessions: assigned }, offer.semesterId).filter((c) => c.type === 'professor_subject_mismatch');
  assert.equal(mismatches.length, 0);
  return 'equipo de 3';
});

// --- Word (.docx): documentos sintéticos generados aquí, sin datos reales ---
const W = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"';
const wp = (t: string) => `<w:p><w:r><w:t xml:space="preserve">${t}</w:t></w:r></w:p>`;
const wc = (t: string, extra = '') => `<w:tc><w:tcPr>${extra}</w:tcPr>${wp(t)}</w:tc>`;
const wr = (cells: string[]) => `<w:tr>${cells.join('')}</w:tr>`;
const docxOf = (body: string, extra: Record<string, Uint8Array> = {}, xmlPrefix = '') =>
  zipSync({ '[Content_Types].xml': strToU8('<Types/>'), 'word/document.xml': strToU8(`${xmlPrefix}<w:document ${W}><w:body>${body}</w:body></w:document>`), ...extra });

runTest('Word: tabla de profesorado, combinaciones, título, entidades y texto suelto', () => {
  const body = wp('Profesorado 2026 (texto suelto, se ignora)')
    + `<w:tbl>${wr([wc('Listado de equipos', '<w:gridSpan w:val="3"/>')])}`
    + wr([wc('Asignatura'), wc('Grupo'), wc('Docente')])
    + wr([wc('Didáctica &amp; Currículo', '<w:vMerge w:val="restart"/>'), wc('1'), wc('Ana Sintética')])
    + wr([wc('', '<w:vMerge/>'), wc('2'), `<w:tc>${wp('Luis Ficticio')}${wp('Eva Inventada')}</w:tc>`])
    + '</w:tbl>';
  const sheets = docxSheets(docxOf(body), 'prueba.docx');
  assert.equal(sheets.length, 1);
  assert.deepEqual(sheets[0].data, [
    ['Asignatura', 'Grupo', 'Docente'],
    ['Didáctica & Currículo', '1', 'Ana Sintética'],
    ['Didáctica & Currículo', '2', 'Luis Ficticio / Eva Inventada'],
  ]);
  const s = createSeedState();
  const offer = s.subjects.find((o) => !o.sharedOfferKey && s.sessions.some((x) => x.subjectId === o.id))!;
  const via = previewTeacherImport(s, [{ name: 'Word', rows: docxSheets(docxOf(
    `<w:tbl>${wr([wc('oferta_id'), wc('docente')])}${wr([wc(offer.id), wc('Ana Sintética / Luis Ficticio')])}</w:tbl>`), 'e.docx')[0].data }]);
  assert.equal(via.errors.length, 0);
  assert.equal(via.candidate.subjects.find((o) => o.id === offer.id)!.teamIds!.length, 2);
  return 'tabla, vMerge, título y equipo';
});

runTest('Word: rechaza macros, sin tablas, DTD, zip dañado, .doc antiguo y texto no zip', () => {
  const ok = '<w:tbl><w:tr><w:tc><w:p><w:r><w:t>docente</w:t></w:r></w:p></w:tc></w:tr></w:tbl>';
  const fails = (bytes: Uint8Array, re: RegExp) => assert.throws(() => docxSheets(bytes, 'x.docx'), re);
  fails(docxOf(ok, { 'word/vbaProject.bin': strToU8('x') }), /macros/);
  fails(docxOf(wp('solo texto')), /ninguna tabla/);
  fails(docxOf(ok, {}, '<!DOCTYPE d [<!ENTITY e "x">]>'), /DTD/);
  fails(docxOf(ok).slice(0, 40), /dañado|no es un documento/);
  fails(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), /Word antiguo/);
  fails(strToU8('hola'), /no es un documento Word/);
  fails(zipSync({ 'otro.xml': strToU8('x') }), /document\.xml/);
  fails(docxOf(`<w:tbl>${'<w:tr><w:tc><w:p><w:r><w:t>a</w:t></w:r></w:p></w:tc></w:tr>'.repeat(3001)}</w:tbl>`), /3000 filas/);
  return '8 rechazos';
});

runTest('Word: bomba de descompresión acotada', () => {
  const big = new Uint8Array(20 * 1024 * 1024).fill(32);
  const zip = zipSync({ 'word/document.xml': big });
  assert.ok(zip.length < 100 * 1024, 'el zip comprime mucho');
  assert.throws(() => docxSheets(zip, 'b.docx'), /demasiado grande/);
  return `${zip.length} bytes de zip, 20 MiB declarados`;
});

runTest('Word «Equipo docente»: por código, equipos con saltos de línea, sin correos ni invenciones', () => {
  const s = createSeedState();
  const ctx = (year: string, degree = 'Grado en Educación Social') =>
    `<w:tbl>${wr([wc('Plan'), wc('41'), wc('Curso académico'), wc(year)])}${wr([wc('Titulación'), wc(degree), wc('Grupo'), wc('1.º · grupo teórico 01')])}</w:tbl>`;
  const lines = (...l: string[]) => `<w:tc><w:p>${l.map((x, i) => `<w:r>${i ? '<w:br/>' : ''}<w:t>${x}</w:t></w:r>`).join('')}</w:p></w:tc>`;
  const sem = (n: string, rows: string[]) => `<w:tbl>${wr([wc('Asignatura'), wc('Créditos ECTS'), wc('Semestre'), wc('Profesorado')])}${rows.join('')}</w:tbl>`;
  const body = (year = '2026-2027', degree?: string) => ctx(year, degree)
    + sem('1', [wr([wc('43800  Nombre distinto del oficial'), wc('6'), wc('1'), lines('Ficticia Uno, Ana María', 'ana.ficticia@example.org')]),
      wr([wc('43801  OTRA'), wc('6'), wc('1'), lines('Inventado Dos, Luis', 'luis@example.org', 'Sintética de la Tres, Eva', 'eva@example.org')])])
    + sem('2', [wr([wc('43805  ESTRUCTURA'), wc('6'), wc('2'), lines('Ficticia Uno, Ana María', 'ana.ficticia@example.org')]),
      wr([wc('99999  NO EXISTE'), wc('6'), wc('2'), lines('Nadie, Nada')])]);
  const tables = docxSheets(docxOf(body()), 'equipo.docx').map((x) => ({ name: `equipo.docx · ${x.sheet}`, rows: x.data }));
  const p = previewTeacherImport(s, tables);
  assert.equal(p.errors.length, 0);
  assert.deepEqual([...p.newTeacherNames].sort(), ['Ana María Ficticia Uno', 'Eva Sintética de la Tres', 'Luis Inventado Dos']);
  const team = (code: string) => {
    const o = p.candidate.subjects.find((x) => x.degreeId === 'deg-edsoc' && x.code === code)!;
    return [...new Set([...(o.teamIds ?? []), o.professorId].filter(Boolean))].map((id) => p.candidate.professors.find((q) => q.id === id)!.name);
  };
  assert.deepEqual(team('43800'), ['Ana María Ficticia Uno']);
  assert.deepEqual(team('43801'), ['Luis Inventado Dos', 'Eva Sintética de la Tres']);
  assert.deepEqual(team('43805'), ['Ana María Ficticia Uno'], 'la misma persona en dos semestres no se duplica');
  assert.ok(p.warnings.some((w) => /99999/.test(w)), 'el código inexistente se avisa');
  assert.ok(!JSON.stringify(p.candidate.professors).includes('@'), 'no se guardan correos');
  assert.ok(validateState(p.candidate).valid);
  const again = previewTeacherImport(p.candidate, tables);
  assert.equal(again.newTeachers, 0, 'reimportar no duplica personas');
  const wrongYear = docxSheets(docxOf(body('2025-2026')), 'e.docx').map((x) => ({ name: `e.docx · ${x.sheet}`, rows: x.data }));
  assert.equal(previewTeacherImport(s, wrongYear).candidate, s, 'curso académico distinto: no cambia nada');
  const wrongDegree = docxSheets(docxOf(body('2026-2027', 'Grado en Cosas Raras')), 'e.docx').map((x) => ({ name: `e.docx · ${x.sheet}`, rows: x.data }));
  assert.equal(previewTeacherImport(s, wrongDegree).candidate, s, 'titulación desconocida: no cambia nada');
  return 'equipo de 2 y 1, sin correos';
});

runTest('Quitar todo el profesorado: conserva el horario, valida y la reimportación lo restaura', () => {
  const s = createSeedState();
  const offer = s.subjects.find((o) => !o.sharedOfferKey && s.sessions.some((x) => x.subjectId === o.id))!;
  const withTeam = previewTeacherImport(s, [{ name: 'a', rows: [['oferta_id', 'docente'], [offer.id, 'Ana Ficticia / Luis Inventado']] }]).candidate;
  assert.ok(withTeam.professors.length === 2 && teamOf(withTeam.subjects.find((o) => o.id === offer.id)).length === 2);
  const assigned = { ...withTeam, sessions: withTeam.sessions.map((x) => (x.subjectId === offer.id ? { ...x, professorId: withTeam.professors[0].id } : x)) };
  const cleared = withoutAllProfessors(assigned);
  assert.equal(cleared.professors.length, 0);
  assert.ok(cleared.subjects.every((o) => teamOf(o).length === 0), 'sin equipos ni titulares');
  assert.ok(cleared.sessions.every((x) => !x.professorId), 'sin docente en las sesiones');
  assert.equal(cleared.sessions.length, assigned.sessions.length, 'no se pierde ninguna sesión');
  assert.equal(cleared.subjects.length, assigned.subjects.length, 'no se pierde ninguna asignatura');
  assert.ok(validateState(cleared).valid, 'el estado sigue siendo válido');
  assert.equal(detectConflicts(cleared, offer.semesterId).filter((c) => c.type === 'professor_subject_mismatch').length, 0);
  const again = previewTeacherImport(cleared, [{ name: 'a', rows: [['oferta_id', 'docente'], [offer.id, 'Ana Ficticia / Luis Inventado']] }]);
  assert.equal(again.newTeachers, 2, 'se puede empezar de nuevo');
  assert.deepEqual(withoutAllProfessors(s), s, 'sin docentes, no cambia nada');
  return 'vaciado, válido y reimportable';
});

runTest('Calendario oficial: lee el PDF en dos maquetaciones, no inventa festivos y se aplica de una vez', () => {
  // Textos sintéticos con un curso ficticio (2030-2031): no son datos oficiales.
  const tabla = [
    'CALENDARIO ACADÉMICO 2030/2031', 'Grados',
    'PRIMER SEMESTRE 09.09.2030 - 24.01.2031 09.09.2030 - 20.12.2030',
    'SEGUNDO SEMESTRE 03.02.2031 - 10.06.2031 03.02.2031 - 23.05.2031',
    'NAVIDAD Del 23 de diciembre de 2030 al 7 de enero del 2031',
    'SEMANA SANTA 14.04.2031 - 20.04.2031', 'Martes de Carnaval 04.03.2031',
    'VERANO 01.08.2031 - 31.08.2031', 'FIESTAS: según el calendario oficial de fiestas nacionales y locales (BOE y BOC)',
  ];
  const facultad = [
    'CALENDARIO ACADÉMICO 2030-2031', 'PRIMER SEMESTRE',
    'COMIENZO DEL SEMESTRE (Jornada de Acogida 1º: 4 de septiembre 2030) 9 de septiembre de 2030',
    'FINALIZACIÓN DE LAS CLASES 20 de diciembre de 2030', 'FINALIZACIÓN DEL SEMESTRE 24 de enero de 2031',
    'SEGUNDO SEMESTRE', 'COMIENZO DEL SEMESTRE 3 de febrero de 2031',
    'FINALIZACIÓN DE LAS CLASES 23 de mayo de 2031', 'FINALIZACIÓN DEL SEMESTRE 10 de junio de 2031',
  ];
  for (const lines of [tabla, facultad]) {
    const parsed = parseOfficialCalendar(lines);
    assert.equal(parsed.academicYear, '2030-2031');
    assert.deepEqual(parsed.semesters.S1, { start: '2030-09-09', end: '2030-12-20' });
    assert.deepEqual(parsed.semesters.S2, { start: '2031-02-03', end: '2031-05-23' });
  }
  const parsed = parseOfficialCalendar(tabla);
  assert.deepEqual(parsed.periods.map((p) => [p.label, p.start, p.end]), [
    ['Navidad', '2030-12-23', '2031-01-07'], ['Semana Santa', '2031-04-14', '2031-04-20'], ['Martes de Carnaval', '2031-03-04', '2031-03-04'],
  ]);
  assert.equal(parseOfficialCalendar(facultad).periods.length, 0, 'sin periodos en el texto, no se inventan');

  const base = structuredClone(createSeedState());
  base.config.academicYear = '2030-2031';
  base.config.nonTeachingPeriods = [{ id: 'm1', semesterId: 'S2', label: 'Festivo local ficticio', startDate: '2031-05-15', endDate: '2031-05-15' }];
  const plan = planCalendarImport(base, parsed);
  assert.deepEqual(plan.errors, []);
  assert.deepEqual(plan.periods.map((p) => [p.label, p.status]), [['Navidad', 'outside'], ['Semana Santa', 'new'], ['Martes de Carnaval', 'new']]);
  assert.ok(plan.patch?.semesters && plan.patch.nonTeachingPeriods);
  const after = { ...base, config: { ...base.config, ...plan.patch } };
  assert.equal(after.config.nonTeachingPeriods!.length, 3, 'se conserva el festivo manual y se añaden dos');
  assert.ok(after.config.nonTeachingPeriods!.some((p) => p.id === 'm1'));
  assert.equal(after.config.semesters.S1.dateRange, 'del 9 de septiembre al 20 de diciembre');
  assert.equal(planCalendarImport(after, parsed).patch, null, 'aplicarlo dos veces no cambia nada');

  const otherYear = structuredClone(base);
  otherYear.config.academicYear = '2029-2030';
  const bad = planCalendarImport(otherYear, parsed);
  assert.equal(bad.patch, null);
  assert.match(bad.errors[0], /2030-2031/);
  const nothing = planCalendarImport(base, parseOfficialCalendar(['Texto sin calendario']));
  assert.equal(nothing.patch, null);
  assert.equal(nothing.errors.length, 1);
  const weekend = planCalendarImport(base, { ...parsed, semesters: { ...parsed.semesters, S1: { start: '2030-09-08', end: '2030-12-20' } } });
  assert.equal(weekend.errors.length, 1, 'un inicio en domingo se rechaza');
  assert.ok(weekend.patch?.semesters, 'el otro semestre sigue pudiendo aplicarse');
  return 'dos maquetaciones, festivos no inventados, idempotente y curso comprobado';
});

runTest('Lector de PDF: ordena el texto por líneas y la copia de pdf.js no se ha tocado', () => {
  const at = (str: string, x: number, y: number) => ({ str, transform: [1, 0, 0, 1, x, y] });
  assert.deepEqual(linesFromItems([at('2030', 200, 700), at('PRIMER', 10, 701), at('SEMESTRE', 60, 700), at('NAVIDAD', 10, 500), at(' ', 5, 500)]), ['PRIMER SEMESTRE 2030', 'NAVIDAD']);
  const sums = Object.fromEntries(readFileSync('public/vendor/pdfjs/SHA256SUMS', 'utf8').trim().split('\n').map((l) => l.split(/\s+/).reverse() as [string, string]));
  assert.deepEqual(Object.keys(sums).sort(), ['LICENSE', 'pdf.min.mjs', 'pdf.worker.min.mjs']);
  const known: Record<string, string> = {
    'pdf.min.mjs': '522ad2c83bc8a0010e7f0cc60d0892b77c8d2bf2c9702dc12288311d94270f42',
    'pdf.worker.min.mjs': 'b4c8353ded0d88d2e2009574a29eb4e0c3ff7e942ecdf51ef5f71566a9667f31',
    LICENSE: '0d542e0c8804e39aa7f37eb00da5a762149dc682d7829451287e11b938e94594',
  };
  for (const [name, hash] of Object.entries(known)) {
    assert.equal(sums[name], hash, `${name}: la lista de huellas no coincide con el paquete auditado`);
    assert.equal(createHash('sha256').update(readFileSync(`public/vendor/pdfjs/${name}`)).digest('hex'), hash, `${name} modificado`);
  }
  return 'líneas ordenadas; 3 ficheros de pdf.js con la huella auditada (pdfjs-dist 6.5.438)';
});

runTest('Calendario oficial: no confunde la tabla de exámenes con el periodo de clases', () => {
  // Fallo real observado: «Ordinaria 1er semestre 08.01 - 25.01» se leyó como el primer semestre.
  const examenes = [
    'Ordinaria 1er semestre 08.01.2031 - 24.01.2031', 'Ordinaria 2º semestre 26.05.2031 - 10.06.2031',
    'Extraordinaria 1er semestre 20.06.2031 - 04.07.2031',
  ];
  const baseText = ['CALENDARIO ACADÉMICO 2030/2031', 'Grados'];
  const dentro = [...baseText, 'PRIMER SEMESTRE', 'SEGUNDO SEMESTRE 03.02.2031 - 10.06.2031 03.02.2031 - 23.05.2031', ...examenes];
  const fechasAntes = [...baseText, '09.09.2030 - 24.01.2031', '09.09.2030 - 20.12.2030', 'PRIMER SEMESTRE', '03.02.2031 - 10.06.2031', '03.02.2031 - 23.05.2031', 'SEGUNDO SEMESTRE', ...examenes];
  for (const lines of [dentro, fechasAntes]) {
    const parsed = parseOfficialCalendar(lines);
    assert.notDeepEqual(parsed.semesters.S1, { start: '2031-01-08', end: '2031-01-24' }, 'no debe tomar los exámenes');
    assert.deepEqual(parsed.semesters.S2, { start: '2031-02-03', end: '2031-05-23' });
  }
  assert.deepEqual(parseOfficialCalendar(fechasAntes).semesters.S1, { start: '2030-09-09', end: '2030-12-20' });
  assert.equal(parseOfficialCalendar(dentro).semesters.S1, undefined, 'sin fechas fiables no se inventa el primer semestre');
  // Una lectura implausible nunca llega a aplicarse.
  const base = structuredClone(createSeedState());
  base.config.academicYear = '2030-2031';
  const plan = planCalendarImport(base, { academicYear: '2030-2031', semesters: { S1: { start: '2031-01-08', end: '2031-01-24' } }, periods: [], notes: [] });
  assert.equal(plan.patch, null);
  assert.match(plan.errors[0], /no se aplica/);
  return 'exámenes ignorados, lectura por formato y semestres implausibles bloqueados';
});

runTest('Calendario oficial: maquetación entrelazada del PDF real (paréntesis con fechas, exámenes y másteres)', () => {
  // Reproduce el orden de líneas que entrega pdf.js con el PDF oficial, con fechas de un curso ficticio.
  const lines = [
    'CALENDARIO ACADÉMICO 2030/2031', 'Grados', 'SEMESTRE PERIODO DE CLASES', '09.09.2030 - 24.01.2031',
    'Primer (ver calendario cada titulación, ya que puede haber adaptaciones, 09.09.2030 - 20.12.2030',
    'semestre los centros podrían programar jornadas de acogida antes del día 9 de', 'septiembre)',
    '03.02.2031 - 23.05.2031', 'Segundo 03.02.2031 - 10.06.2031', '(ver calendario de cada titulación, ya que puede haber',
    '(ver calendario de cada titulación, ya que puede haber adaptaciones, comenzando desde el 27.01 y/o finalizando',
    'semestre adaptaciones, comenzando desde el 26.01 y/o finalizando el 15.05)',
    'CALENDARIO DE EVALUACIONES Y FIRMA DE ACTAS', 'Especial TODAS 15.09.2030 - 20.11.2030 01.12.2030',
    '1 er semestre 08.01.2031 - 24.01.2031 05.02.2031', 'Ordinaria', '1 er semestre', '03.11.2030 - 26.02.2031', '08.03.2031 - 03.09.2031',
    'SIN ACTIVIDAD NAVIDAD 23.12.2030 - 07.01.2031, ambos inclusive.', 'ACADÉMICA SEMANA SANTA 14.04.2031 - 20.04.2031. Martes de Carnaval: 04.03.2031',
    'FIESTAS Según calendario oficial de fiestas nacionales y locales publicado: BOE y BOC.', 'VERANO 01.08.2031 - 31.08.2031, ambos inclusive',
    'Másteres', 'Primer 29.09.2030 - 07.02.2031', 'semestre 29.09.2030 - 23.01.2031',
    'NAVIDAD 23.12.2030 - 07.01.2031, ambos inclusive.', 'SEMANA SANTA 14.04.2031 - 20.04.2031. Martes de Carnaval: 04.03.2031',
  ];
  const parsed = parseOfficialCalendar(lines);
  assert.deepEqual(parsed.semesters.S1, { start: '2030-09-09', end: '2030-12-20' }, 'fin de clases, no fin del semestre ni exámenes');
  assert.deepEqual(parsed.semesters.S2, { start: '2031-02-03', end: '2031-05-23' });
  assert.equal(parsed.periods.length, 3, 'los periodos repetidos en cada sección se cuentan una vez');
  return 'primer semestre 9-sep a 20-dic, segundo 3-feb a 23-may';
});

runTest('Cambios puntuales: cancelar o trasladar un día de una asignatura (modelo, validación y .ics)', () => {
  const st: AppState = structuredClone(seed);
  const subj = st.subjects.find((x) => x.semesterId === 'S1' && st.sessions.some((y) => y.subjectId === x.id) && subjectClassDays(st, x.id).length > 3 && !x.sharedOfferKey);
  assert.ok(subj, 'Se esperaba una asignatura de S1 con clases');
  const days = subjectClassDays(st, subj.id);
  const ics = (state: AppState) => buildIcsCalendarContent(state, 'S1', { type: 'course', id: subj.courseId });
  const base = ics(st);
  const iso = (d: string) => d.replace(/-/g, '');
  const target = days[2];
  const exCount = (text: string) => (text.match(new RegExp(`EXDATE;TZID=Atlantic/Canary:${iso(target.date)}T`, 'g')) ?? []).length;
  assert.equal(exCount(base), 0, 'Sin cambios no debe haber EXDATE en esa fecha');

  // Cancelación: la fecha pasa a EXDATE y no aparece ningún evento nuevo.
  const cancel = planDateChange(st, { subjectId: subj.id, date: target.date, slotId: target.session.slotId, kind: 'cancelled', note: 'Visita de campo' });
  assert.ok('change' in cancel, JSON.stringify(cancel));
  const stCancel: AppState = { ...st, config: { ...st.config, subjectDateChanges: [cancel.change] } };
  assert.equal(validateState(stCancel).valid, true, validateState(stCancel).error ?? 'El estado con un cambio debe validar');
  const icsCancel = ics(stCancel);
  assert.ok(icsCancel.includes(`${iso(target.date)}T`) && exCount(icsCancel) >= 1, 'La cancelación debe quedar como EXDATE');
  assert.equal((icsCancel.match(/BEGIN:VEVENT/g) ?? []).length, (base.match(/BEGIN:VEVENT/g) ?? []).length + 1, 'Cancelar añade solo un aviso');
  assert.ok(icsCancel.includes('SUMMARY:Sin clase: ') && icsCancel.includes('TRANSP:TRANSPARENT'), 'El aviso de «Sin clase» no debe ocupar el calendario');

  // Traslado: EXDATE + un evento suelto en el día nuevo, con hora distinta.
  const free = days.map((d) => d.date);
  const toDate = (() => { const t = new Date(target.date + 'T00:00:00Z'); for (let i = 1; i < 40; i++) { const c = new Date(t.getTime() + i * 86400000); const k = c.toISOString().slice(0, 10); if (![0, 6].includes(c.getUTCDay()) && !free.includes(k) && !('error' in planDateChange(st, { subjectId: subj.id, date: target.date, slotId: target.session.slotId, kind: 'moved', toDate: k }))) return k; } return ''; })();
  assert.ok(toDate, 'Se esperaba un día libre dentro del semestre');
  const move = planDateChange(st, { subjectId: subj.id, date: target.date, slotId: target.session.slotId, kind: 'moved', toDate, toStart: '16:00', toEnd: '18:00' });
  assert.ok('change' in move, JSON.stringify(move));
  const stMove: AppState = { ...st, config: { ...st.config, subjectDateChanges: [move.change] } };
  assert.equal(validateState(stMove).valid, true, validateState(stMove).error);
  const icsMove = ics(stMove);
  assert.equal((icsMove.match(/BEGIN:VEVENT/g) ?? []).length, (base.match(/BEGIN:VEVENT/g) ?? []).length + 2, 'Trasladar añade el evento nuevo y un aviso en la hora original');
  assert.ok(icsMove.includes('SUMMARY:Se traslada al '), 'Aviso de traslado en la hora original');
  assert.ok(icsMove.includes(`DTSTART;TZID=Atlantic/Canary:${iso(toDate)}T160000`) && icsMove.includes(`DTEND;TZID=Atlantic/Canary:${iso(toDate)}T180000`), 'El evento trasladado debe usar el día y la hora nuevos');
  assert.ok(exCount(icsMove) >= 1);

  // Rechazos: día sin clase, duplicado, festivo/fin de semana, horas inválidas, nota larga.
  const noClass = planDateChange(st, { subjectId: subj.id, date: '2000-01-01', kind: 'cancelled' });
  assert.ok('error' in noClass, 'Un día sin clase debe rechazarse');
  assert.ok('error' in planDateChange(stCancel, { subjectId: subj.id, date: target.date, slotId: target.session.slotId, kind: 'cancelled' }), 'Un duplicado debe rechazarse');
  assert.ok('error' in planDateChange(st, { subjectId: subj.id, date: target.date, slotId: target.session.slotId, kind: 'moved', toDate: '2026-12-19' }), 'Un sábado debe rechazarse');
  assert.ok('error' in planDateChange(st, { subjectId: subj.id, date: target.date, slotId: target.session.slotId, kind: 'moved', toDate, toStart: '18:00', toEnd: '16:00' }), 'Horas invertidas');
  assert.ok('error' in planDateChange(st, { subjectId: subj.id, date: target.date, slotId: target.session.slotId, kind: 'moved', toDate, toStart: '16:00' }), 'Falta la hora de fin');
  assert.ok('error' in planDateChange(st, { subjectId: subj.id, date: target.date, slotId: target.session.slotId, kind: 'cancelled', note: 'x'.repeat(500) }), 'Nota demasiado larga');
  assert.ok('error' in planDateChange(st, { subjectId: subj.id, date: target.date, slotId: target.session.slotId, kind: 'moved', toDate: '2031-01-12' }), 'Fuera del semestre');

  // Validación del estado: datos corruptos o asignatura inexistente.
  const bad = (c: unknown): AppState => ({ ...st, config: { ...st.config, subjectDateChanges: [c as never] } });
  assert.ok(!validateState(bad({ ...cancel.change, subjectId: 'no-existe' })).valid, 'Asignatura inexistente');
  assert.ok(!validateState(bad({ ...cancel.change, date: '2026-02-31' })).valid, 'Fecha imposible');
  assert.ok(!validateState(bad({ ...cancel.change, kind: 'borrar' })).valid, 'Tipo desconocido');
  assert.ok(!validateState(bad({ ...move.change, toDate: undefined })).valid, 'Traslado sin día nuevo');
  assert.ok(!validateState(bad({ ...cancel.change, toDate })).valid, 'Cancelación con día nuevo');

  // Un cambio huérfano (el día ya no es lectivo) se detecta.
  const orphan: AppState = { ...st, config: { ...st.config, subjectDateChanges: [{ ...cancel.change, date: '2026-07-04' }] } };
  assert.equal(staleChanges(orphan).length, 1);
  const strip = (t: string) => t.replace(/DTSTAMP:.*\r\n/g, '');
  assert.equal(strip(ics(orphan)), strip(base), 'Un cambio huérfano no altera el .ics');
  return `Cancelar y trasladar OK; ${days.length} días de clase en «${subj.name}»`;
});

runTest('Pendientes: guía del curso, marcas en el cuadrante y resumen de lo cambiado desde la última exportación', () => {
  const st: AppState = structuredClone(seed);
  const subj = st.subjects.find((x) => x.semesterId === 'S1' && st.sessions.some((y) => y.subjectId === x.id) && subjectClassDays(st, x.id).length > 3 && !x.sharedOfferKey)!;
  const target = { semester: 'S1' as const, type: 'course' as const, id: subj.courseId };

  // Guía del curso: todos los pasos existen, y los de profesorado reflejan los datos.
  const checks = courseChecks(st, 0);
  assert.deepEqual(checks.map((c) => c.id), ['official', 'exams', 'range', 'holidays', 'periods', 'teachers', 'conflicts']);
  assert.equal(checks[0].done, null, 'El PDF oficial es opcional');
  const teachers = checks.find((c) => c.id === 'teachers')!;
  assert.equal(teachers.done, subjectsWithoutTeacher(st).length === 0);
  assert.equal(courseChecks(st, 3).find((c) => c.id === 'conflicts')!.done, false);
  assert.ok(pendingCount(courseChecks(st, 3)) >= 1);
  // Una asignatura con docente deja de figurar como sin docente; la plantilla vacía no la añade.
  const prof = st.professors[0];
  if (prof) {
    const withTeacher: AppState = { ...st, subjects: st.subjects.map((x) => (x.id === subj.id ? { ...x, teamIds: [prof.id] } : x)) };
    assert.ok(subjectsWithoutTeacher(withTeacher).length <= subjectsWithoutTeacher(st).length);
  }

  // Cambios puntuales: aparecen en la guía solo si existen, y sin efecto si la fecha ya no es de clase.
  const days = subjectClassDays(st, subj.id);
  const plan = planDateChange(st, { subjectId: subj.id, date: days[1].date, slotId: days[1].session.slotId, kind: 'cancelled' });
  assert.ok('change' in plan);
  const withChange: AppState = { ...st, config: { ...st.config, subjectDateChanges: [plan.change] } };
  assert.equal(courseChecks(st, 0).some((c) => c.id === 'changes'), false);
  assert.equal(courseChecks(withChange, 0).find((c) => c.id === 'changes')!.done, true);
  const orphan: AppState = { ...st, config: { ...st.config, subjectDateChanges: [{ ...plan.change, date: '2026-07-04' }] } };
  assert.equal(courseChecks(orphan, 0).find((c) => c.id === 'changes')!.done, false);

  // Marca en el cuadrante.
  const ses = st.sessions.find((x) => x.subjectId === subj.id && x.slotId === days[1].session.slotId && x.day === days[1].session.day)!;
  assert.deepEqual(sessionChangeNotes(st, ses), []);
  assert.equal(sessionChangeNotes(withChange, ses).length, 1);
  assert.match(sessionChangeNotes(withChange, ses)[0], /sin clase/);

  // Resumen desde la última exportación.
  const base = takeBaseline(st, target, new Date('2026-12-18T09:00:00Z'));
  assert.ok(isEmptySummary(summarize(base, st, target)), 'Sin cambios no debe haber resumen');
  assert.ok(JSON.stringify(base).length < 200_000, 'La anotación debe ser pequeña');
  const moved: AppState = { ...st, sessions: st.sessions.map((x) => (x.id === ses.id ? { ...x, roomId: st.rooms.find((r) => r.id !== x.roomId)!.id } : x)) };
  const s1 = summarize(base, moved, target);
  assert.equal(s1.modified.length, 1);
  assert.match(s1.modified[0], /cambia aula/);
  const gone: AppState = { ...st, sessions: st.sessions.filter((x) => x.id !== ses.id) };
  assert.equal(summarize(base, gone, target).removed.length, 1);
  const s2 = summarize(base, withChange, target);
  assert.equal(s2.changesAdded.length, 1);
  assert.equal(s2.added.length + s2.removed.length + s2.modified.length, 0);
  const base2 = takeBaseline(withChange, target);
  assert.equal(summarize(base2, st, target).changesRemoved.length, 1);
  // Otro grupo no se ve afectado por un cambio de este grupo.
  const other = st.courses.find((c) => c.id !== subj.courseId && st.sessions.some((x) => x.courseId === c.id && x.semesterId === 'S1'))!;
  const otherT = { semester: 'S1' as const, type: 'course' as const, id: other.id };
  assert.ok(isEmptySummary(summarize(takeBaseline(st, otherT), moved, otherT)));
  return `${checks.length} pasos; resumen de exportación correcto`;
});

runTest('Ficha del docente: lista todas sus asignaturas, también las que solo figuran en sus clases', () => {
  const st: AppState = structuredClone(seed);
  const prof = { ...st.professors[0] ?? { id: 'p-ficha', name: 'Ana Prueba', department: 'Departamento de prueba', maxWeeklyHours: 20, availability: {} } } as AppState['professors'][number];
  const base: AppState = st.professors.length ? st : { ...st, professors: [prof] };
  const bySession = base.subjects.find((x) => base.sessions.some((y) => y.subjectId === x.id))!;
  const byTeam = base.subjects.find((x) => x.id !== bySession.id && base.sessions.some((y) => y.subjectId === x.id))!;
  const clean = withoutAllProfessors({ ...base, professors: base.professors }) as AppState;
  const state: AppState = {
    ...clean, professors: base.professors,
    subjects: clean.subjects.map((x) => (x.id === byTeam.id ? { ...x, teamIds: [prof.id] } : x)),
    sessions: clean.sessions.map((x, i) => (x.subjectId === bySession.id && i === clean.sessions.findIndex((y) => y.subjectId === bySession.id) ? { ...x, professorId: prof.id } : x)),
  };
  const list = subjectsOfProfessor(state, prof.id);
  assert.deepEqual(new Set(list.map((x) => x.subject.id)), new Set([bySession.id, byTeam.id]), 'Deben salir las dos: equipo y solo-sesión');
  assert.equal(list.find((x) => x.subject.id === byTeam.id)!.inTeam, true);
  const only = list.find((x) => x.subject.id === bySession.id)!;
  assert.equal(only.inTeam, false);
  assert.equal(only.sessions, 1);
  assert.equal(subjectsOfProfessor(clean as AppState, 'otro-docente').length, 0, 'Un docente sin nada no lista nada');
  return `${list.length} asignaturas`;
});

runTest('Word de equipo docente: variantes de encabezado, código aparte, correos y separadores', () => {
  const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const cell = (paras: string[]) => `<w:tc><w:tcPr/>${paras.map((p) => `<w:p><w:r><w:t xml:space="preserve">${esc(p)}</w:t></w:r></w:p>`).join('')}</w:tc>`;
  const table = (rows: string[][][]) => `<w:tbl>${rows.map((r) => `<w:tr>${r.map(cell).join('')}</w:tr>`).join('')}</w:tbl>`;
  const docx = (body: string) => zipSync({ 'word/document.xml': strToU8(`<?xml version="1.0"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${body}<w:p/></w:body></w:document>`) });
  const st: AppState = structuredClone(seed);
  const subs = st.subjects.filter((x) => x.degreeId === 'deg-edsoc' && x.semesterId === 'S1' && st.courses.find((c) => c.id === x.courseId)?.yearNumber === 1).slice(0, 3);
  assert.equal(subs.length, 3);
  const context = table([[['Plan'], ['41'], ['Curso académico'], [st.config.academicYear]], [['Titulación'], ['Grado en Educación Social'], ['Grupo'], ['1.º · grupo teórico 01']]]);
  const preview = (head: string[], row: (x: (typeof subs)[number], i: number) => string[][]) => {
    const sheets = docxSheets(docx(context + table([head.map((h) => [h]), ...subs.map(row)])), 'prueba.docx');
    return previewTeacherImport(st, sheets.map((q) => ({ name: `prueba.docx · ${q.sheet}`, rows: q.data })));
  };
  const person = (i: number) => `Apellido${i} Prueba, Ana`;
  const base = preview(['Asignatura', 'Créditos ECTS', 'Semestre', 'Profesorado'], (x, i) => [[`${x.code} ${x.name}`], ['6'], ['1'], [person(i)]]);
  assert.deepEqual([base.errors.length, base.assignments.length, base.newTeachers], [0, 3, 3]);
  for (const header of ['Docentes', 'Equipo docente', 'Profesorado/a', 'Profesores/as']) {
    const p = preview(['Asignatura', 'Semestre', header], (x, i) => [[`${x.code} ${x.name}`], ['Primer semestre'], [person(i)]]);
    assert.deepEqual([header, p.errors.length, p.assignments.length], [header, 0, 3]);
  }
  const sinSemestre = preview(['Asignatura', 'Profesorado'], (x, i) => [[`${x.code} ${x.name}`], [person(i)]]);
  assert.equal(sinSemestre.assignments.length, 3, 'La columna de semestre es opcional');
  const codigoAparte = preview(['Código', 'Asignatura', 'Profesorado'], (x, i) => [[x.code ?? ""], [x.name], [person(i)]]);
  assert.deepEqual([codigoAparte.errors.length, codigoAparte.assignments.length], [0, 3]);
  const correoMismaLinea = preview(['Asignatura', 'Profesorado'], (x, i) => [[`${x.code} ${x.name}`], [`${person(i)}  ana${i}@example.org`]]);
  assert.deepEqual([correoMismaLinea.assignments.length, correoMismaLinea.newTeachers], [3, 3], 'El correo en la misma línea no debe descartar al docente');
  const varios = preview(['Asignatura', 'Profesorado'], (x, i) => [[`${x.code} ${x.name}`], [`${person(i)}; Otra Prueba, Eva`]]);
  assert.equal(varios.newTeachers, 4, 'Punto y coma como separador (3 + una compartida)');
  assert.deepEqual(peopleOfCell('Uno Prueba, Ana (Coordinadora) / correo@example.org / Por asignar'), ['Uno Prueba, Ana']);
  // La plantilla de equipos (con oferta_id) no se confunde con un Word.
  assert.equal(preview(['oferta_id', 'asignatura', 'semestre', 'docente'], (x) => [[x.id], [x.name], ['S1'], ['Ana Prueba']]).errors.length, 0);
  return 'encabezados, código aparte, correos y separadores OK';
});

runTest('Asignatura compartida: corregir quién la imparte (sustituir, modalidad, salir del equipo)', () => {
  const sub = { id: 'su', professorId: 'A', teamIds: ['A', 'B'] } as unknown as Subject;
  const mk = (id: string, kind: string, professorId: string) => ({ id, subjectId: 'su', kind, professorId }) as unknown as ScheduledSession;
  const other = { id: 'z', subjectId: 'otra', kind: 'normal', professorId: 'A' } as unknown as ScheduledSession;
  const ses = [mk('1', 'normal', 'A'), mk('2', 'gran_grupo', 'B'), mk('3', 'desdoblado', 'B'), other];
  const ids = (xs: ScheduledSession[]) => xs.map((x) => x.professorId).join('');
  assert.deepEqual(kindsOf(sub, ses), ['normal', 'gran_grupo', 'desdoblado']);
  // Sustituir B por C: sus clases pasan a C; las demás asignaturas no se tocan.
  const afterReplace = replaceInSubject(sub, 'B', 'C');
  assert.deepEqual(teamOf(afterReplace), ['A', 'C']);
  assert.equal(ids(reconcileSessions(sub, afterReplace, ses, { B: 'C' })), 'ACCA');
  // Sustituir al responsable: cambia en responsable, equipo y modalidad.
  const swapped = replaceInSubject({ ...sub, professorByKind: { gran_grupo: 'A' } } as Subject, 'A', 'D');
  assert.deepEqual([swapped.professorId, swapped.teamIds, swapped.professorByKind], ['D', ['D', 'B'], { gran_grupo: 'D' }]);
  // Modalidad con docente fijado: sus clases pasan a esa persona; al quitarlo vuelven al equipo (sin persona concreta).
  const fixed = { ...sub, professorByKind: { desdoblado: 'A' } } as Subject;
  assert.equal(ids(reconcileSessions(sub, fixed, ses)), 'ABAA');
  assert.equal(ids(reconcileSessions(fixed, sub, reconcileSessions(sub, fixed, ses))), 'AB' + '' + 'A');
  // Salir del equipo: sus clases quedan sin persona concreta (equipo de dos o más) o con la persona que queda.
  const sinB = { ...sub, teamIds: ['A', 'B'].filter((x) => x !== 'B') } as Subject;
  assert.equal(ids(reconcileSessions(sub, sinB, ses)), 'A' + 'A' + 'A' + 'A');
  const trio = { ...sub, teamIds: ['A', 'B', 'C'] } as Subject;
  const sinBtrio = { ...trio, teamIds: ['A', 'C'] } as Subject;
  assert.equal(ids(reconcileSessions(trio, sinBtrio, ses)), 'A' + '' + '' + 'A');
  // Guardar sin cambiar el reparto no toca nada, ni siquiera a una persona ajena que solo da una clase.
  const ajena = [mk('1', 'normal', 'X'), mk('2', 'gran_grupo', 'B')];
  assert.equal(ids(reconcileSessions(sub, { ...sub }, ajena)), 'XB');
  // Cambio de responsable sin reparto por modalidad: se mantiene el comportamiento anterior.
  assert.equal(ids(reconcileSessions(sub, { ...sub, professorId: 'B' }, ses)), 'BBBA');
  // Sustituciones encadenadas.
  assert.deepEqual(chainReplacement(chainReplacement({}, 'A', 'B'), 'B', 'C'), { A: 'C' });
  return 'sustituir, modalidad y salida del equipo OK';
});

runTest('Calendario de exámenes: fechas, lectura de la tabla por su geometría, asignación, validación y .ics', () => {
  // Fechas y horas del PDF (con año de 2 o 4 cifras) y ventanas de convocatoria.
  assert.equal(parseDate('01/10/2026'), '2026-10-01');
  assert.equal(parseDate('8/1/27'), '2027-01-08');
  assert.equal(parseDate('31/02/2027'), null);
  assert.deepEqual(parseWindow('Del 8 al 25 de enero', 2026), { from: '2027-01-08', to: '2027-01-25' });
  assert.deepEqual(parseWindow('Del 14 de septiembre al 20 de noviembre', 2026), { from: '2026-09-14', to: '2026-11-20' });
  assert.deepEqual(parseHours('9-11'), { start: 9, end: 11 });
  assert.deepEqual(parseHours('*'), {});

  // PDF sintético: portada y una tabla de 3 filas con bordes dibujados como rectángulos finos (datos inventados).
  const tok = (text: string, x: number, y: number) => ({ text, x, y, w: text.length * 5, h: 8 });
  const hr = (x0: number, x1: number, y: number) => ({ x0, x1, y0: y - 0.5, y1: y + 0.5 });
  const vr = (x: number, y0: number, y1: number) => ({ x0: x - 0.5, x1: x + 0.5, y0, y1 });
  const cover: PageLayout = { rules: [], tokens: [
    tok('EXÁMENES', 200, 500), tok('GRADO EDUCACIÓN SOCIAL', 200, 480), tok('CURSO 2026-2027', 200, 460),
    tok('EXÁMENES CONVOCATORIA ORDINARIA PRIMER SEMESTRE (Del 8 al 25 de enero)', 50, 300),
  ] };
  const xs = [50, 300, 380, 450, 520];
  const rowYs = [688, 648, 608, 568];
  const table: PageLayout = {
    tokens: [
      tok('EXÁMENES CONVOCATORIA ORDINARIA PRIMER SEMESTRE', 100, 780), tok('1º EDUCACIÓN SOCIAL', 60, 740),
      tok('Asignatura', 60, 700), tok('Día', 310, 700), tok('Hora', 390, 700), tok('Aula', 460, 700),
      tok('Psicología del desarrollo y del aprendizaje', 60, 664), tok('08/01/2027', 310, 664), tok('9-11', 390, 664), tok('A11', 460, 664),
      tok('Sociología y antropología', 60, 624), tok('11/01/2027', 310, 624), tok('9-11', 390, 624), tok('A11', 460, 624),
      tok('Derechos de ciudadanía y políticas socioeducativas', 60, 592), tok('(oral)', 60, 582), tok('15/01/2027', 310, 584), tok('*', 390, 584), tok('A12', 460, 584),
    ],
    rules: [
      ...[710, 690, ...rowYs.slice(0), 568].map((y) => hr(50, 520, y)),
      ...xs.map((x) => vr(x, 568, 710)),
    ],
  };
  const parsed = parseExamLayout([cover, table]);
  assert.equal(parsed.academicYear, '2026-2027');
  assert.equal(parsed.degreeText, 'GRADO EDUCACIÓN SOCIAL');
  assert.deepEqual(parsed.calls.ord1, { from: '2027-01-08', to: '2027-01-25' });
  assert.equal(parsed.rows.length, 3, JSON.stringify(parsed.problems));
  assert.deepEqual(parsed.rows.map((r) => r.date), ['2027-01-08', '2027-01-11', '2027-01-15']);
  assert.deepEqual(parsed.rows.map((r) => r.room), ['A11', 'A11', 'A12']);
  assert.deepEqual(parsed.rows.map((r) => r.start), [9, 9, undefined]);
  assert.deepEqual(parsed.rows.map((r) => r.oral), [false, false, true]);
  assert.ok(parsed.rows[2].subject.startsWith('Derechos de ciudadanía') && !/oral/i.test(parsed.rows[2].subject), parsed.rows[2].subject);
  assert.equal(parsed.rows[0].year, 1);

  // Asignación a las asignaturas de la aplicación.
  const st: AppState = structuredClone(seed);
  const degreeId = guessDegreeId(st, parsed.degreeText);
  assert.equal(degreeId, 'deg-edsoc');
  assert.equal(guessDegreeId(st, 'DOBLE GRADO EDUCACIÓN INFANTIL Y EDUCACIÓN PRIMARIA'), 'deg-doble');
  assert.equal(normalizeName('1ºC COMUNICACIÓN ORAL Y ESCRITA (GP)'), normalizeName('Comunicación oral y escrita'));
  const planned = planExams(st, degreeId!, parsed);
  assert.deepEqual(planned.map((p) => p.status), ['ok', 'ok', 'ok'], JSON.stringify(planned.map((p) => p.reason)));
  assert.ok(planned.every((p) => p.subjectIds.length === 1));
  const none = matchExam(st, degreeId!, { ...parsed.rows[0], subject: 'Asignatura que no existe en ninguna parte' });
  assert.equal(none.status, 'none');
  assert.equal(none.subjectIds.length, 0);

  // Importar es un solo cambio; reimportar la titulación reemplaza, no duplica; quitar filas las deja fuera.
  const plan = planExamImport(st, degreeId!, parsed, planned, {}, new Set());
  assert.ok(plan.patch?.exams?.length === 3 && plan.skipped === 0);
  const withExams: AppState = { ...st, config: { ...st.config, ...plan.patch! } };
  assert.equal(validateState(withExams).valid, true, validateState(withExams).error ?? '');
  const again = planExamImport(withExams, degreeId!, parsed, planExams(withExams, degreeId!, parsed), {}, new Set([planned[0].key]));
  assert.equal(again.patch?.exams?.length, 2, 'Una nueva importación sustituye a la anterior');
  assert.equal(planExamImport(st, degreeId!, parsed, planned, {}, new Set(planned.map((p) => p.key))).patch, null, 'Sin filas no hay cambio');
  // Reimportar el PDF avisa si va a sustituir exámenes creados o editados en la aplicación; si solo hay exámenes del PDF, no.
  const edited = { ...withExams, config: { ...withExams.config, exams: withExams.config.exams!.map((e, i) => (i ? e : { ...e, source: 'manual' as const })) } };
  const replaces = (state: AppState) => planExamImport(state, degreeId!, parsed, planExams(state, degreeId!, parsed), {}, new Set()).warnings.some((w) => /sustituirá 1 examen/.test(w));
  assert.ok(replaces(edited) && !replaces(withExams), 'aviso de sustitución de exámenes propios');

  // Validación: se rechazan fechas imposibles, convocatorias desconocidas y horas incoherentes.
  const badExam = (patch: object): AppState => ({ ...withExams, config: { ...withExams.config, exams: [{ ...withExams.config.exams![0], ...patch }] } });
  assert.ok(!validateState(badExam({ date: '2027-02-31' })).valid, 'Fecha imposible');
  assert.ok(!validateState(badExam({ call: 'otra' })).valid, 'Convocatoria desconocida');
  assert.ok(!validateState(badExam({ startHour: 12, endHour: 10 })).valid, 'Horas invertidas');
  assert.ok(!validateState(badExam({ degreeId: 'no-existe' })).valid, 'Titulación inexistente');

  // .ics: sin exámenes no cambia; con exámenes salen en el curso y el docente de la asignatura, sin duplicar en otros cursos.
  const subj = st.subjects.find((x) => x.id === planned[0].subjectIds[0])!;
  const strip = (s: string) => s.split('\r\n').filter((l) => !l.startsWith('DTSTAMP')).join('\n');
  const baseIcs = strip(buildIcsCalendarContent(st, subj.semesterId, { type: 'course', id: subj.courseId }));
  const emptyIcs = strip(buildIcsCalendarContent({ ...st, config: { ...st.config, exams: [], examCalls: {} } }, subj.semesterId, { type: 'course', id: subj.courseId }));
  assert.equal(emptyIcs, baseIcs, 'Sin exámenes el .ics debe ser idéntico');
  const examIcs = buildIcsCalendarContent(withExams, subj.semesterId, { type: 'course', id: subj.courseId });
  assert.ok(examIcs.includes('SUMMARY:EXAMEN: Psicología del desarrollo y del aprendizaje') && examIcs.includes('DTSTART;TZID=Atlantic/Canary:20270108T090000'), 'El examen debe salir con su hora');
  const english = st.subjects.find((x) => x.id === planned[2].subjectIds[0])!;
  const englishIcs = buildIcsCalendarContent(withExams, english.semesterId, { type: 'course', id: english.courseId });
  assert.ok(englishIcs.includes('SUMMARY:EXAMEN ORAL: Derechos de ciudadanía') && englishIcs.includes('DTSTART;VALUE=DATE:20270115'), 'Un examen oral sin hora sale como evento de día completo');
  const other = st.courses.find((c) => c.id !== subj.courseId && c.degreeId === subj.degreeId)!;
  assert.ok(!buildIcsCalendarContent(withExams, subj.semesterId, { type: 'course', id: other.id }).includes('EXAMEN: Psicología del desarrollo'), 'No debe salir en otro curso');
  // Calendario solo de exámenes: por titulación, curso y docente; con una asignatura borrada no falla.
  const onlyDegree = buildExamsIcsContent(withExams, { type: 'degree', id: degreeId! });
  assert.equal((onlyDegree.match(/BEGIN:VEVENT/g) ?? []).length, 3);
  assert.ok(!onlyDegree.includes('RRULE:FREQ=WEEKLY'), 'Solo exámenes, sin clases');
  assert.equal((buildExamsIcsContent(withExams, { type: 'degree', id: 'deg-edpri' }).match(/BEGIN:VEVENT/g) ?? []).length, 0);
  assert.equal((buildExamsIcsContent(withExams, { type: 'course', id: subj.courseId }).match(/BEGIN:VEVENT/g) ?? []).length, 3);
  const teacher = withExams.subjects.find((x) => x.id === subj.id)!.professorId;
  if (teacher) assert.ok((buildExamsIcsContent(withExams, { type: 'professor', id: teacher }).match(/BEGIN:VEVENT/g) ?? []).length >= 1);
  const orphaned: AppState = { ...withExams, subjects: withExams.subjects.filter((x) => x.id !== subj.id) };
  assert.doesNotThrow(() => buildExamsIcsContent(orphaned, { type: 'degree', id: degreeId! }));
  assert.doesNotThrow(() => buildIcsCalendarContent(orphaned, 'S1', { type: 'course', id: other.id }));
  assert.ok(!validateState({ ...withExams, config: { ...withExams.config, exams: [{ ...withExams.config.exams![0], subjectName: 'x\u0000y' }] } }).valid, 'Caracteres de control');
  return 'lectura, asignación, validación y .ics OK';
});

runTest('Calendario de exámenes propio: incidencias, aulas y propuesta automática', () => {
  const seed = createSeedState();
  const degreeId = 'deg-edsoc';
  const base: AppState = { ...seed, config: { ...seed.config, exams: [], examCalls: { ord1: { from: '2027-01-11', to: '2027-02-05' } } } };
  // Las aulas del PDF («1.1», «A16») se reconocen frente a las de la aplicación («AULA 1.1»).
  assert.equal(matchRoom(seed.rooms, '1.1')?.id, 'room-11');
  assert.equal(matchRoom(seed.rooms, 'aula a11')?.id, 'room-a11');
  assert.equal(matchRoom(seed.rooms, 'inexistente'), undefined);
  const units = subjectUnits(base, degreeId);
  assert.ok(units.length > 5 && units.every((u) => u.subjectIds.length >= 1));

  // La propuesta es determinista, cae en días laborables de la convocatoria y no repite aula a la misma hora.
  const a = proposeExams(base, { degreeId, call: 'ord1', starts: [9, 12], duration: 2, minGapDays: 1 });
  const b = proposeExams(base, { degreeId, call: 'ord1', starts: [9, 12], duration: 2, minGapDays: 1 });
  assert.deepEqual(a.entries, b.entries);
  assert.ok(a.entries.length > 0 && a.entries.every((e) => e.source === 'auto' && e.date >= '2027-01-11' && e.date <= '2027-02-05'));
  assert.ok(a.entries.every((e) => ![0, 6].includes(new Date(`${e.date}T00:00:00Z`).getUTCDay())), 'sin fines de semana');
  const slots = new Set<string>();
  for (const e of a.entries) { const k = `${e.date}|${e.startHour}|${e.roomId}`; assert.ok(!slots.has(k), 'aula repetida'); slots.add(k); }
  assert.ok(new Set(a.entries.map((e) => e.date)).size >= 8, 'reparte los exámenes por la convocatoria');
  // Solo asignaturas del semestre de la convocatoria.
  assert.ok(a.entries.every((e) => e.subjectIds.every((id) => base.subjects.find((s) => s.id === id)!.semesterId === 'S1')));

  // Aplicada la propuesta, sus incidencias no incluyen choques de aula ni de grupo a la misma hora, y pasa la validación.
  const applied: AppState = { ...base, config: { ...base.config, exams: a.entries } };
  assert.ok(validateState(applied).valid, 'la propuesta es un estado válido');
  assert.equal(examIssues(applied).filter((i) => i.kind === 'room' || i.kind === 'course').length, 0);
  // No vuelve a proponer lo que ya tiene examen.
  assert.equal(proposeExams(applied, { degreeId, call: 'ord1', starts: [9], duration: 2, minGapDays: 1 }).entries.length, 0);

  // Incidencias: mismo curso a la misma hora, aula repetida, fin de semana y fuera de convocatoria.
  const [u1, u2] = units.filter((u) => u.year === 1 && base.subjects.find((s) => s.id === u.subjectIds[0])!.semesterId === 'S1');
  const mk = (id: string, u: typeof u1, date: string, s: number, e: number, room: string) => ({
    id, degreeId, call: 'ord1' as const, date, subjectName: u.label, subjectIds: u.subjectIds, courseIds: u.courseIds, startHour: s, endHour: e, room, source: 'manual' as const,
  });
  const clash: AppState = { ...base, config: { ...base.config, exams: [
    mk('ex-t1', u1, '2027-01-12', 9, 11, 'AULA 1.1'), mk('ex-t2', u2, '2027-01-12', 10, 12, 'aula 1.1'),
    mk('ex-t3', u1, '2027-01-16', 9, 11, 'AULA 1.2'), mk('ex-t4', u2, '2027-03-01', 9, 11, 'AULA 2.1'),
  ] } };
  const kinds = new Set(examIssues(clash).map((i) => i.kind));
  for (const k of ['course', 'room', 'weekend', 'window']) assert.ok(kinds.has(k as never), `falta incidencia ${k}`);
  assert.ok(examIssues(clash).filter((i) => i.severity === 'error').length >= 1);
  // Sin exámenes no hay incidencias, y una convocatoria sin fechas no propone nada ni lanza error.
  assert.equal(examIssues(base).length, 0);
  assert.equal(proposeExams({ ...base, config: { ...base.config, examCalls: {} } }, { degreeId, call: 'ord2', starts: [9], duration: 2, minGapDays: 1 }).entries.length, 0);
  // Origen y aula opcionales se validan.
  assert.ok(!validateState({ ...base, config: { ...base.config, exams: [{ ...mk('ex-t9', u1, '2027-01-12', 9, 11, 'x'), source: 'otro' as never }] } }).valid);
  return `${a.entries.length} exámenes propuestos, incidencias y aulas OK`;
});

runTest('Calendario de exámenes: rendimiento con plantilla completa y propuesta sin choques de docente', () => {
  const seed = createSeedState();
  const profs = Array.from({ length: 200 }, (_, i) => ({ id: `p${i}`, name: `Docente Prueba ${i}`, department: 'Prueba', email: `d${i}@example.org` }));
  const subjects = seed.subjects.map((s, i) => ({ ...s, professorId: `p${i % 200}`, teamIds: [`p${(i + 7) % 200}`] }));
  const windows = { ord1: { from: '2027-01-11', to: '2027-02-05' }, ord2: { from: '2027-05-24', to: '2027-06-18' }, special: { from: '2026-11-02', to: '2026-11-20' }, extra: { from: '2027-07-01', to: '2027-07-15' } };
  let state = { ...seed, professors: profs as unknown as AppState['professors'], subjects, config: { ...seed.config, exams: [], examCalls: windows } } as AppState;
  for (const d of seed.degrees) for (const c of ['ord1', 'ord2', 'special', 'extra'] as const) {
    const p = proposeExams(state, { degreeId: d.id, call: c, starts: [9, 12, 16], duration: 2, minGapDays: 1 });
    state = { ...state, config: { ...state.config, exams: [...(state.config.exams ?? []), ...p.entries] } };
  }
  const n = state.config.exams!.length;
  assert.ok(n > 300, `exámenes propuestos: ${n}`);
  const t0 = performance.now();
  const issues = examIssues(state);
  const ms = performance.now() - t0;
  assert.ok(ms < 1500, `examIssues tarda ${Math.round(ms)} ms con ${n} exámenes`);
  assert.equal(issues.filter((i) => i.kind === 'professor' || i.kind === 'room' || i.kind === 'course').length, 0, 'la propuesta no debe crear choques');
  return `${n} exámenes, incidencias en ${Math.round(ms)} ms`;
});

runTest('Word «Equipo docente»: la letra del grupo («2.º D») decide en titulaciones con grupos C a F', () => {
  const s = createSeedState();
  const target = s.subjects.find((o) => o.courseId === 'course-ep-2d' && o.code && s.subjects.filter((x) => x.degreeId === o.degreeId && x.code === o.code).length >= 4)!;
  assert.ok(target, 'el seed tiene una asignatura de 2.º en varios grupos');
  const doc = (group: string) => docxOf(
    `<w:tbl>${wr([wc('Plan'), wc('42'), wc('Curso académico'), wc('2026-2027')])}${wr([wc('Titulación'), wc('Grado en Educación Primaria'), wc('Grupo'), wc(group)])}</w:tbl>`
    + `<w:tbl>${wr([wc('Asignatura'), wc('Créditos ECTS'), wc('Semestre'), wc('Profesorado')])}${wr([wc(`${target.code}  ${target.name}`), wc('6'), wc(target.semesterId === 'S1' ? '1' : '2'), wc('Ficticia Uno, Ana')])}</w:tbl>`);
  for (const [group, expected] of [['2.º D', 'course-ep-2d'], ['2.º C', 'course-ep-2c'], ['2º-F', 'course-ep-2f']] as const) {
    const tables = docxSheets(doc(group), 'eq.docx').map((x) => ({ name: `eq.docx · ${x.sheet}`, rows: x.data }));
    const p = previewTeacherImport(s, tables);
    assert.equal(p.errors.length, 0, group);
    assert.ok(!p.warnings.some((w) => /no se puede decidir el grupo/.test(w)), `${group}: se decide el grupo`);
    const withTeacher = p.candidate.subjects.filter((o) => o.code === target.code && (o.professorId || o.teamIds?.length));
    assert.deepEqual(withTeacher.map((o) => o.courseId), [expected], `${group}: solo su grupo`);
  }
  return 'grupos C, D y F reconocidos por la letra';
});

runTest('Documento de exámenes: convocatorias, cursos, filtros, Excel sin fórmulas y sin docentes', () => {
  const seed = createSeedState();
  const first = seed.subjects.find((s) => s.courseId === 'course-edsoc-1' && s.semesterId === 'S1')!;
  const third = seed.subjects.find((s) => s.courseId === 'course-edsoc-3' && s.semesterId === 'S1')!;
  const mk = (id: string, s: typeof first, call: 'ord1' | 'extra', date: string, extra = {}) => ({ id, degreeId: 'deg-edsoc', call, date, subjectName: s.name, subjectIds: [s.id], courseIds: [s.courseId], startHour: 9, endHour: 11, room: 'AULA 1.1', ...extra });
  const st: AppState = {
    ...seed,
    professors: [{ id: 'p1', name: 'Docente Reservado', department: 'x', email: 'd@example.org' }] as unknown as AppState['professors'],
    subjects: seed.subjects.map((s) => (s.id === first.id ? { ...s, professorId: 'p1' } : s)),
    config: { ...seed.config, examCalls: { ord1: { from: '2027-01-11', to: '2027-02-05' } }, exams: [
      mk('ex-2', third, 'ord1', '2027-01-20'), mk('ex-1', first, 'ord1', '2027-01-13', { subjectName: '=1+1' }),
      mk('ex-3', first, 'extra', '2027-07-05', { startHour: undefined, endHour: undefined, oral: true, room: undefined }),
    ] },
  };
  const all = buildExamDocument(st, { degreeId: 'deg-edsoc', call: 'all' });
  assert.deepEqual(all.calls.map((c) => [c.call, c.total]), [['ord1', 2], ['extra', 1]]);
  assert.deepEqual(all.calls[0].years.map((y) => y.title), ['1.º curso', '3.º curso']);
  assert.equal(all.calls[0].window, 'Del 11/01/2027 al 05/02/2027');
  assert.deepEqual([all.calls[0].years[0].rows[0].date, all.calls[0].years[0].rows[0].day, all.unconfirmed, all.conflicts], ['13/01/2027', 'miércoles', 1, 0]);
  assert.equal(buildExamDocument(st, { degreeId: 'deg-edsoc', call: 'ord1', courseId: 'course-edsoc-3' }).total, 1);
  assert.equal(buildExamDocument(st, { degreeId: 'deg-edpri', call: 'all' }).total, 0);
  const book = buildExamsWorkbook(st, { degreeId: 'deg-edsoc', call: 'all' });
  assert.equal(book.length, 2);
  assert.equal(new Set(book.map((b) => b.sheet)).size, 2);
  const text = JSON.stringify(book);
  assert.ok(!text.includes('"value":"=1+1"'), 'texto que empieza por = neutralizado');
  assert.ok(!(text + JSON.stringify(all)).includes('Docente Reservado'), 'sin docentes');
  assert.ok(text.includes('BORRADOR') && text.includes('Por confirmar'));
  assert.throws(() => buildExamsWorkbook(st, { degreeId: 'deg-edpri', call: 'all' }));
  return '2 convocatorias, 2 cursos';
});

runTest('Recordatorio de copia: avisa a los 7 días de cambios sin copiar, se pospone y se borra al copiar', () => {
  const at = (day: number) => new Date(Date.UTC(2027, 0, day, 10));
  assert.equal(daysToRemind({}, at(30)), null, 'sin cambios no avisa');
  const changed = noteChange({}, at(1));
  assert.equal(noteChange(changed, at(5)), changed, 'un cambio posterior no retrasa el aviso');
  assert.equal(daysToRemind(changed, at(7)), null);
  assert.equal(daysToRemind(changed, at(8)), 7);
  const later = snooze(changed, at(8));
  assert.equal(daysToRemind(later, new Date(at(9).getTime() - 1)), null);
  assert.equal(daysToRemind(later, at(9)), 8);
  assert.equal(daysToRemind(noteBackup(at(9)), at(60)), null, 'con copia y sin cambios no avisa');
  assert.deepEqual([parseBackupLog('{roto'), parseBackupLog('null'), daysToRemind(parseBackupLog('{"pendingSince":"no es fecha"}'), at(60))], [{}, {}, null]);
  return 'aviso, aplazamiento y copia';
});

runTest('Exámenes por grupo: un aula para cada uno, la habitual si está libre, y mismo día y hora', () => {
  const seed = createSeedState();
  const base: AppState = { ...seed, config: { ...seed.config, exams: [], examCalls: { ord1: { from: '2027-01-11', to: '2027-02-05' } } } };
  const opts = { degreeId: 'deg-edpri', call: 'ord1' as const, starts: [9, 12], duration: 2, minGapDays: 1 };
  const p = proposeExams(base, opts);
  assert.equal(p.unplaced.length, 0);
  const one = proposeExams(base, { ...opts, oneRoom: true });
  assert.ok(p.entries.length > one.entries.length, 'más exámenes que asignaturas');
  const unit = subjectUnits(base, 'deg-edpri').find((u) => u.year === 1 && u.courseIds.length === 4 && base.subjects.find((s) => s.id === u.subjectIds[0])!.semesterId === 'S1')!;
  const mine = p.entries.filter((e) => e.subjectIds.some((id) => unit.subjectIds.includes(id)));
  assert.deepEqual(mine.map((e) => e.groups), [['C'], ['D'], ['E'], ['F']]);
  assert.equal(new Set(mine.map((e) => `${e.date}|${e.startHour}`)).size, 1, 'mismo día y hora');
  const room = (id: string) => base.rooms.find((r) => r.id === id)!.name;
  assert.deepEqual(mine.map((e) => room(e.roomId!)), ['AULA 1.1', 'AULA 1.2', 'AULA 2.1', 'AULA 2.5'], 'cada grupo en su aula habitual');
  // Las ofertas compartidas (una sola clase para varios grupos) siguen siendo un solo examen.
  const shared = base.subjects.filter((s) => s.degreeId === 'deg-edpri' && s.sharedOfferKey);
  const key = shared.map((s) => s.sharedOfferKey!).find((k) => shared.filter((s) => s.sharedOfferKey === k).length > 1)!;
  const together = shared.filter((s) => s.sharedOfferKey === key);
  assert.equal(examClusters(together).length, 1);
  const second = proposeExams({ ...base, config: { ...base.config, examCalls: { extra: { from: '2027-06-21', to: '2027-07-16' } } } }, { ...opts, call: 'extra' });
  assert.equal(second.entries.filter((e) => together.some((s) => e.subjectIds.includes(s.id))).length, 1);
  // Todas las asignaturas, una sola vez, sin choques ni identificadores repetidos.
  const all = p.entries.flatMap((e) => e.subjectIds);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([...all].sort(), one.entries.flatMap((e) => e.subjectIds).sort());
  const applied: AppState = { ...base, config: { ...base.config, exams: p.entries } };
  assert.ok(validateState(applied).valid);
  assert.equal(examIssues(applied).filter((i) => ['room', 'course', 'duplicate'].includes(i.kind)).length, 0);
  // Si falta un grupo, se propone el mismo día y a la misma hora que los demás.
  const missing = { ...applied, config: { ...applied.config, exams: p.entries.filter((e) => e !== mine[1]) } };
  const again = proposeExams(missing, opts).entries;
  assert.deepEqual([again.length, again[0].date, again[0].startHour, again[0].groups], [1, mine[0].date, mine[0].startHour, ['D']]);
  // Separar un examen conjunto: aula habitual ocupada por otro examen, se busca otra libre; sin aulas, queda sin asignar.
  const joint = one.entries.find((e) => e.subjectIds.length === 4 && e.subjectIds.every((id) => unit.subjectIds.includes(id)))!;
  const blocker = { ...joint, id: 'ex-otro', subjectIds: [], courseIds: [], room: 'AULA 1.1', roomId: 'room-11' };
  const split = splitByGroup(base, joint, [blocker]);
  assert.equal(split.length, 4);
  assert.equal(new Set(split.map((e) => e.roomId)).size, 4);
  assert.ok(!split.some((e) => e.roomId === 'room-11'));
  assert.equal(new Set(split.map((e) => e.id)).size, 4);
  const full = base.rooms.map((r, i) => ({ ...blocker, id: `ex-b${i}`, room: r.name, roomId: r.id }));
  assert.ok(splitByGroup(base, joint, full).every((e) => !e.room && !e.roomId));
  // Un examen del PDF con varias aulas las ocupa todas.
  const several = { ...blocker, room: '1.1, 1.2', roomId: undefined };
  assert.ok(!splitByGroup(base, joint, [several]).some((e) => ['room-11', 'room-12'].includes(e.roomId!)));
  assert.ok(examIssues({ ...base, config: { ...base.config, exams: [several, { ...mine[1], date: several.date, startHour: several.startHour, endHour: several.endHour, room: 'AULA 1.2', subjectName: 'Otra' }].map(({ roomId: _r, ...e }) => ({ ...e, subjectName: e.id === 'ex-otro' ? 'Una' : e.subjectName })) } }).some((i) => i.kind === 'room'));
  assert.equal(hourLabel({ startHour: 9.5, endHour: 11 }), '9:30 a 11:00');
  // En el documento los grupos comparten fila; un aviso de fecha no se repite por grupo.
  const doc = buildExamDocument(applied, { degreeId: 'deg-edpri', call: 'ord1' });
  const row = doc.calls[0].years[0].rows.find((r) => r.date === mine[0].date.split('-').reverse().join('/'))!;
  assert.deepEqual(row.parts.map((x) => x.groups), ['1.º C', '1.º D', '1.º E', '1.º F']);
  const late = { ...base, config: { ...base.config, exams: mine.map((e) => ({ ...e, date: '2027-02-13' })) } };
  const li = examIssues(late);
  assert.deepEqual(li.map((i) => [i.kind, i.examIds.length]).sort(), [['weekend', 4], ['window', 4]]);
  return `${p.entries.length} exámenes de ${one.entries.length} asignaturas`;
});

runTest('Exámenes de clases compartidas entre titulaciones: mismo día, hora y aula, en cualquier orden', () => {
  const seed = createSeedState();
  const windows = { ord1: { from: '2027-01-11', to: '2027-02-05' }, ord2: { from: '2027-05-24', to: '2027-06-18' } };
  const base: AppState = { ...seed, config: { ...seed.config, exams: [], examCalls: windows } };
  const o = sharedOffers(base);
  const run = (order: string[], separateDegrees = false) => order.reduce((st, degreeId) => (['ord1', 'ord2'] as const).reduce((s, call) => {
    const p = proposeExams(s, { degreeId, call, starts: [9, 12], duration: 2, minGapDays: 1, separateDegrees });
    assert.equal(p.unplaced.length, 0, `${degreeId} ${call}`);
    return { ...s, config: { ...s.config, exams: [...s.config.exams!, ...p.entries] } };
  }, st), base);
  const order = ['deg-edpri', 'deg-edinf', 'deg-doble'];
  const pairs = (s: AppState) => s.config.exams!.filter((e) => e.degreeId === 'deg-doble').flatMap((d) => s.config.exams!.filter((e) => o.sameExam(d, e)).map((e) => [d, e] as const));
  let n = 0;
  for (const list of [order, [...order].reverse()]) {
    const s = run(list);
    const all = pairs(s);
    n = all.length;
    assert.ok(n > 60 && all.every(([a, b]) => a.date === b.date && a.startHour === b.startHour && a.endHour === b.endHour && a.roomId === b.roomId), `coinciden (${list[0]} primero)`);
    // El Doble Grado cursa asignaturas de las dos titulaciones: no puede tener dos exámenes a la vez ni el mismo día.
    assert.deepEqual(examIssues(s).map((i) => i.kind), []);
    assert.ok(validateState(s).valid);
    const ids = s.config.exams!.flatMap((e) => e.subjectIds.map((id) => `${e.call}|${id}`));
    assert.equal(new Set(ids).size, ids.length, 'ninguna asignatura repetida');
  }
  // Se puede pedir un examen aparte; entonces se avisa de que no coinciden, salvo que las dos fechas vengan de los PDF.
  const apart = run(order, true);
  assert.ok(pairs(apart).some(([a, b]) => a.date !== b.date || a.startHour !== b.startHour));
  assert.ok(examIssues(apart).some((i) => i.kind === 'shared'));
  const official = { ...apart, config: { ...apart.config, exams: apart.config.exams!.map((e) => ({ ...e, source: 'pdf' as const })) } };
  assert.ok(!examIssues(official).some((i) => i.kind === 'shared'));
  // Alta manual: se añade también en la otra titulación, una sola vez y con identificador propio.
  const host = run(['deg-edpri']).config.exams!.find((e) => o.partners(e.subjectIds, e.degreeId).length === 1)!;
  const [twin] = mirrorExam(base, host, [host]);
  assert.deepEqual([twin.degreeId, twin.date, twin.startHour, twin.roomId, twin.subjectName], ['deg-doble', host.date, host.startHour, host.roomId, host.subjectName]);
  assert.equal(mirrorExam(base, host, [host, twin]).length, 0);
  assert.notEqual(mirrorExam(base, host, [host, { ...twin, call: 'extra' }])[0].id, twin.id);
  return `${n} exámenes comunes`;
});

runTest('Sin peticiones a terceros: tipografía propia, íntegra y con su licencia', () => {
  const dir = 'public/vendor/plus-jakarta-sans';
  const sums = readFileSync(`${dir}/SHA256SUMS`, 'utf8').trim().split('\n').map((l) => l.split(/\s+/));
  assert.equal(sums.length, 2);
  for (const [sum, file] of sums) assert.equal(createHash('sha256').update(readFileSync(`${dir}/${file}`)).digest('hex'), sum, file);
  assert.match(readFileSync(`${dir}/LICENSE`, 'utf8'), /SIL Open Font License/i);
  const html = readFileSync('index.html', 'utf8');
  assert.doesNotMatch(html, /<(?:link|script|img|iframe)[^>]+https?:/i, 'index.html no carga nada externo');
  const css = readFileSync('src/index.css', 'utf8');
  assert.doesNotMatch(css, /https?:/, 'la hoja de estilos no carga nada externo');
  for (const [, file] of sums) assert.ok(css.includes(file), `${file} se usa`);
  return `${sums.length} ficheros de tipografía`;
});

runTest('Ayuda: los rótulos citados existen en la aplicación y el buscador ignora tildes y mayúsculas', () => {
  const files = (dir: string): string[] => readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(`${dir}/${e.name}`) : /\.tsx?$/.test(e.name) && e.name !== 'helpContent.ts' ? [`${dir}/${e.name}`] : []));
  const source = files('src').map((f) => readFileSync(f, 'utf8')).join('\n').replace(/\s+/g, ' ');
  const quoted = [...new Set(HELP.flatMap((s) => [...helpText(s).matchAll(/«([^»]+)»/g)].map((m) => m[1])))];
  assert.ok(quoted.length > 25);
  assert.deepEqual(quoted.filter((q) => !source.includes(q)), [], 'rótulos citados que ya no existen');
  assert.equal(new Set(HELP.map((s) => s.id)).size, HELP.length);
  assert.ok(HELP.every((s) => (helpText(s).split('**').length - 1) % 2 === 0));
  assert.ok(searchHelp('EXAMENES convocatoria').some((s) => s.id === 'examenes'));
  assert.equal(searchHelp('  ').length, HELP.length);
  assert.equal(searchHelp('zzzz').length, 0);
  return `${HELP.length} apartados, ${quoted.length} rótulos`;
});

runTest('Borrar una titulación, un curso, una asignatura, un aula o una franja deja siempre un estado que se puede guardar', () => {
  const seed = createSeedState();
  const first = proposeExams({ ...seed, config: { ...seed.config, exams: [], examCalls: { ord1: { from: '2027-01-11', to: '2027-02-05' } } } }, { degreeId: 'deg-edsoc', call: 'ord1', starts: [9], duration: 2, minGapDays: 1 }).entries;
  const subjectId = first[0].subjectIds[0];
  const other = seed.subjects.find((s) => s.degreeId === 'deg-edpri')!;
  const slot = seed.config.timeSlots[0].id;
  const base = { ...seed, config: { ...seed.config, exams: first, subjectDateChanges: [
    { id: 'c1', subjectId, date: '2026-10-05', kind: 'cancelled', slotId: slot }, { id: 'c2', subjectId: other.id, date: '2026-10-05', kind: 'cancelled' },
  ] } } as AppState;
  assert.ok(validateState(base).valid);
  const without = (test: (s: { degreeId: string; courseId?: string; id: string }) => boolean) => ({
    subjects: base.subjects.filter((s) => !test(s)), sessions: base.sessions.filter((x) => !test(base.subjects.find((s) => s.id === x.subjectId)!)),
  });
  // Titulación: sin la limpieza el estado no era válido y la aplicación dejaba de guardar.
  const raw = { ...base, degrees: base.degrees.filter((d) => d.id !== 'deg-edsoc'), courses: base.courses.filter((c) => c.degreeId !== 'deg-edsoc'), ...without((s) => s.degreeId === 'deg-edsoc') };
  assert.ok(!validateState(raw).valid);
  const degree = keepReferences(base, raw);
  assert.ok(validateState(degree).valid);
  assert.deepEqual([degree.config.exams!.length, degree.config.subjectDateChanges!.map((c) => c.id)], [0, ['c2']]);
  // Asignatura: desaparecen su examen y su cambio puntual, y nada más.
  const subject = keepReferences(base, { ...base, ...without((s) => s.id === subjectId) });
  assert.ok(validateState(subject).valid);
  assert.equal(subject.config.exams!.length, first.length - 1);
  assert.ok(!examIssues(subject).some((i) => i.kind === 'stale'));
  // Un examen de varias asignaturas conserva las que quedan.
  const joint = { ...first[0], subjectIds: [subjectId, first[1].subjectIds[0]] };
  const shared = { ...base, config: { ...base.config, exams: [joint] } };
  assert.deepEqual(keepReferences(shared, { ...shared, ...without((s) => s.id === subjectId) }).config.exams![0].subjectIds, [first[1].subjectIds[0]]);
  // Curso.
  const courseId = first[0].courseIds[0];
  const course = keepReferences(base, { ...base, courses: base.courses.filter((c) => c.id !== courseId), ...without((s) => s.courseId === courseId) });
  assert.ok(validateState(course).valid && !course.config.exams!.some((e) => e.courseIds.includes(courseId)));
  // Aula: borrada, el examen queda sin aula; renombrada, cambia también en el examen.
  const roomId = first[0].roomId!;
  const removed = keepReferences(base, { ...base, rooms: base.rooms.filter((r) => r.id !== roomId) });
  assert.ok(removed.config.exams!.every((e) => e.roomId !== roomId) && removed.config.exams![0].room === undefined);
  const renamed = keepReferences(base, { ...base, rooms: base.rooms.map((r) => (r.id === roomId ? { ...r, name: 'AULA MAGNA' } : r)) });
  assert.equal(renamed.config.exams![0].room, 'AULA MAGNA');
  // Franja horaria.
  const slots = keepReferences(base, { ...base, config: { ...base.config, timeSlots: base.config.timeSlots.filter((x) => x.id !== slot) } });
  assert.deepEqual(slots.config.subjectDateChanges!.map((c) => c.id), ['c2']);
  // Lo que no toca referencias no crea un estado nuevo, y un examen que ya era huérfano se conserva.
  assert.equal(keepReferences(base, base), base);
  const edit = { ...base, sessions: [...base.sessions] };
  assert.equal(keepReferences(base, edit), edit);
  const orphan = { ...base, config: { ...base.config, exams: [{ ...first[0], subjectIds: ['ya-no-existe'] }] } };
  assert.equal(keepReferences(orphan, { ...orphan, ...without((s) => s.id === subjectId) }).config.exams!.length, 1);
  assert.match(deletionSummary(base, 'degree', 'deg-edsoc'), new RegExp(`4 cursos, \\d+ asignaturas, \\d+ clases, ${first.length} exámenes`));
  return deletionSummary(base, 'degree', 'deg-edsoc');
});

console.log('\n=== Suite de Pruebas de Regresion — Gestor Horario eDUC ===\n');
let failed = 0;
for (const r of results) {
  const icon = r.passed ? 'PASS' : 'FAIL';
  console.log(`[${icon}] ${r.name} (${r.ms}ms)`);
  console.log(`       ${r.detail}`);
  if (!r.passed) failed++;
}

console.log(`\nResultado: ${results.length - failed}/${results.length} pruebas superadas.\n`);

if (failed > 0) {
  process.exit(1);
}
