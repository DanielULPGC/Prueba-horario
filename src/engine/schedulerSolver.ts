import type {Reservation} from './roomReservations';
import {resolveTeachingRange,calendarCourseIndex} from './academicCalendar';
import {
  AppState,
  CourseGroup,
  DayId,
  GenerationIssue,
  GenerationOptions,
  GenerationReport,
  Room,
  ScheduledSession,
  SessionKind,
  SolverProgress,
  Subject,
  TaskDomainDiagnostic,
  PendingTaskDiagnostic,
} from '../types/schedule';
import {
  computeScheduleMetrics,
  detectConflicts,
  getCourseActiveTimeSlots,
  getRequiredCapacity,
  getSessionWeekRange,
  weekRangesOverlap,
} from './conflictDetector';
import { resolvePhysicalAttendance, type PhysicalMember } from './attendance';
import { validateScheduleIndependently, validateGenerationTransition } from './independentValidator';

interface TaskMember {
  subject: Subject;
  course: CourseGroup;
  hasParallel: boolean;
  parallelColumns: string[];
  periodId?: string;
  weekRange: [number, number];
}

interface SessionTask {
  taskId: string;
  primary: TaskMember;
  members: TaskMember[];
  sharedOfferKey?: string;
  kind: SessionKind;
  unitIndex: number;
  allowedDays: DayId[];
  allowedSlotIds: string[];
  candidateRooms: Room[];
  isParallelChoice: boolean;
  /** When a fixed session outside/locked in scope already defines this shared offer slot */
  mirrorFixed?: { day: DayId; slotId: string; roomId: string; professorId: string };
}

interface CandidatePlacement {
  day: DayId;
  slotId: string;
  roomId: string;
  parallelRoomId?: string;
  score: number;
}

export interface SolverResult {
  sessions: ScheduledSession[];
  report: GenerationReport;
}

// Fast deterministic PRNG (Mulberry32) for reproducible multi-start alternatives
function createRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// R28.2: bounded profiles affect only soft quality; absent profile retains historical behavior.
const PRIORITIES = {balanced:{spread:1,room:1,teacher:1,building:1,gap:1},students:{spread:2,room:1,teacher:1,building:2,gap:3},teachers:{spread:1,room:1,teacher:3,building:2,gap:1},rooms:{spread:1,room:3,teacher:1,building:2,gap:1}} as const;
function priorityWeights(options:GenerationOptions) {
  if(options.priorityProfile===undefined) return PRIORITIES.balanced;
  if(!Object.prototype.hasOwnProperty.call(PRIORITIES,options.priorityProfile)) throw Error('Perfil de prioridad inválido.');
  return PRIORITIES[options.priorityProfile];
}
export function priorityQuality(state:AppState,options:GenerationOptions) {
  const w=priorityWeights(options),sem=options.semesterId,m=computeScheduleMetrics(state,sem,options.scope==='course'?options.courseId:undefined);
  const subjects=new Map(state.subjects.map(s=>[s.id,s])),groups=new Map(state.courses.map(g=>[g.id,g]));
  let offPreferredRoom=0,repeated=0; const buckets=new Map<string,number>();
  for(const s of state.sessions.filter(s=>s.semesterId===sem&&(options.scope!=='course'||s.courseId===options.courseId))){
    const sub=subjects.get(s.subjectId),g=groups.get(s.courseId)?.semesters[sem];
    const preferred=s.parallelRoomId?sub?.preferredParallelRoomId:(s.kind==='desdoblado'?sub?.desdobladoRoomId:sub?.preferredRoomId)||g?.defaultRoomId;
    if(preferred&&s.roomId!==preferred) offPreferredRoom++;
    if(s.kind!=='desdoblado'){const key=JSON.stringify([s.subjectId,s.periodId??'',s.day]);const n=buckets.get(key)??0;if(n)repeated++;buckets.set(key,n+1);}
  }
  const score= (options.avoidSameDayRepeat?36*w.spread*repeated:0)+20*w.room*m.roomInstabilityCount+(options.preferDefaultRoom?10*w.room*offPreferredRoom:0)+(options.respectProfessorPreferences?-5*w.teacher*m.preferredSlotsHit:0)+(options.minimizeBuildingSwitches!==false?w.building*(16*m.studentBuildingSwitches+14*m.profBuildingSwitches)+30*w.gap*m.studentGaps:0);
  return {score,offPreferredRoom,repeated,studentGaps:m.studentGaps,studentBuildingSwitches:m.studentBuildingSwitches,profBuildingSwitches:m.profBuildingSwitches,preferredSlotsHit:m.preferredSlotsHit,roomInstabilityCount:m.roomInstabilityCount};
}
// Lexicographic ordering: mandatory findings, missing blocks, then weighted quality.
export function comparePriorityTuples(a:readonly number[],b:readonly number[]){for(let i=0;i<a.length;i++){if(a[i]!==b[i])return a[i]-b[i];}return 0;}

export function generateAutomatedSchedule(
  state: AppState,
  options: GenerationOptions,
  onProgress?: (progress: SolverProgress) => void,
  reservations: readonly Reservation[] = [],
  positionAllowed?: (day:DayId, slot:string, room:string, ranges:[number,number][])=>boolean
): SolverResult {
  priorityWeights(options);
  const runs = Math.max(1, Math.min(5, options.multiStartRuns ?? 1));
  const baseSeed = options.seed ?? 1;

  if (runs === 1) {
    return runSingleSeedSolver(state, { ...options, seed: baseSeed }, onProgress, reservations, positionAllowed);
  }

  const totalStart = performance.now();
  let bestResult: SolverResult | null = null;
  let bestScoreTuple: [number, number, number, number] | null = null;
  let bestRunIndex = 1;

  for (let r = 0; r < runs; r++) {
    const runSeed = baseSeed + r;
    const runResult = runSingleSeedSolver(
      state,
      { ...options, seed: runSeed },
      (p) => {
        if (!onProgress) return;
        const scaled = Math.min(98, Math.round(((r + p.percent / 100) / runs) * 98));
        onProgress({
          ...p,
          percent: scaled,
          message: `Semilla ${r + 1}/${runs} · ${p.message}`,
        });
      }, reservations, positionAllowed
    );

    const nextSt: AppState = { ...state, sessions: runResult.sessions };
    const warns = detectConflicts(nextSt, options.semesterId).filter(
      (c) => c.severity === 'warning'
    ).length;
    let tuple: [number, number, number, number] = [
      runResult.report.remainingErrors + (runResult.report.independentValidation?.violations.length ?? 0) + (runResult.report.transitionValidation?.violations.filter(v=>v.code!=='MISSING_KIND').length??0),
      runResult.report.issues.reduce((n,i)=>n+i.missingSessions,0),
      warns,
      runResult.report.metricsAfter?.objectivePenalty ?? 999999,
    ];

    if(options.priorityProfile!==undefined){
      const independent=(runResult.report.independentValidation?.violations??[]).filter(v=>!['PERIOD_DOCUMENTED_COUNT','SHARED_ATTENDANCE_STALE','PERIOD_REQUIREMENT_STALE'].includes(v.code));
      const positions=nextSt.sessions.filter(s=>s.semesterId===options.semesterId).filter(s=>{
        const range=getSessionWeekRange(nextSt.courses.find(c=>c.id===s.courseId),s);
        if(positionAllowed&&!positionAllowed(s.day,s.slotId,s.roomId,[range]))return true;
        const slot=nextSt.config.timeSlots.find(t=>t.id===s.slotId);
        return reservations.some(r=>{const t=nextSt.config.timeSlots.find(t=>t.id===r.slotId);return r.semester===options.semesterId&&r.roomId===s.roomId&&r.day===s.day&&!!slot&&!!t&&slot.startHour<t.endHour&&t.startHour<slot.endHour&&weekRangesOverlap(range,[r.startWeek,r.endWeek]);});
      }).length;
      tuple=[runResult.report.remainingErrors+independent.length+positions+(runResult.report.transitionValidation?.violations.filter(v=>v.code!=='MISSING_KIND').length??0),runResult.report.issues.reduce((n,i)=>n+i.missingSessions,0),priorityQuality(nextSt,options).score,0];
    }
    const isBetter =
      !bestScoreTuple ||
      tuple[0] < bestScoreTuple[0] ||
      (tuple[0] === bestScoreTuple[0] && tuple[1] < bestScoreTuple[1]) ||
      (tuple[0] === bestScoreTuple[0] &&
        tuple[1] === bestScoreTuple[1] &&
        tuple[2] < bestScoreTuple[2]) ||
      (tuple[0] === bestScoreTuple[0] &&
        tuple[1] === bestScoreTuple[1] &&
        tuple[2] === bestScoreTuple[2] &&
        tuple[3] < bestScoreTuple[3]);

    if (isBetter) {
      bestResult = runResult;
      bestScoreTuple = tuple;
      bestRunIndex = r + 1;
    }
  }

  const finalRes = bestResult!;
  if (onProgress) {
    onProgress({
      phase: 'done',
      percent: 100,
      message: `Mejor solución seleccionada (semilla #${finalRes.report.seedUsed ?? baseSeed})`,
      improvements: finalRes.report.localSearchImprovements,
      bestPenalty: finalRes.report.metricsAfter?.objectivePenalty,
    });
  }

  return {
    sessions: finalRes.sessions,
    report: {
      ...finalRes.report,
      durationMs: Math.max(1, Math.round(performance.now() - totalStart)),
      bestRunIndex,
    },
  };
}

function runSingleSeedSolver(
  state: AppState,
  options: GenerationOptions,
  onProgress?: (progress: SolverProgress) => void,
  reservations: readonly Reservation[] = [],
  positionAllowed?: (day:DayId, slot:string, room:string, ranges:[number,number][])=>boolean
): SolverResult {
  const startTime = performance.now();
  const {
    scope,
    semesterId,
    degreeId,
    courseId,
    respectLocked,
    minimizeBuildingSwitches = true,
    enforceRoomCapacity = true,
    enforceProfessorMaxHours = true,
    optimizeLocalSearch = true,
    syncLinkedGroups = true,
  } = options;
  const w=priorityWeights(options);
  const seedUsed = options.seed ?? 1;
  const rng = createRng(seedUsed);

  const emitProgress = (progress: SolverProgress) => {
    if (onProgress) onProgress(progress);
  };

  emitProgress({
    phase: 'csp',
    percent: 5,
    message: 'Analizando restricciones, aulas y ofertas compartidas...',
  });

  const isBaseInScope = (s: { semesterId: string; degreeId: string; courseId: string }) => {
    if (s.semesterId !== semesterId) return false;
    if (scope === 'faculty') return true;
    if (scope === 'degree') return s.degreeId === degreeId;
    return s.courseId === courseId;
  };

  // When syncLinkedGroups is active on a partial scope (course/degree), include linked sharedOfferKey partners
  // (e.g. Doble Grado mirroring Primaria/Infantil) so shared physical offers move atomically without desync.
  const syncedSharedKeys = new Set<string>();
  if (syncLinkedGroups && scope !== 'faculty') {
    for (const sub of state.subjects) {
      if (isBaseInScope(sub) && sub.sharedOfferKey) {
        syncedSharedKeys.add(sub.sharedOfferKey);
      }
    }
    for (const ses of state.sessions) {
      if (isBaseInScope(ses) && ses.sharedOfferKey) {
        syncedSharedKeys.add(ses.sharedOfferKey);
      }
    }
  }

  const isSessionInScope = (s: {
    semesterId: string;
    degreeId: string;
    courseId: string;
    sharedOfferKey?: string;
  }) => {
    if (s.semesterId !== semesterId) return false;
    if (isBaseInScope(s)) return true;
    if (syncedSharedKeys.size > 0 && s.sharedOfferKey && syncedSharedKeys.has(s.sharedOfferKey)) {
      return true;
    }
    return false;
  };

  const courseMap = calendarCourseIndex(state);
  const profMap = new Map(state.professors.map((p) => [p.id, p]));
  const roomMap = new Map(state.rooms.map((r) => [r.id, r]));
  const subjectMap = new Map(state.subjects.map((s) => [s.id, s]));
  const timeSlots = state.config.timeSlots;
  const slotIdxMap = new Map(timeSlots.map((t, i) => [t.id, i]));
  // R25.2a: reservations are hard constraints in every placement path. A shared
  // task is blocked if any member is active during the reserved interval.
  const blockedRanges = new Map<string, [number, number][]>();
  for(const r of reservations) if(r.semester===semesterId){
    const t=timeSlots.find(x=>x.id===r.slotId); if(!t)throw Error('Franja de reserva desconocida.');
    for(const slot of timeSlots) if(slot.startHour<t.endHour&&t.startHour<slot.endHour){
      const k=`${r.day}__${slot.id}__${r.roomId}`;
      blockedRanges.set(k,[...(blockedRanges.get(k)??[]),[r.startWeek,r.endWeek]]);
    }
  }
  const reservationBlocked=(day:DayId,slot:string,room:string,ranges:[number,number][])=>
    (positionAllowed!==undefined&&!positionAllowed(day,slot,room,ranges)) ||
    (blockedRanges.get(`${day}__${slot}__${room}`)??[]).some(a=>ranges.some(b=>weekRangesOverlap(a,b)));

  const slotMetaMap = new Map(timeSlots.map((t, i) => [t.id, { ...t, idx: i }]));
  const slotDurationMap = new Map(
    timeSlots.map((t) => [t.id, Math.max(1, t.endHour - t.startHour)])
  );

  // Shift-local indices for morning & afternoon gap detection
  const shiftSlotsMap: Record<'manana' | 'tarde', string[]> = {
    manana: timeSlots.filter((t) => t.shift === 'manana').map((t) => t.id),
    tarde: timeSlots.filter((t) => t.shift === 'tarde').map((t) => t.id),
  };

  // Detect each subject's primary periodId (from existing sessions or course weekPeriods)
  const primaryPeriodBySubject = new Map<string, string | undefined>();
  const secondaryPeriodIds = new Set<string>();
  for (const crs of state.courses) {
    const periods = crs.semesters[semesterId]?.weekPeriods;
    if (!periods || periods.length <= 1) continue;
    for (let i = 1; i < periods.length; i++) {
      const p = periods[i];
      const prev = periods[i - 1];
      if (p.startWeek > prev.endWeek) {
        // Check if this period duplicates subjects from prev period
        const pSes = state.sessions.filter(
          (s) => s.semesterId === semesterId && s.courseId === crs.id && s.periodId === p.id
        );
        const prevSubs = new Set(
          state.sessions
            .filter(
              (s) => s.semesterId === semesterId && s.courseId === crs.id && s.periodId === prev.id
            )
            .map((s) => s.subjectId)
        );
        if (pSes.length > 0 && pSes.every((s) => prevSubs.has(s.subjectId))) {
          secondaryPeriodIds.add(p.id);
        }
      }
    }
  }

  for (const sub of state.subjects) {
    if (sub.semesterId !== semesterId) continue;
    const crs = courseMap.get(sub.courseId);
    const periods = crs?.semesters[semesterId]?.weekPeriods;
    if (!periods || periods.length === 0) continue;
    const existing = state.sessions.find(
      (s) =>
        s.semesterId === semesterId &&
        s.subjectId === sub.id &&
        s.periodId &&
        !secondaryPeriodIds.has(s.periodId)
    );
    primaryPeriodBySubject.set(sub.id, existing?.periodId ?? periods[0].id);
  }

  // Fixed sessions: everything outside scope + locked sessions inside scope + secondary continuation periods
  const fixedSessions: ScheduledSession[] = [];
  let keptLocked = 0;

  for (const ses of state.sessions) {
    if (!isSessionInScope(ses)) {
      fixedSessions.push(ses);
    } else if (ses.periodId && secondaryPeriodIds.has(ses.periodId)) {
      // Preserve secondary disjoint week-period continuation subtables (e.g. W7-10 / W15)
      fixedSessions.push(ses);
    } else if (respectLocked && ses.locked) {
      fixedSessions.push(ses);
      keptLocked++;
    }
  }

  // Index fixed sessions by sharedOfferKey so in-scope linked subjects mirror fixed hosts atomically
  const fixedBySharedKey = new Map<string, ScheduledSession[]>();
  for (const ses of fixedSessions) {
    if (ses.semesterId !== semesterId || !ses.sharedOfferKey) continue;
    const list = fixedBySharedKey.get(ses.sharedOfferKey) ?? [];
    if (!list.some((x) => x.day === ses.day && x.slotId === ses.slotId && x.kind===ses.kind && x.roomId===ses.roomId && JSON.stringify(getSessionWeekRange(courseMap.get(x.courseId),x))===JSON.stringify(getSessionWeekRange(courseMap.get(ses.courseId),ses)))) {
      list.push(ses);
    }
    fixedBySharedKey.set(ses.sharedOfferKey, list);
  }

  // Build subject task requests in scope
  const inScopeSubjects = state.subjects.filter((sub) => {
    if (!isSessionInScope(sub)) return false;
    const course = courseMap.get(sub.courseId);
    return Boolean(course && course.semesters[semesterId]?.enabled);
  });

  const buildCandidateRooms = (sub: Subject, course: CourseGroup, kind: SessionKind, checkCapacity = enforceRoomCapacity): Room[] => {
    const semSettings = course.semesters[semesterId];
    const hasParallel = Boolean(semSettings.parallelRoomIds && semSettings.parallelRoomIds.length > 1);
    const parallelColumns = hasParallel ? semSettings.parallelRoomIds! : [];
    let rawRooms: Room[] = [];

    if (kind === 'desdoblado' && sub.desdobladoRoomId) {
      const dRoom = state.rooms.find((r) => r.id === sub.desdobladoRoomId);
      rawRooms = dRoom ? [dRoom] : state.rooms.filter((r) => r.type === 'taller');
    } else if (sub.preferredRoomId) {
      const pRoom = state.rooms.find((r) => r.id === sub.preferredRoomId);
      const others = state.rooms.filter(
        (r) => r.type === sub.requiredRoomType && r.id !== sub.preferredRoomId
      );
      rawRooms = pRoom ? [pRoom, ...others] : others;
    } else if (sub.requiredRoomType !== 'ordinaria') {
      rawRooms = state.rooms.filter((r) => r.type === sub.requiredRoomType);
    } else if (hasParallel) {
      if (sub.preferredParallelRoomId) {
        const pref = state.rooms.find((r) => r.id === sub.preferredParallelRoomId);
        const others = state.rooms.filter(
          (r) => parallelColumns.includes(r.id) && r.id !== sub.preferredParallelRoomId
        );
        rawRooms = pref ? [pref, ...others] : others;
      } else {
        rawRooms = state.rooms.filter((r) => parallelColumns.includes(r.id));
      }
    } else {
      const defRoom = state.rooms.find((r) => r.id === semSettings.defaultRoomId);
      const otherOrdinary = state.rooms.filter(
        (r) => r.type === 'ordinaria' && r.id !== semSettings.defaultRoomId
      );
      rawRooms = defRoom ? [defRoom, ...otherOrdinary] : otherOrdinary;
    }

    let candidateRooms = rawRooms;
    if (checkCapacity) {
      const reqCap = getRequiredCapacity(course, kind, sub);
      if (reqCap > 0) {
        const capValid = rawRooms.filter((r) => r.capacity >= reqCap);
        candidateRooms = capValid;
      }
    }
    return candidateRooms;
  };

  const getMemberPeriodConstraints = (sub: Subject, course: CourseGroup) => {
    const semSettings = course.semesters[semesterId];
    const periodId = primaryPeriodBySubject.get(sub.id);
    const period = periodId
      ? semSettings.weekPeriods?.find((p) => p.id === periodId)
      : undefined;
    const days =
      period && period.days.length > 0
        ? period.days
        : semSettings.days.length > 0
        ? semSettings.days
        : state.config.activeDays;
    const slotIds =
      period && period.slotIds.length > 0
        ? period.slotIds
        : getCourseActiveTimeSlots(state, course, semesterId).map((t) => t.id);
    const range = resolveTeachingRange(course,semesterId,periodId,state.config.semesters[semesterId].weeksLabel);
    const weekRange: [number,number] = range ?? [1,15];
    return { periodId, days: range ? days.filter(d=>state.config.activeDays.includes(d)) : [], slotIds, weekRange };
  };

  // Group subjects by sharedOfferKey so linked classes across degrees/groups are scheduled atomically
  const sharedGroups = new Map<string, Subject[]>();
  const soloSubjects: Subject[] = [];

  for (const sub of inScopeSubjects) {
    if (sub.sharedOfferKey) {
      const list = sharedGroups.get(sub.sharedOfferKey) ?? [];
      list.push(sub);
      sharedGroups.set(sub.sharedOfferKey, list);
    } else {
      soloSubjects.push(sub);
    }
  }

  const assignedSubject=(sub:Subject,kind:SessionKind):Subject=>sub.professorByKind?.[kind]!==undefined?{...sub,professorId:sub.professorByKind[kind]!}:sub;
  const tasks: SessionTask[] = [];
  let totalRequested = 0;

  // Helper to get needed kinds for a subject given fixedSessions
  const getNeededKinds = (sub: Subject): SessionKind[] => {
    const existingLocked = fixedSessions.filter(
      (s) =>
        s.semesterId === semesterId &&
        s.subjectId === sub.id &&
        (!s.periodId || !secondaryPeriodIds.has(s.periodId))
    );
    const neededKinds: SessionKind[] = [];
    if (sub.hasDesdoble) {
      const targetGran = sub.granGrupoSessions ?? 1;
      const targetDesd = sub.desdobladoSessions ?? 2;
      const lockedGran = existingLocked.filter((s) => s.kind === 'gran_grupo').length;
      const lockedDesd = existingLocked.filter((s) => s.kind === 'desdoblado').length;
      for (let i = lockedGran; i < targetGran; i++) neededKinds.push('gran_grupo');
      for (let i = lockedDesd; i < targetDesd; i++) neededKinds.push('desdoblado');
    } else {
      const target = Math.max(1, sub.sessionsPerWeek);
      for (let i = existingLocked.length; i < target; i++) neededKinds.push('normal');
    }
    return neededKinds;
  };

  // 1) Create atomic tasks for sharedOfferKey groups
  for (const [sharedKey, groupSubs] of sharedGroups.entries()) {
    // Prefer a non-Doble-Grado subject as primary anchor when available
    const orderedSubs = [...groupSubs].sort((a, b) => {
      const aDg = a.degreeId === 'deg-doble' ? 1 : 0;
      const bDg = b.degreeId === 'deg-doble' ? 1 : 0;
      return aDg - bDg;
    });

    const primarySub = orderedSubs[0];
    const primaryCourse = courseMap.get(primarySub.courseId)!;
    const neededPerSub = orderedSubs.map((s) => getNeededKinds(s));
    const units: {kind:SessionKind; ordinal:number}[]=[];
    for(const kind of ['normal','gran_grupo','desdoblado'] as const){
      const count=Math.max(...neededPerSub.map(ks=>ks.filter(k=>k===kind).length));
      for(let ordinal=0;ordinal<count;ordinal++)units.push({kind,ordinal});
    }
    const maxUnits=units.length;
    const fixedMirrorList = fixedBySharedKey.get(sharedKey) ?? [];
    const usedMirrorIdx = new Set<number>();

    for (let u = 0; u < maxUnits; u++) {
      const activeMembers: TaskMember[] = [];
      const {kind:chosenKind,ordinal}=units[u];

      orderedSubs.forEach((sub, sIdx) => {
        const kinds = neededPerSub[sIdx];
        if (ordinal >= kinds.filter(k=>k===chosenKind).length) return;
        const crs = courseMap.get(sub.courseId)!;
        const semSettings = crs.semesters[semesterId];
        const hasParallel = Boolean(
          semSettings.parallelRoomIds && semSettings.parallelRoomIds.length > 1
        );
        const pc = getMemberPeriodConstraints(sub, crs);
        activeMembers.push({
          subject: assignedSubject(sub,chosenKind),
          course: crs,
          hasParallel,
          parallelColumns: hasParallel ? semSettings.parallelRoomIds! : [],
          periodId: pc.periodId,
          weekRange: pc.weekRange,
        });
      });

      if (activeMembers.length === 0) continue;
      totalRequested += activeMembers.length;

      const primary = activeMembers[0];
      const primaryPc = getMemberPeriodConstraints(primary.subject, primary.course);

      // Intersect allowed days and slots across members (fallback to primary if empty)
      let allowedDays = [...primaryPc.days];
      let allowedSlotIds = [...primaryPc.slotIds];
      for (let m = 1; m < activeMembers.length; m++) {
        const mPc = getMemberPeriodConstraints(activeMembers[m].subject, activeMembers[m].course);
        const interDays = allowedDays.filter((d) => mPc.days.includes(d));
        allowedDays = interDays;
        const interSlots = allowedSlotIds.filter((sl) => mPc.slotIds.includes(sl));
        allowedSlotIds = interSlots;
      }

      // A continuation in disjoint weeks is not an anchor for a primary period.
      // Do not mirror a fixed gran_grupo as a desdoblado (or vice versa).
      const mirrorIdx = fixedMirrorList.findIndex((m,idx)=>
        !usedMirrorIdx.has(idx) && m.kind===chosenKind && activeMembers.some(mem=>
          weekRangesOverlap(mem.weekRange,getSessionWeekRange(courseMap.get(m.courseId),m))));
      const mirrorSource = mirrorIdx >= 0 ? fixedMirrorList[mirrorIdx] : undefined;
      if (mirrorIdx >= 0) usedMirrorIdx.add(mirrorIdx);

      tasks.push({
        taskId: `shared__${sharedKey}__${chosenKind}__${u}`,
        primary,
        members: activeMembers,
        sharedOfferKey: sharedKey,
        kind: chosenKind,
        unitIndex: u,
        allowedDays,
        allowedSlotIds,
        candidateRooms: buildCandidateRooms(primary.subject, primary.course, chosenKind).filter(room => {
          if (!activeMembers.every(m => buildCandidateRooms(m.subject,m.course,chosenKind).some(r=>r.id===room.id))) return false;
          if (!enforceRoomCapacity) return true;
          for(let w=1;w<=15;w++) {
            const members:PhysicalMember[]=activeMembers.filter(m=>w>=m.weekRange[0]&&w<=m.weekRange[1]);
            if(mirrorSource && room.id===mirrorSource.roomId){
              for(const f of fixedSessions){
                if(f.semesterId!==semesterId || f.sharedOfferKey!==sharedKey || f.kind!==chosenKind || f.roomId!==room.id || f.day!==mirrorSource.day || f.slotId!==mirrorSource.slotId)continue;
                const [a,b]=getSessionWeekRange(courseMap.get(f.courseId),f);
                if(w>=a&&w<=b)members.push({course:courseMap.get(f.courseId),subject:subjectMap.get(f.subjectId)});
              }
            }
            if(resolvePhysicalAttendance(state,semesterId,sharedKey,chosenKind,w,members).count>room.capacity) return false;
          }
          return true;
        }),
        isParallelChoice: activeMembers.every(
          (m) => Boolean(m.subject.isElective || m.subject.isMention)
        ),
        mirrorFixed: mirrorSource
          ? {
              day: mirrorSource.day,
              slotId: mirrorSource.slotId,
              roomId: mirrorSource.roomId,
              professorId: mirrorSource.professorId,
            }
          : undefined,
      });
    }
    void primaryCourse;
  }

  // 2) Create solo tasks for non-shared subjects
  for (const sub of soloSubjects) {
    const course = courseMap.get(sub.courseId)!;
    const semSettings = course.semesters[semesterId];
    const hasParallel = Boolean(semSettings.parallelRoomIds && semSettings.parallelRoomIds.length > 1);
    const parallelColumns = hasParallel ? semSettings.parallelRoomIds! : [];
    const neededKinds = getNeededKinds(sub);
    totalRequested += neededKinds.length;
    const pc = getMemberPeriodConstraints(sub, course);

    neededKinds.forEach((kind, idx) => {
      const member: TaskMember = {
        subject: assignedSubject(sub,kind),
        course,
        hasParallel,
        parallelColumns,
        periodId: pc.periodId,
        weekRange: pc.weekRange,
      };
      tasks.push({
        taskId: `${sub.id}__${kind}__${idx}`,
        primary: member,
        members: [member],
        kind,
        unitIndex: idx,
        allowedDays: pc.days,
        allowedSlotIds: pc.slotIds,
        candidateRooms: buildCandidateRooms(sub, course, kind),
        isParallelChoice: Boolean(sub.isElective || sub.isMention),
      });
    });
  }

  // Static domain audit: no claim about global feasibility is made from nonempty domains.
  const taskDomains: TaskDomainDiagnostic[] = tasks.map(task => {
    const commonRooms = buildCandidateRooms(task.primary.subject,task.primary.course,task.kind,false)
      .filter(room => task.members.every(m => buildCandidateRooms(m.subject,m.course,task.kind,false).some(r => r.id === room.id)));
    let peak = 0;
    let attendanceUnknown=false,attendanceEstimated=false;
    for (let week=1;week<=15;week++) {
      const members:PhysicalMember[]=task.members.filter(m=>week>=m.weekRange[0]&&week<=m.weekRange[1]);
      if(task.mirrorFixed)for(const f of fixedSessions){
        const m=task.mirrorFixed;
        if(f.semesterId!==semesterId||f.sharedOfferKey!==task.sharedOfferKey||f.kind!==task.kind||f.roomId!==m.roomId||f.day!==m.day||f.slotId!==m.slotId)continue;
        const [start,end]=getSessionWeekRange(courseMap.get(f.courseId),f);
        if(week>=start&&week<=end)members.push({course:courseMap.get(f.courseId),subject:subjectMap.get(f.subjectId)});
      }
      const a=resolvePhysicalAttendance(state,semesterId,task.sharedOfferKey,task.kind,week,members);
      attendanceUnknown ||= a.unknown;attendanceEstimated ||= a.estimated;peak=Math.max(peak,a.count);
    }
    let code: TaskDomainDiagnostic['code'] = 'DOMAIN_NONEMPTY';
    if (!task.allowedDays.length || !task.allowedSlotIds.length) code='NO_COMMON_TIME';
    else if (!commonRooms.length) code='NO_COMMON_ROOM';
    else if (!task.candidateRooms.length) code='NO_CAPACITY';
    else if (task.mirrorFixed && (!task.allowedDays.includes(task.mirrorFixed.day) || !task.allowedSlotIds.includes(task.mirrorFixed.slotId) || !task.candidateRooms.some(r=>r.id===task.mirrorFixed!.roomId))) code='FIXED_MIRROR_INCOMPATIBLE';
    return {taskId:task.taskId,kind:task.kind,subjectIds:task.members.map(m=>m.subject.id),requestedBlocks:task.members.length,code,requiredCapacityEstimate:peak,attendanceUnknown,attendanceEstimated,maximumCompatibleCapacity:commonRooms.length?Math.max(...commonRooms.map(r=>r.capacity)):null,compatibleRoomCount:commonRooms.length,compatibleRoomIds:commonRooms.map(r=>r.id).sort(),admissibleRoomCount:task.candidateRooms.length};
  });
  const viableIds = new Set(taskDomains.filter(d=>d.code==='DOMAIN_NONEMPTY').map(d=>d.taskId));

  // =========================================================================
  // OCCUPANCY STRUCTURES (shared-offer aware, period-aware, stacked-elective aware)
  // =========================================================================
  interface OccupantEntry {
    sessionId: string;
    sharedOfferKey?: string;
    weekRange: [number, number];
    subjectId: string;
    isParallelChoice: boolean;
  }

  const roomBusy = new Map<string, OccupantEntry[]>(); // `${day}__${slotId}__${roomId}`
  const profBusy = new Map<string, OccupantEntry[]>(); // `${day}__${slotId}__${profId}`
  const courseColBusy = new Map<string, OccupantEntry[]>(); // `${courseId}__${day}__${slotId}__${colKey}`
  const subjectDays = new Map<string, { day: DayId; kind: SessionKind; roomId: string }[]>();
  const courseDayLoad = new Map<string, number>();
  const courseDaySlotBuilding = new Map<string, string>(); // `${courseId}__${day}__${slotId}` -> building
  const profDaySlotBuilding = new Map<string, string>(); // `${profId}__${day}__${slotId}` -> building
  const profWeeklyHours = new Map<string, number>(); // profId -> peak/active weekly hours (deduplicated)
  const profSharedHourCount = new Map<string, number>(); // `${profId}__${day}__${slotId}__${sharedKey}` -> refcount

  const hasConflictInBucket = (
    bucket: OccupantEntry[] | undefined,
    range: [number, number],
    sharedKey?: string
  ): boolean => {
    if (!bucket || bucket.length === 0) return false;
    for (const entry of bucket) {
      if (sharedKey && entry.sharedOfferKey === sharedKey) continue;
      if (weekRangesOverlap(entry.weekRange, range)) return true;
    }
    return false;
  };

  const hasCourseCellConflict = (
    bucket: OccupantEntry[] | undefined,
    range: [number, number],
    subjectId: string,
    isParallelChoice: boolean
  ): boolean => {
    if (!bucket || bucket.length === 0) return false;
    for (const entry of bucket) {
      if (!weekRangesOverlap(entry.weekRange, range)) continue;
      // Same subject cannot occupy the exact same cell twice
      if (entry.subjectId === subjectId) return true;
      // Only allow stacking when BOTH existing and incoming are parallel choices (elective/mention)
      if (!(isParallelChoice && entry.isParallelChoice)) return true;
    }
    return false;
  };

  const registerOccupancy = (ses: ScheduledSession) => {
    if (ses.semesterId !== semesterId) return;
    const crs = courseMap.get(ses.courseId);
    const sub = subjectMap.get(ses.subjectId);
    const range = getSessionWeekRange(crs, ses);
    const isChoice = Boolean(sub?.isElective || sub?.isMention);
    const entry: OccupantEntry = {
      sessionId: ses.id,
      sharedOfferKey: ses.sharedOfferKey,
      weekRange: range,
      subjectId: ses.subjectId,
      isParallelChoice: isChoice,
    };

    if (ses.roomId) {
      const kRoom = `${ses.day}__${ses.slotId}__${ses.roomId}`;
      const list = roomBusy.get(kRoom) ?? [];
      list.push(entry);
      roomBusy.set(kRoom, list);
    }

    if (ses.professorId) {
      const kProf = `${ses.day}__${ses.slotId}__${ses.professorId}`;
      const list = profBusy.get(kProf) ?? [];
      list.push(entry);
      profBusy.set(kProf, list);

      // Deduplicated weekly hours tracking (ignore secondary period continuation)
      if (!ses.periodId || !secondaryPeriodIds.has(ses.periodId)) {
        const dur = slotDurationMap.get(ses.slotId) ?? 2;
        if (ses.sharedOfferKey) {
          const sk = `${ses.professorId}__${ses.day}__${ses.slotId}__${ses.sharedOfferKey}`;
          const prevCount = profSharedHourCount.get(sk) ?? 0;
          profSharedHourCount.set(sk, prevCount + 1);
          if (prevCount === 0) {
            profWeeklyHours.set(ses.professorId, (profWeeklyHours.get(ses.professorId) ?? 0) + dur);
          }
        } else {
          profWeeklyHours.set(ses.professorId, (profWeeklyHours.get(ses.professorId) ?? 0) + dur);
        }
      }
    }

    const hasPar = Boolean(crs?.semesters[semesterId]?.parallelRoomIds?.length);
    const colKey = hasPar ? ses.parallelRoomId || ses.roomId : 'single';
    const kCol = `${ses.courseId}__${ses.day}__${ses.slotId}__${colKey}`;
    const cList = courseColBusy.get(kCol) ?? [];
    cList.push(entry);
    courseColBusy.set(kCol, cList);

    const sList = subjectDays.get(ses.subjectId) ?? [];
    sList.push({ day: ses.day, kind: ses.kind, roomId: ses.roomId });
    subjectDays.set(ses.subjectId, sList);

    const loadKey = `${ses.courseId}__${ses.day}`;
    courseDayLoad.set(loadKey, (courseDayLoad.get(loadKey) ?? 0) + 1);

    const bld = roomMap.get(ses.roomId)?.building;
    if (bld !== undefined) {
      if (!hasPar) courseDaySlotBuilding.set(`${ses.courseId}__${ses.day}__${ses.slotId}`, bld);
      if (ses.professorId) profDaySlotBuilding.set(`${ses.professorId}__${ses.day}__${ses.slotId}`, bld);
    }
  };

  const unregisterOccupancy = (ses: ScheduledSession) => {
    if (ses.semesterId !== semesterId) return;
    const removeById = (map: Map<string, OccupantEntry[]>, key: string) => {
      const list = map.get(key);
      if (!list) return;
      const idx = list.findIndex((e) => e.sessionId === ses.id);
      if (idx >= 0) list.splice(idx, 1);
      if (list.length === 0) map.delete(key);
    };

    if (ses.roomId) removeById(roomBusy, `${ses.day}__${ses.slotId}__${ses.roomId}`);
    if (ses.professorId) {
      removeById(profBusy, `${ses.day}__${ses.slotId}__${ses.professorId}`);
      if (!ses.periodId || !secondaryPeriodIds.has(ses.periodId)) {
        const dur = slotDurationMap.get(ses.slotId) ?? 2;
        if (ses.sharedOfferKey) {
          const sk = `${ses.professorId}__${ses.day}__${ses.slotId}__${ses.sharedOfferKey}`;
          const prevCount = profSharedHourCount.get(sk) ?? 0;
          if (prevCount <= 1) {
            profSharedHourCount.delete(sk);
            profWeeklyHours.set(
              ses.professorId,
              Math.max(0, (profWeeklyHours.get(ses.professorId) ?? 0) - dur)
            );
          } else {
            profSharedHourCount.set(sk, prevCount - 1);
          }
        } else {
          profWeeklyHours.set(
            ses.professorId,
            Math.max(0, (profWeeklyHours.get(ses.professorId) ?? 0) - dur)
          );
        }
      }
    }

    const crs = courseMap.get(ses.courseId);
    const hasPar = Boolean(crs?.semesters[semesterId]?.parallelRoomIds?.length);
    const colKey = hasPar ? ses.parallelRoomId || ses.roomId : 'single';
    removeById(courseColBusy, `${ses.courseId}__${ses.day}__${ses.slotId}__${colKey}`);

    const list = subjectDays.get(ses.subjectId);
    if (list) {
      const idx = list.findIndex(
        (item) => item.day === ses.day && item.kind === ses.kind && item.roomId === ses.roomId
      );
      if (idx >= 0) list.splice(idx, 1);
    }

    const loadKey = `${ses.courseId}__${ses.day}`;
    courseDayLoad.set(loadKey, Math.max(0, (courseDayLoad.get(loadKey) ?? 1) - 1));

    if (!hasPar) courseDaySlotBuilding.delete(`${ses.courseId}__${ses.day}__${ses.slotId}`);
    if (ses.professorId) profDaySlotBuilding.delete(`${ses.professorId}__${ses.day}__${ses.slotId}`);
  };

  fixedSessions.forEach(registerOccupancy);

  const getCandidatesForTask = (
    task: SessionTask,
    allowRelaxed: boolean
  ): CandidatePlacement[] => {
    const primarySub = task.primary.subject;
    const prof = profMap.get(primarySub.professorId);

    // If mirrored from a fixed shared host session, snap directly to that exact physical slot
    if (task.mirrorFixed) {
      const m = task.mirrorFixed;
      // Verify every member course cell can accept this placement
      let ok = true;
      for (const mem of task.members) {
        const colKey = mem.hasParallel ? m.roomId : 'single';
        if (
          hasCourseCellConflict(
            courseColBusy.get(`${mem.course.id}__${m.day}__${m.slotId}__${colKey}`),
            mem.weekRange,
            mem.subject.id,
            Boolean(mem.subject.isElective || mem.subject.isMention)
          )
        ) {
          ok = false;
          break;
        }
      }
      if (ok && !reservationBlocked(m.day,m.slotId,m.roomId,task.members.map(x=>x.weekRange)) && task.allowedDays.includes(m.day) && task.allowedSlotIds.includes(m.slotId) && task.candidateRooms.some(r=>r.id===m.roomId)) {
        return [
          {
            day: m.day,
            slotId: m.slotId,
            roomId: m.roomId,
            parallelRoomId: task.primary.hasParallel ? m.roomId : undefined,
            score: 1000,
          },
        ];
      }
      return []; // A fixed linked host cannot be silently moved or bypassed.
    }

    const existingForSub = subjectDays.get(primarySub.id) ?? [];
    const semSettings = task.primary.course.semesters[semesterId];
    const candidates: CandidatePlacement[] = [];
    const lockedRoomForSub = existingForSub[0]?.roomId;

    // Professor weekly hour headroom check
    const curProfHours = primarySub.professorId ? profWeeklyHours.get(primarySub.professorId) ?? 0 : 0;

    for (const day of task.allowedDays) {
      const sameDayExisting = existingForSub.filter((e) => e.day === day);
      if (sameDayExisting.length > 0) {
        if (task.kind === 'desdoblado') {
          const hasGranSameDay = sameDayExisting.some((e) => e.kind === 'gran_grupo');
          if (hasGranSameDay && !allowRelaxed) continue;
        } else if (options.avoidSameDayRepeat && !allowRelaxed) {
          continue;
        }
      }

      for (const slotId of task.allowedSlotIds) {
        const slot = slotMetaMap.get(slotId);
        if (!slot) continue;
        const avail = prof?.availability[`${day}__${slot.id}`] ?? 'disponible';
        if (avail === 'no_disponible') continue;

        const dur = slotDurationMap.get(slot.id) ?? 2;
        const wouldOverloadProf =
          Boolean(enforceProfessorMaxHours && prof && prof.maxWeeklyHours > 0) &&
          curProfHours + dur > (prof?.maxWeeklyHours ?? 999);
        if (wouldOverloadProf) {
          // The configured weekly maximum is mandatory in strict and fallback search.
          continue;
        }

        if (
          primarySub.professorId &&
          hasConflictInBucket(
            profBusy.get(`${day}__${slot.id}__${primarySub.professorId}`),
            task.primary.weekRange,
            task.sharedOfferKey
          )
        ) {
          continue;
        }

        const shiftIds = shiftSlotsMap[slot.shift];
        const localShiftIdx = shiftIds.indexOf(slot.id);
        const prevSameShiftSlotId = localShiftIdx > 0 ? shiftIds[localShiftIdx - 1] : undefined;
        const nextSameShiftSlotId =
          localShiftIdx >= 0 && localShiftIdx < shiftIds.length - 1
            ? shiftIds[localShiftIdx + 1]
            : undefined;

        for (const room of task.candidateRooms) {
          if(reservationBlocked(day,slot.id,room.id,task.members.map(x=>x.weekRange)))continue;
          if (
            hasConflictInBucket(
              roomBusy.get(`${day}__${slot.id}__${room.id}`),
              task.primary.weekRange,
              task.sharedOfferKey
            )
          ) {
            continue;
          }

          // Check ALL member courses for cell availability (allowing stacked parallel electives/mentions)
          let memberConflict = false;
          for (const mem of task.members) {
            const colKey = mem.hasParallel ? room.id : 'single';
            if (
              hasCourseCellConflict(
                courseColBusy.get(`${mem.course.id}__${day}__${slot.id}__${colKey}`),
                mem.weekRange,
                mem.subject.id,
                Boolean(mem.subject.isElective || mem.subject.isMention)
              )
            ) {
              memberConflict = true;
              break;
            }
          }
          if (memberConflict) continue;

          let score = 100;

          if (wouldOverloadProf) score -= 80;

          // Strong Room Stability bonus
          if (lockedRoomForSub && room.id === lockedRoomForSub) {
            score += 65*w.room;
          }

          if (options.preferDefaultRoom) {
            if (task.primary.hasParallel) {
              if (room.id === primarySub.preferredParallelRoomId) score += 45*w.room;
            } else if (room.id === primarySub.preferredRoomId) {
              score += 55*w.room;
            } else if (room.id === semSettings.defaultRoomId) {
              score += 50*w.room;
            }
          }

          if (options.respectProfessorPreferences && avail === 'preferente') {
            score += 32*w.teacher;
          }

          if (task.kind === 'desdoblado' && sameDayExisting.some((e) => e.kind === 'desdoblado')) {
            score += 25;
          }

          if (options.avoidSameDayRepeat && sameDayExisting.length > 0 && task.kind !== 'desdoblado') {
            score -= 45*w.spread;
          }

          // Building continuity & student gap avoidance (BOTH morning AND afternoon shifts!)
          if (minimizeBuildingSwitches && !task.primary.hasParallel) {
            const cid = task.primary.course.id;
            const prevBld = prevSameShiftSlotId
              ? courseDaySlotBuilding.get(`${cid}__${day}__${prevSameShiftSlotId}`)
              : undefined;
            const nextBld = nextSameShiftSlotId
              ? courseDaySlotBuilding.get(`${cid}__${day}__${nextSameShiftSlotId}`)
              : undefined;
            if (prevBld && prevBld !== room.building) score -= 35*w.building;
            if (nextBld && nextBld !== room.building) score -= 35*w.building;
            if (prevBld && prevBld === room.building) score += 14*w.building;
            if (nextBld && nextBld === room.building) score += 14*w.building;

            // Penalize creating a middle idle gap in EITHER morning (8-10 + 12-14) OR afternoon (15-17 + 19-21)
            if (shiftIds.length >= 3) {
              const firstId = shiftIds[0];
              const midId = shiftIds[1];
              const lastId = shiftIds[2];
              if (
                localShiftIdx === 0 &&
                !courseDaySlotBuilding.has(`${cid}__${day}__${midId}`) &&
                courseDaySlotBuilding.has(`${cid}__${day}__${lastId}`)
              ) {
                score -= 26*w.gap;
              }
              if (
                localShiftIdx === 2 &&
                !courseDaySlotBuilding.has(`${cid}__${day}__${midId}`) &&
                courseDaySlotBuilding.has(`${cid}__${day}__${firstId}`)
              ) {
                score -= 26*w.gap;
              }
              // Reward filling an existing middle gap!
              if (
                localShiftIdx === 1 &&
                courseDaySlotBuilding.has(`${cid}__${day}__${firstId}`) &&
                courseDaySlotBuilding.has(`${cid}__${day}__${lastId}`)
              ) {
                score += 24*w.gap;
              }
            }
          }

          if (minimizeBuildingSwitches && primarySub.professorId) {
            const pPrev = prevSameShiftSlotId
              ? profDaySlotBuilding.get(`${primarySub.professorId}__${day}__${prevSameShiftSlotId}`)
              : undefined;
            const pNext = nextSameShiftSlotId
              ? profDaySlotBuilding.get(`${primarySub.professorId}__${day}__${nextSameShiftSlotId}`)
              : undefined;
            if (pPrev && pPrev !== room.building) score -= 28*w.building;
            if (pNext && pNext !== room.building) score -= 28*w.building;
          }

          // Penalize professor extreme days (>6h/day or 8-10 + 19-21 span) and split-shift days
          if (primarySub.professorId) {
            let curDayHours = 0;
            let curHasMorning = false;
            let curHasAfternoon = false;
            let curHasFirst = false;
            let curHasLast = false;
            let slotAlreadyCounted = false;

            for (const ts of state.config.timeSlots) {
              const bucket = profBusy.get(`${day}__${ts.id}__${primarySub.professorId}`);
              if (!bucket || bucket.length === 0) continue;
              let overlaps = false;
              let isSameShared = false;
              for (const entry of bucket) {
                if (task.sharedOfferKey && entry.sharedOfferKey === task.sharedOfferKey) {
                  isSameShared = true;
                  continue;
                }
                if (weekRangesOverlap(entry.weekRange, task.primary.weekRange)) {
                  overlaps = true;
                  break;
                }
              }
              if (overlaps || isSameShared) {
                if (ts.id === slot.id) slotAlreadyCounted = true;
                curDayHours += slotDurationMap.get(ts.id) ?? 2;
                if (ts.startHour < 15) curHasMorning = true;
                else curHasAfternoon = true;
                if (ts.id === '8-10' || ts.startHour <= 8) curHasFirst = true;
                if (ts.id === '19-21' || ts.endHour >= 21) curHasLast = true;
              }
            }

            if (!slotAlreadyCounted) {
              const nextDayHours = curDayHours + dur;
              const nextHasMorning = curHasMorning || slot.startHour < 15;
              const nextHasAfternoon = curHasAfternoon || slot.startHour >= 15;
              const nextHasFirst = curHasFirst || slot.id === '8-10' || slot.startHour <= 8;
              const nextHasLast = curHasLast || slot.id === '19-21' || slot.endHour >= 21;

              if (nextDayHours > 6) {
                score -= 260;
              }
              if (nextHasFirst && nextHasLast && !(curHasFirst && curHasLast)) {
                score -= 260;
              }
              if (nextHasMorning && nextHasAfternoon && !(curHasMorning && curHasAfternoon)) {
                score -= 45;
              }
            }
          }

          // Spread sessions across non-adjacent days
          if (options.avoidSameDayRepeat && existingForSub.length > 0 && task.kind !== 'desdoblado') {
            const dayOrder: DayId[] = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'];
            const curIdx = dayOrder.indexOf(day);
            const hasAdjacent = existingForSub.some(
              (e) => Math.abs(dayOrder.indexOf(e.day) - curIdx) === 1
            );
            if (!hasAdjacent) score += 16*w.spread;
          }

          // Daily balance
          const dayLoad = courseDayLoad.get(`${task.primary.course.id}__${day}`) ?? 0;
          score -= dayLoad * 5;

          // Seeded tie-breaker for reproducible multi-start alternatives
          if (seedUsed > 1) {
            score += (rng() - 0.5) * 18;
          }

          candidates.push({
            day,
            slotId: slot.id,
            roomId: room.id,
            parallelRoomId: task.primary.hasParallel ? room.id : undefined,
            score,
          });
        }
      }
    }

    return candidates.sort((a, b) => b.score - a.score);
  };

  // =========================================================================
  // PHASE 1: CONSTRUCTIVE CSP BACKTRACKING WITH DYNAMIC MRV + FORWARD CHECKING
  // =========================================================================
  const sortedTasks = tasks.filter(t=>viableIds.has(t.taskId)).sort((a, b) => {
    const scoreDifficulty = (t: SessionTask) => {
      let d = 0;
      if (t.mirrorFixed) d += 500;
      if (t.members.length > 1) d += 120;
      if (t.primary.subject.requiredRoomType !== 'ordinaria') d += 100;
      if (t.primary.subject.hasDesdoble) d += 60;
      if (t.primary.hasParallel) d += 40;
      const prof = profMap.get(t.primary.subject.professorId);
      const unavailCount = prof
        ? Object.values(prof.availability).filter((v) => v === 'no_disponible').length
        : 0;
      d += unavailCount * 12;
      d -= t.candidateRooms.length * 5;
      return d;
    };
    return scoreDifficulty(b) - scoreDifficulty(a);
  });

  const makeSessionsForTask = (
    task: SessionTask,
    cand: CandidatePlacement,
    suffix: string
  ): ScheduledSession[] =>
    task.members.map((mem, mIdx) => ({
      id: `auto-${mem.subject.id}-${task.kind}-${task.unitIndex}-${seedUsed}-${suffix}-${mIdx}`,
      degreeId: mem.subject.degreeId,
      courseId: mem.course.id,
      semesterId,
      subjectId: mem.subject.id,
      day: cand.day,
      slotId: cand.slotId,
      roomId: cand.roomId,
      professorId: task.mirrorFixed?.professorId ?? mem.subject.professorId ?? task.primary.subject.professorId,
      kind: task.kind,
      parallelRoomId: mem.hasParallel ? cand.roomId : undefined,
      sharedOfferKey: task.sharedOfferKey,
      periodId: mem.periodId,
      locked: false,
    }));

  const placedSessions: ScheduledSession[] = [];
  let bestPlacement: ScheduledSession[] = [];
  let nodesVisited = 0;
  const MAX_NODES = scope === 'faculty' ? 18000 : 12000;
  const MAX_PHASE1_MS = 2200;
  let solvedCompletely = false;
  const totalTaskCount = Math.max(1, sortedTasks.length);

  const solve = (remaining: SessionTask[]): boolean => {
    if (remaining.length === 0) {
      bestPlacement = [...placedSessions];
      solvedCompletely = true;
      return true;
    }

    if (placedSessions.length > bestPlacement.length) {
      bestPlacement = [...placedSessions];
    }

    if (nodesVisited >= MAX_NODES || performance.now() - startTime > MAX_PHASE1_MS) {
      return false;
    }
    nodesVisited++;

    if (nodesVisited % 400 === 0) {
      const pct = Math.min(55, 10 + Math.round((bestPlacement.length / Math.max(1, totalRequested)) * 45));
      emitProgress({
        phase: 'csp',
        percent: pct,
        message: `Fase 1 (CSP + MRV): ${bestPlacement.length}/${totalRequested} bloques colocados...`,
        nodesVisited,
      });
    }

    let bestTaskIdx = 0;
    let bestTaskCandidates: CandidatePlacement[] | null = null;

    for (let i = 0; i < remaining.length; i++) {
      const cands = getCandidatesForTask(remaining[i], false);
      if (cands.length === 0) return false;
      if (bestTaskCandidates === null || cands.length < bestTaskCandidates.length) {
        bestTaskIdx = i;
        bestTaskCandidates = cands;
        if (cands.length === 1) break;
      }
    }

    if (!bestTaskCandidates) return false;

    const chosenTask = remaining[bestTaskIdx];
    const nextRemaining = remaining.filter((_, idx) => idx !== bestTaskIdx);
    const branchLimit = Math.min(bestTaskCandidates.length, 8);

    for (let i = 0; i < branchLimit; i++) {
      const cand = bestTaskCandidates[i];
      const created = makeSessionsForTask(chosenTask, cand, `${i}-${nodesVisited}`);

      for (const s of created) {
        placedSessions.push(s);
        registerOccupancy(s);
      }

      if (solve(nextRemaining)) return true;

      for (let k = created.length - 1; k >= 0; k--) {
        unregisterOccupancy(created[k]);
        placedSessions.pop();
      }
    }

    return false;
  };

  // A full solution is impossible in the current static domain model when a task
  // has no admissible placement. Use bounded constructive repair for the viable
  // subset instead of spending the full search budget proving the same fact.
  if (viableIds.size === tasks.length) solve(sortedTasks);

  let finalNewSessions = [...bestPlacement];
  let repairMoves = 0;
  const coordinatedRepair={transactions:0, branches:0, backtracks:0, committed:0, movedUnits:0, recoveredBlocks:0, skippedEmptyDomains:tasks.length-viableIds.size, budgetExhausted:false};
  const resetRepairOccupancy=(rows:ScheduledSession[])=>{
    roomBusy.clear();profBusy.clear();courseColBusy.clear();subjectDays.clear();courseDayLoad.clear();courseDaySlotBuilding.clear();profDaySlotBuilding.clear();profWeeklyHours.clear();profSharedHourCount.clear();
    fixedSessions.forEach(registerOccupancy);rows.forEach(registerOccupancy);
  };

  if (!solvedCompletely) {
    roomBusy.clear();
    profBusy.clear();
    courseColBusy.clear();
    subjectDays.clear();
    courseDayLoad.clear();
    courseDaySlotBuilding.clear();
    profDaySlotBuilding.clear();
    profWeeklyHours.clear();
    profSharedHourCount.clear();
    fixedSessions.forEach(registerOccupancy);
    finalNewSessions.forEach(registerOccupancy);

    const placedCounts = new Map<string, number>();
    for (const s of [...fixedSessions, ...finalNewSessions]) {
      if (s.semesterId !== semesterId) continue;
      if (s.periodId && secondaryPeriodIds.has(s.periodId)) continue;
      const k = `${s.subjectId}__${s.kind}`;
      placedCounts.set(k, (placedCounts.get(k) ?? 0) + 1);
    }

    const remainingTasks: SessionTask[] = [];
    const seenPerTaskPrimary = new Map<string, number>();
    for (const t of sortedTasks) {
      const k = `${t.primary.subject.id}__${t.kind}`;
      const lockedForSub = fixedSessions.filter(
        (s) =>
          s.semesterId === semesterId &&
          s.subjectId === t.primary.subject.id &&
          s.kind === t.kind &&
          (!s.periodId || !secondaryPeriodIds.has(s.periodId))
      ).length;
      const placedNow = (placedCounts.get(k) ?? 0) - lockedForSub;
      const idxSeen = seenPerTaskPrimary.get(k) ?? 0;
      seenPerTaskPrimary.set(k, idxSeen + 1);
      if (idxSeen >= placedNow) {
        remainingTasks.push(t);
      }
    }

    const stillUnplaced: SessionTask[] = [];
    for (const t of remainingTasks) {
      const cands = getCandidatesForTask(t, true);
      if (cands.length > 0) {
        const created = makeSessionsForTask(t, cands[0], 'rel');
        for (const s of created) {
          finalNewSessions.push(s);
          registerOccupancy(s);
        }
      } else {
        stillUnplaced.push(t);
      }
    }

    // =========================================================================
    // PHASE 1.5: EJECTION CHAIN / KEMPE-STYLE REPAIR FOR ANY UNPLACED TASKS
    // Searches up to three movable atomic units with bounded backtracking.
    // Retains prior findings; rejects new mandatory findings.
    // =========================================================================
    if (stillUnplaced.length > 0) {
      const fixedIdSet = new Set(fixedSessions.map((s) => s.id));

      const findAtomicClusterInNew = (seedSession: ScheduledSession): ScheduledSession[] => {
        if (!seedSession.sharedOfferKey) return [seedSession];
        return finalNewSessions.filter(
          (s) =>
            s.semesterId === semesterId &&
            s.sharedOfferKey === seedSession.sharedOfferKey &&
            s.day === seedSession.day &&
            s.slotId === seedSession.slotId
        );
      };

      const relocationCandidatesForCluster = (
        cluster: ScheduledSession[]
      ): CandidatePlacement[] => {
        const anchor = cluster[0];
        const anchorSub = subjectMap.get(anchor.subjectId);
        const anchorCrs = courseMap.get(anchor.courseId);
        if (!anchorSub || !anchorCrs) return [];

        const pc = getMemberPeriodConstraints(anchorSub, anchorCrs);
        let allowedDays = [...pc.days];
        let allowedSlotIds = [...pc.slotIds];
        for (let m = 1; m < cluster.length; m++) {
          const mSub = subjectMap.get(cluster[m].subjectId);
          const mCrs = courseMap.get(cluster[m].courseId);
          if (!mSub || !mCrs) return [];
          const mPc = getMemberPeriodConstraints(mSub, mCrs);
          const interD = allowedDays.filter((d) => mPc.days.includes(d));
          allowedDays = interD;
          const interS = allowedSlotIds.filter((sl) => mPc.slotIds.includes(sl));
          allowedSlotIds = interS;
        }
        // R29.1: a displaced physical cluster must retain a room admissible for
        // every member and sufficient for their combined attendance in every week.
        if(cluster.some(r=>r.kind!==anchor.kind||r.roomId!==anchor.roomId))return [];
        const candRooms = buildCandidateRooms(anchorSub, anchorCrs, anchor.kind).filter(room => {
          if(!cluster.every(r=>{const sub=subjectMap.get(r.subjectId),course=courseMap.get(r.courseId);return !!sub&&!!course&&buildCandidateRooms(sub,course,r.kind).some(q=>q.id===room.id);}))return false;
          if(!enforceRoomCapacity)return true;
          for(let week=1;week<=15;week++){
            const members:PhysicalMember[]=cluster.filter(r=>{const [a,b]=getSessionWeekRange(courseMap.get(r.courseId),r);return a<=week&&week<=b;}).map(r=>({course:courseMap.get(r.courseId),subject:subjectMap.get(r.subjectId)}));
            if(resolvePhysicalAttendance(state,semesterId,anchor.sharedOfferKey,anchor.kind,week,members).count>room.capacity)return false;
          }
          return true;
        });
        const prof = profMap.get(anchor.professorId);

        const moves: CandidatePlacement[] = [];
        for (const day of allowedDays) {
          for (const slotId of allowedSlotIds) {
            if (prof && prof.availability[`${day}__${slotId}`] === 'no_disponible') continue;
            const range = getSessionWeekRange(anchorCrs, anchor);
            if (
              anchor.professorId &&
              hasConflictInBucket(
                profBusy.get(`${day}__${slotId}__${anchor.professorId}`),
                range,
                anchor.sharedOfferKey
              )
            ) {
              continue;
            }
            for (const room of candRooms) {
              if(day===anchor.day&&slotId===anchor.slotId&&room.id===anchor.roomId)continue;
              if(cluster.some(r=>profMap.get(r.professorId)?.availability[`${day}__${slotId}`]==='no_disponible'||!!r.professorId&&hasConflictInBucket(profBusy.get(`${day}__${slotId}__${r.professorId}`),getSessionWeekRange(courseMap.get(r.courseId),r),r.sharedOfferKey)||hasConflictInBucket(roomBusy.get(`${day}__${slotId}__${room.id}`),getSessionWeekRange(courseMap.get(r.courseId),r),r.sharedOfferKey)))continue;
              if(reservationBlocked(day,slotId,room.id,cluster.map(x=>getSessionWeekRange(courseMap.get(x.courseId),x))))continue;
              if (
                hasConflictInBucket(
                  roomBusy.get(`${day}__${slotId}__${room.id}`),
                  range,
                  anchor.sharedOfferKey
                )
              ) {
                continue;
              }
              let memberBlocked = false;
              for (const memSes of cluster) {
                const mCrs = courseMap.get(memSes.courseId);
                const mSub = subjectMap.get(memSes.subjectId);
                const mHasPar = Boolean(
                  mCrs?.semesters[semesterId]?.parallelRoomIds &&
                    mCrs.semesters[semesterId].parallelRoomIds!.length > 1
                );
                const colKey = mHasPar ? room.id : 'single';
                if (
                  hasCourseCellConflict(
                    courseColBusy.get(`${memSes.courseId}__${day}__${slotId}__${colKey}`),
                    getSessionWeekRange(mCrs, memSes),
                    memSes.subjectId,
                    Boolean(mSub?.isElective || mSub?.isMention)
                  )
                ) {
                  memberBlocked = true;
                  break;
                }
              }
              if (memberBlocked) continue;

              const existingDays = subjectDays.get(anchor.subjectId) ?? [];
              const sameDayDup = existingDays.some((e) => e.day === day);
              let score = 100;
              if (room.id === anchor.roomId) score += 40*w.room;
              if (sameDayDup && anchor.kind !== 'desdoblado') score -= 45*w.spread;
              moves.push({day,slotId,roomId:room.id,score});
            }
          }
        }
        return moves.sort((a,b)=>b.score-a.score).slice(0,24);
      };

      for (const task of stillUnplaced) {
        if(!viableIds.has(task.taskId))continue;
        if (task.mirrorFixed) continue;
        if(coordinatedRepair.transactions>=180||coordinatedRepair.branches>=2400){coordinatedRepair.budgetExhausted=true;continue;}
        const primarySub = task.primary.subject;
        const prof = profMap.get(primarySub.professorId);
        let repaired = false;

        for (const day of task.allowedDays) {
          if (repaired) break;
          for (const slotId of task.allowedSlotIds) {
            if (repaired) break;
            if (prof && prof.availability[`${day}__${slotId}`] === 'no_disponible') continue;

            for (const room of task.candidateRooms) {
              if (repaired) break;
              if(coordinatedRepair.transactions>=180||coordinatedRepair.branches>=2400){coordinatedRepair.budgetExhausted=true;break;}
              if(task.members.some(m=>profMap.get(m.subject.professorId)?.availability[`${day}__${slotId}`]==='no_disponible'))continue;
              if(reservationBlocked(day,slotId,room.id,task.members.map(x=>x.weekRange)))continue;

              // Collect all colliding occupant sessionIds for this (day, slotId, room)
              const blockerIds = new Set<string>();
              const collectBucket = (bucket: OccupantEntry[] | undefined, range: [number, number]) => {
                if (!bucket) return;
                for (const e of bucket) {
                  if (task.sharedOfferKey && e.sharedOfferKey === task.sharedOfferKey) continue;
                  if (weekRangesOverlap(e.weekRange, range)) blockerIds.add(e.sessionId);
                }
              };

              collectBucket(roomBusy.get(`${day}__${slotId}__${room.id}`), task.primary.weekRange);
              if (primarySub.professorId) {
                collectBucket(
                  profBusy.get(`${day}__${slotId}__${primarySub.professorId}`),
                  task.primary.weekRange
                );
              }
              for (const mem of task.members) {
                collectBucket(roomBusy.get(`${day}__${slotId}__${room.id}`),mem.weekRange);
                if(mem.subject.professorId)collectBucket(profBusy.get(`${day}__${slotId}__${mem.subject.professorId}`),mem.weekRange);
                const colKey = mem.hasParallel ? room.id : 'single';
                const cBucket = courseColBusy.get(`${mem.course.id}__${day}__${slotId}__${colKey}`);
                if (!cBucket) continue;
                const isChoice = Boolean(mem.subject.isElective || mem.subject.isMention);
                for (const e of cBucket) {
                  if (!weekRangesOverlap(e.weekRange, mem.weekRange)) continue;
                  if (e.subjectId === mem.subject.id || !(isChoice && e.isParallelChoice)) {
                    blockerIds.add(e.sessionId);
                  }
                }
              }

              if (blockerIds.size === 0 || blockerIds.size > 12) continue;
              // Abort if any blocker is locked/fixed
              let hasFixedBlocker = false;
              for (const bid of blockerIds) {
                if (fixedIdSet.has(bid)) {
                  hasFixedBlocker = true;
                  break;
                }
              }
              if (hasFixedBlocker) continue;

              // Expand blockers to full atomic clusters (sharedOfferKey)
              const clusters: ScheduledSession[][] = [];
              const seenInClusters = new Set<string>();
              let clusterTouchesFixed = false;
              for (const bid of blockerIds) {
                if (seenInClusters.has(bid)) continue;
                const ses = finalNewSessions.find((s) => s.id === bid);
                if (!ses) {
                  clusterTouchesFixed = true;
                  break;
                }
                const cl = findAtomicClusterInNew(ses);
                if (cl.some((s) => fixedIdSet.has(s.id)||s.locked||!!s.sharedOfferKey&&fixedSessions.some(f=>f.sharedOfferKey===s.sharedOfferKey&&f.semesterId===semesterId&&f.day===s.day&&f.slotId===s.slotId))) {
                  clusterTouchesFixed = true;
                  break;
                }
                cl.forEach((s) => seenInClusters.add(s.id));
                clusters.push(cl);
              }
              if (clusterTouchesFixed || clusters.length === 0 || clusters.length > 3) continue;

              // R29.2: bounded joint search, rebuilding occupancy on each branch.
              coordinatedRepair.transactions++;
              const ejectedFlat=clusters.flat(),ejectedIds=new Set(ejectedFlat.map(r=>r.id));
              const retained=finalNewSessions.filter(r=>!ejectedIds.has(r.id));
              const createdTaskSes=makeSessionsForTask(task,{day,slotId,roomId:room.id,parallelRoomId:task.primary.hasParallel?room.id:undefined,score:100},'ej');
              const excluded=new Set(['PERIOD_DOCUMENTED_COUNT','SHARED_ATTENDANCE_STALE','PERIOD_REQUIREMENT_STALE']);
              const keys=(rows:ScheduledSession[])=>{
                const st={...state,sessions:rows};
                return [...validateScheduleIndependently(st,semesterId,{enforceRoomCapacity,enforceProfessorMaxHours,distinguishOccurrences:true}).violations.filter(v=>!excluded.has(v.code)).map(v=>JSON.stringify([v.code,[...v.sessionIds].sort(),v.detail])),...detectConflicts(st,semesterId).filter(c=>c.severity==='error'||(enforceRoomCapacity&&c.type==='room_capacity_exceeded')||(enforceProfessorMaxHours&&c.type==='professor_overload')).map(c=>JSON.stringify(['detector',c.type,[...c.sessionIds].sort(),c.day,c.slotId,c.detail])),...rows.filter(r=>r.semesterId===semesterId&&reservationBlocked(r.day,r.slotId,r.roomId,[getSessionWeekRange(courseMap.get(r.courseId),r)])).map(r=>JSON.stringify(['position',r.id,r.day,r.slotId,r.roomId]))];
              };
              let prior:Set<string>|undefined;
              let transactionBranches=0;
              const search=(remaining:ScheduledSession[][],rows:ScheduledSession[]):ScheduledSession[]|null=>{
                resetRepairOccupancy(rows);
                if(!remaining.length){
                  if(enforceProfessorMaxHours){const touched=new Set([...createdTaskSes,...ejectedFlat].map(r=>r.professorId).filter(Boolean));if([...touched].some(id=>{const p=profMap.get(id);return !!p&&p.maxWeeklyHours>0&&(profWeeklyHours.get(id)??0)>p.maxWeeklyHours;}))return null;}
                  prior??=new Set(keys([...fixedSessions,...finalNewSessions]));
                  return keys([...fixedSessions,...rows]).some(k=>!prior!.has(k))?null:rows;
                }
                const first=remaining.map(cl=>({cl,moves:relocationCandidatesForCluster(cl)})).sort((a,b)=>a.moves.length-b.moves.length)[0];
                for(const move of first.moves){
                  if(transactionBranches>=120||coordinatedRepair.branches>=2400){coordinatedRepair.budgetExhausted=true;break;}
                  coordinatedRepair.branches++;transactionBranches++;
                  const moved=first.cl.map(r=>({...r,day:move.day,slotId:move.slotId,roomId:move.roomId,parallelRoomId:r.parallelRoomId?move.roomId:undefined}));
                  const outcome=search(remaining.filter(cl=>cl!==first.cl),[...rows,...moved]);
                  if(outcome)return outcome;
                  coordinatedRepair.backtracks++;
                }
                return null;
              };
              const result=search(clusters,[...retained,...createdTaskSes]);
              if(result){finalNewSessions=result;repairMoves++;repaired=true;coordinatedRepair.committed++;coordinatedRepair.movedUnits+=clusters.length;coordinatedRepair.recoveredBlocks+=createdTaskSes.length;}
              resetRepairOccupancy(finalNewSessions);

            }
          }
        }
      }
    }
  }

  void totalTaskCount;

  // =========================================================================
  // PHASE 2: FAST SCOPED CB-CTT LOCAL SEARCH OPTIMIZER (Move + 2-Swap)
  // Evaluates ONLY affected courses/profs/subjects (O(1) per neighbor) and
  // actively repairs same_subject_same_day duplicates + gaps + building switches.
  // =========================================================================
  let allSessions = [...fixedSessions, ...finalNewSessions];
  let localSearchImprovements = 0;

  if (optimizeLocalSearch && finalNewSessions.length > 1) {
    emitProgress({
      phase: 'local_search',
      percent: 62,
      message: 'Fase 2: optimizando huecos, repeticiones diarias y edificios...',
      nodesVisited,
      improvements: 0,
    });

    const unlockedIds = new Set(finalNewSessions.map((s) => s.id));
    const phase2Start = performance.now();
    const MAX_PHASE2_MS = scope === 'faculty' ? 1800 : 1200;

    // Group unlocked sessions into atomic movable units (single session or linked sharedOfferKey cluster)
    const buildMovableUnits = (sessionsList: ScheduledSession[]): number[][] => {
      const visited = new Set<number>();
      const units: number[][] = [];
      for (let i = 0; i < sessionsList.length; i++) {
        if (visited.has(i)) continue;
        const s = sessionsList[i];
        if (!unlockedIds.has(s.id)) continue;

        if (s.sharedOfferKey) {
          const cluster: number[] = [];
          let hasLockedPartner = false;
          for (let j = 0; j < sessionsList.length; j++) {
            const o = sessionsList[j];
            if (
              o.semesterId === semesterId &&
              o.sharedOfferKey === s.sharedOfferKey &&
              o.day === s.day &&
              o.slotId === s.slotId
            ) {
              if (!unlockedIds.has(o.id)) {
                hasLockedPartner = true;
                break;
              }
              cluster.push(j);
            }
          }
          cluster.forEach((idx) => visited.add(idx));
          if (!hasLockedPartner && cluster.length > 0) {
            units.push(cluster);
          }
        } else {
          visited.add(i);
          units.push([i]);
        }
      }
      return units;
    };

    // Fast O(1) scoped penalty evaluator for a small subset of affected courses/professors/subjects
    const evalScopedObjective = (
      sessionsList: ScheduledSession[],
      targetCourseIds: Set<string>,
      targetProfIds: Set<string>,
      targetSubjectIds: Set<string>
    ): number => {
      let penalty = 0;

      // 1) Student morning/afternoon gaps + building switches + daily balance for target courses
      for (const cid of targetCourseIds) {
        const crs = courseMap.get(cid);
        const semCfg = crs?.semesters[semesterId];
        if (!crs || !semCfg?.enabled) continue;
        const hasPar = Boolean(semCfg.parallelRoomIds && semCfg.parallelRoomIds.length > 1);
        if (hasPar) continue;

        const crsSes = sessionsList.filter(
          (s) =>
            s.semesterId === semesterId &&
            s.courseId === cid &&
            (!s.periodId || !secondaryPeriodIds.has(s.periodId))
        );

        const byDay = new Map<DayId, ScheduledSession[]>();
        for (const s of crsSes) {
          const arr = byDay.get(s.day) ?? [];
          arr.push(s);
          byDay.set(s.day, arr);
        }

        for (const daySes of byDay.values()) {
          if (daySes.length >= 3) penalty += 1;

          for (const shift of ['manana', 'tarde'] as const) {
            const shiftIds = shiftSlotsMap[shift];
            if (shiftIds.length < 2) continue;
            const shiftSes = daySes
              .map((s) => ({ ses: s, idx: shiftIds.indexOf(s.slotId) }))
              .filter((x) => x.idx >= 0)
              .sort((a, b) => a.idx - b.idx);
            if (shiftSes.length < 2) continue;

            // Unique occupied shift indices for gap count
            const uniqueIdx = Array.from(new Set(shiftSes.map((x) => x.idx))).sort((a, b) => a - b);
            for (let k = 1; k < uniqueIdx.length; k++) {
              const gap = uniqueIdx[k] - uniqueIdx[k - 1] - 1;
              if (gap > 0) penalty += gap * 18*w.gap*(options.priorityProfile!==undefined&&!minimizeBuildingSwitches?0:1);
            }

            if (minimizeBuildingSwitches) {
              for (let k = 1; k < shiftSes.length; k++) {
                if (shiftSes[k].idx - shiftSes[k - 1].idx === 1) {
                  const b1 = roomMap.get(shiftSes[k - 1].ses.roomId)?.building;
                  const b2 = roomMap.get(shiftSes[k].ses.roomId)?.building;
                  if (b1 && b2 && b1 !== b2) penalty += 16*w.building;
                }
              }
            }
          }
        }
      }

      // 2) Professor building switches + preferred slots for target professors
      for (const pid of targetProfIds) {
        if (!pid) continue;
        const prof = profMap.get(pid);
        if (!prof) continue;
        const seenShared = new Set<string>();
        const pSes: ScheduledSession[] = [];
        for (const s of sessionsList) {
          if (s.semesterId !== semesterId || s.professorId !== pid) continue;
          if (s.periodId && secondaryPeriodIds.has(s.periodId)) continue;
          if (s.sharedOfferKey) {
            const sk = `${s.day}__${s.slotId}__${s.sharedOfferKey}`;
            if (seenShared.has(sk)) continue;
            seenShared.add(sk);
          }
          pSes.push(s);
          if (options.respectProfessorPreferences && prof.availability[`${s.day}__${s.slotId}`] === 'preferente') {
            penalty -= 6*w.teacher;
          }
        }

        if (pSes.length > 1) {
          const byDay = new Map<DayId, ScheduledSession[]>();
          for (const s of pSes) {
            const arr = byDay.get(s.day) ?? [];
            arr.push(s);
            byDay.set(s.day, arr);
          }
          for (const daySes of byDay.values()) {
            const seenDaySlots = new Set<string>();
            let dayHours = 0;
            let hasMorning = false;
            let hasAfternoon = false;
            let hasFirst = false;
            let hasLast = false;

            for (const s of daySes) {
              if (seenDaySlots.has(s.slotId)) continue;
              seenDaySlots.add(s.slotId);
              const ts = slotMetaMap.get(s.slotId);
              dayHours += slotDurationMap.get(s.slotId) ?? 2;
              if (ts) {
                if (ts.startHour < 15) hasMorning = true;
                else hasAfternoon = true;
                if (ts.id === '8-10' || ts.startHour <= 8) hasFirst = true;
                if (ts.id === '19-21' || ts.endHour >= 21) hasLast = true;
              }
            }

            if (dayHours > 6) {
              penalty += 260 + (dayHours - 6) * 40;
            }
            if (hasFirst && hasLast) {
              penalty += 260;
            }
            if (hasMorning && hasAfternoon) {
              penalty += 45;
            }

            if (minimizeBuildingSwitches) {
              for (const shift of ['manana', 'tarde'] as const) {
                const shiftIds = shiftSlotsMap[shift];
                const shiftSes = daySes
                  .map((s) => ({ ses: s, idx: shiftIds.indexOf(s.slotId) }))
                  .filter((x) => x.idx >= 0)
                  .sort((a, b) => a.idx - b.idx);
                for (let k = 1; k < shiftSes.length; k++) {
                  if (shiftSes[k].idx - shiftSes[k - 1].idx === 1) {
                    const b1 = roomMap.get(shiftSes[k - 1].ses.roomId)?.building;
                    const b2 = roomMap.get(shiftSes[k].ses.roomId)?.building;
                    if (b1 && b2 && b1 !== b2) penalty += 14*w.building;
                  }
                }
              }
            }
          }
        }
      }

      // 3) Same-subject same-day penalty (+36) & room instability (+22) for target subjects
      for (const subId of targetSubjectIds) {
        const sub = subjectMap.get(subId);
        if (!sub) continue;
        const sList = sessionsList.filter(
          (s) =>
            s.semesterId === semesterId &&
            s.subjectId === subId &&
            (!s.periodId || !secondaryPeriodIds.has(s.periodId))
        );
        if (options.avoidSameDayRepeat) {
          const byDayPeriod = new Map<string, ScheduledSession[]>();
          for (const s of sList) {
            const k = `${s.day}__${s.periodId ?? 'default'}`;
            const arr = byDayPeriod.get(k) ?? [];
            arr.push(s);
            byDayPeriod.set(k, arr);
          }
          for (const group of byDayPeriod.values()) {
            if (group.length > 1) {
              const allDesd = group.every((g) => g.kind === 'desdoblado');
              if (!allDesd) {
                penalty += (group.length - 1) * 36*w.spread;
              }
            }
          }
        }

        if(options.priorityProfile!==undefined&&options.preferDefaultRoom)for(const ses of sList){const cfg=courseMap.get(ses.courseId)?.semesters[semesterId];const preferred=ses.parallelRoomId?sub.preferredParallelRoomId:(ses.kind==='desdoblado'?sub.desdobladoRoomId:sub.preferredRoomId)||cfg?.defaultRoomId;if(preferred&&ses.roomId!==preferred)penalty+=10*w.room;}
        const regularRooms = new Set(
          sList.filter((s) => s.kind !== 'desdoblado').map((s) => s.roomId)
        );
        if (regularRooms.size > 1 && !sub.desdobladoRoomId) {
          penalty += (regularRooms.size - 1) * 22*w.room;
        }
      }

      return penalty;
    };

    const countSameDayDuplicates = (
      sessionsList: ScheduledSession[],
      subjectId: string,
      periodId?: string
    ): number => {
      const byDay = new Map<DayId, ScheduledSession[]>();
      for (const s of sessionsList) {
        if (
          s.semesterId === semesterId &&
          s.subjectId === subjectId &&
          (s.periodId ?? 'default') === (periodId ?? 'default')
        ) {
          const arr = byDay.get(s.day) ?? [];
          arr.push(s);
          byDay.set(s.day, arr);
        }
      }
      let dups = 0;
      for (const arr of byDay.values()) {
        if (arr.length > 1 && !arr.every((x) => x.kind === 'desdoblado')) {
          dups += arr.length - 1;
        }
      }
      return dups;
    };

    // Fast indexed feasibility check for a small set of moved session indices
    const isFeasiblePlacement = (
      prevList: ScheduledSession[],
      candidateList: ScheduledSession[],
      changedIndices: number[]
    ): boolean => {
      for (const idx of changedIndices) {
        const ses = candidateList[idx];
        const prof = profMap.get(ses.professorId);
        if (prof && prof.availability[`${ses.day}__${ses.slotId}`] === 'no_disponible') {
          return false;
        }
        const crs = courseMap.get(ses.courseId);
        const semCfg = crs?.semesters[semesterId];
        if (!semCfg) return false;
        const period = ses.periodId
          ? semCfg.weekPeriods?.find((p) => p.id === ses.periodId)
          : undefined;
        const validDays = period && period.days.length > 0 ? period.days : semCfg.days;
        const validSlots =
          period && period.slotIds.length > 0
            ? period.slotIds
            : getCourseActiveTimeSlots(state, crs, semesterId).map((t) => t.id);
        if (!validDays.includes(ses.day) || !validSlots.includes(ses.slotId)) return false;

        const hasPar = Boolean(semCfg.parallelRoomIds && semCfg.parallelRoomIds.length > 1);
        const colKey = hasPar ? ses.parallelRoomId || ses.roomId : 'single';
        const sesRange = getSessionWeekRange(crs, ses);
        if(reservationBlocked(ses.day,ses.slotId,ses.roomId,[sesRange]))return false;
        const sesSub = subjectMap.get(ses.subjectId);
        const sesIsChoice = Boolean(sesSub?.isElective || sesSub?.isMention);

        for (let j = 0; j < candidateList.length; j++) {
          if (j === idx) continue;
          const other = candidateList[j];
          if (other.semesterId !== semesterId) continue;

          if (other.day === ses.day && other.slotId === ses.slotId) {
            const otherRange = getSessionWeekRange(courseMap.get(other.courseId), other);
            if (!weekRangesOverlap(sesRange, otherRange)) continue;
            const sameShared = Boolean(
              ses.sharedOfferKey && other.sharedOfferKey === ses.sharedOfferKey
            );

            if (!sameShared && other.roomId === ses.roomId) return false;
            if (!sameShared && ses.professorId && other.professorId === ses.professorId) {
              return false;
            }
            if (other.courseId === ses.courseId) {
              const otherCol = hasPar ? other.parallelRoomId || other.roomId : 'single';
              if (otherCol === colKey) {
                const otherSub = subjectMap.get(other.subjectId);
                const otherIsChoice = Boolean(otherSub?.isElective || otherSub?.isMention);
                if (other.subjectId === ses.subjectId || !(sesIsChoice && otherIsChoice)) {
                  return false;
                }
              }
            }
          }
        }

        if (options.avoidSameDayRepeat) {
          const prevDups = countSameDayDuplicates(prevList, ses.subjectId, ses.periodId);
          const nextDups = countSameDayDuplicates(candidateList, ses.subjectId, ses.periodId);
          if (nextDups > prevDups) return false;
        }
      }
      return true;
    };

    const MAX_PASSES = 4;

    for (let pass = 0; pass < MAX_PASSES; pass++) {
      if (performance.now() - phase2Start > MAX_PHASE2_MS) break;
      let improvedInPass = false;
      const units = buildMovableUnits(allSessions);

      // Neighborhood 1: Atomic relocate of a unit (solo or shared cluster) to a better (day, slot)
      for (const unit of units) {
        if (performance.now() - phase2Start > MAX_PHASE2_MS) break;
        const anchor = allSessions[unit[0]];
        const crs = courseMap.get(anchor.courseId);
        const semCfg = crs?.semesters[semesterId];
        if (!crs || !semCfg) continue;
        const hasPar = Boolean(semCfg.parallelRoomIds && semCfg.parallelRoomIds.length > 1);
        if (hasPar) continue;

        const period = anchor.periodId
          ? semCfg.weekPeriods?.find((p) => p.id === anchor.periodId)
          : undefined;
        const allowedDays = period && period.days.length > 0 ? period.days : semCfg.days;
        const allowedSlots =
          period && period.slotIds.length > 0
            ? period.slotIds
            : getCourseActiveTimeSlots(state, crs, semesterId).map((t) => t.id);

        const cIds = new Set(unit.map((idx) => allSessions[idx].courseId));
        const pIds = new Set(unit.map((idx) => allSessions[idx].professorId).filter(Boolean));
        const sIds = new Set(unit.map((idx) => allSessions[idx].subjectId));
        const baseScoped = evalScopedObjective(allSessions, cIds, pIds, sIds);

        let moved = false;
        for (const day of allowedDays) {
          for (const slotId of allowedSlots) {
            if (day === anchor.day && slotId === anchor.slotId) continue;
            const trial = [...allSessions];
            for (const uIdx of unit) {
              trial[uIdx] = { ...trial[uIdx], day, slotId };
            }
            if (!isFeasiblePlacement(allSessions, trial, unit)) continue;

            const trialScoped = evalScopedObjective(trial, cIds, pIds, sIds);
            if (trialScoped < baseScoped) {
              allSessions = trial;
              localSearchImprovements++;
              improvedInPass = true;
              moved = true;
              break;
            }
          }
          if (moved) break;
        }
      }

      // Neighborhood 2: Intra-course 2-unit swap (supports both solo units and shared clusters via their anchor)
      for (let a = 0; a < units.length; a++) {
        if (performance.now() - phase2Start > MAX_PHASE2_MS) break;
        const unitA = units[a];
        const sA = allSessions[unitA[0]];
        for (let b = a + 1; b < units.length; b++) {
          const unitB = units[b];
          const sB = allSessions[unitB[0]];
          if (sA.courseId !== sB.courseId || sA.subjectId === sB.subjectId) continue;
          if ((sA.periodId ?? 'default') !== (sB.periodId ?? 'default')) continue;
          if (sA.day === sB.day && sA.slotId === sB.slotId) continue;
          const crs = courseMap.get(sA.courseId);
          const hasPar = Boolean(
            crs?.semesters[semesterId]?.parallelRoomIds &&
              crs.semesters[semesterId].parallelRoomIds!.length > 1
          );
          if (hasPar && sA.parallelRoomId !== sB.parallelRoomId) continue;

          const changed = [...unitA, ...unitB];
          const cIds = new Set(changed.map((idx) => allSessions[idx].courseId));
          const pIds = new Set(changed.map((idx) => allSessions[idx].professorId).filter(Boolean));
          const sIds = new Set(changed.map((idx) => allSessions[idx].subjectId));
          const baseScoped = evalScopedObjective(allSessions, cIds, pIds, sIds);

          const trial = [...allSessions];
          for (const idxA of unitA) {
            trial[idxA] = { ...trial[idxA], day: sB.day, slotId: sB.slotId };
          }
          for (const idxB of unitB) {
            trial[idxB] = { ...trial[idxB], day: sA.day, slotId: sA.slotId };
          }
          if (!isFeasiblePlacement(allSessions, trial, changed)) continue;

          const trialScoped = evalScopedObjective(trial, cIds, pIds, sIds);
          if (trialScoped < baseScoped) {
            allSessions = trial;
            localSearchImprovements++;
            improvedInPass = true;
            break;
          }
        }
      }

      emitProgress({
        phase: 'local_search',
        percent: Math.min(92, 66 + (pass + 1) * 6),
        message: `Fase 2 (pasada ${pass + 1}/${MAX_PASSES}): ${localSearchImprovements} mejora(s) aplicadas`,
        nodesVisited,
        improvements: localSearchImprovements,
      });

      if (!improvedInPass) break;
    }
  }

  emitProgress({
    phase: 'evaluating',
    percent: 95,
    message: 'Verificando conflictos y calculando métricas de calidad...',
    nodesVisited,
    improvements: localSearchImprovements,
  });

  // Local search and repair paths are not trusted as final validators.
  const mandatory = (sessions: ScheduledSession[]) => {
    const candidate={...state,sessions};
    const keys=detectConflicts(candidate,semesterId).filter(c=>c.severity==='error'||(enforceRoomCapacity&&c.type==='room_capacity_exceeded')||(enforceProfessorMaxHours&&c.type==='professor_overload')).map(c=>JSON.stringify(['detector',c.type,[...c.sessionIds].sort(),c.day,c.slotId,c.detail]));
    for(const v of validateScheduleIndependently(candidate,semesterId,{enforceRoomCapacity,enforceProfessorMaxHours,distinguishOccurrences:true}).violations)keys.push(JSON.stringify(['independent',v.code,[...v.sessionIds].sort(),v.detail]));
    for(const s of sessions.filter(s=>s.semesterId===semesterId))if(reservationBlocked(s.day,s.slotId,s.roomId,[getSessionWeekRange(courseMap.get(s.courseId),s)]))keys.push(JSON.stringify(['position',s.id,s.day,s.slotId,s.roomId]));
    return keys;
  };
  const beforeLocal=[...fixedSessions,...finalNewSessions];
  if(optimizeLocalSearch&&localSearchImprovements>0){
    const prior=new Set(mandatory(beforeLocal));
    if(mandatory(allSessions).some(k=>!prior.has(k)) || (options.priorityProfile!==undefined&&priorityQuality({...state,sessions:allSessions},options).score>priorityQuality({...state,sessions:beforeLocal},options).score)){allSessions=beforeLocal;localSearchImprovements=0;}
  }

  // Build diagnostic issues for any subject still short of sessions
  const issues: GenerationIssue[] = [];
  for (const sub of inScopeSubjects) {
    const course = courseMap.get(sub.courseId)!;
    const expected = sub.hasDesdoble
      ? (sub.granGrupoSessions ?? 1) + (sub.desdobladoSessions ?? 2)
      : Math.max(1, sub.sessionsPerWeek);
    const actual = allSessions.filter(
      (s) =>
        s.semesterId === semesterId &&
        s.subjectId === sub.id &&
        (!s.periodId || !secondaryPeriodIds.has(s.periodId))
    ).length;

    if (actual < expected) {
      const prof = profMap.get(sub.professorId);
      const compatRooms =
        sub.requiredRoomType === 'ordinaria'
          ? state.rooms.filter((r) => r.type === 'ordinaria')
          : state.rooms.filter((r) => r.type === sub.requiredRoomType);
      let reason = 'No quedan franjas libres compatibles sin solapamiento de aula, curso o docente.';
      if (compatRooms.length === 0) {
        reason = `No existe ningún aula del tipo requerido (${sub.requiredRoomType}) en el catálogo.`;
      } else if (prof) {
        const unavail = Object.values(prof.availability).filter((v) => v === 'no_disponible').length;
        if (unavail >= 6) {
          reason = `Disponibilidad muy restringida de ${prof.name} o coincidencia con otros grupos.`;
        }
      }
      const blocked = taskDomains.filter(d=>d.subjectIds.includes(sub.id)&&d.code!=='DOMAIN_NONEMPTY');
      if(blocked.length) {
        const reasons = blocked.map(d=> d.code==='NO_CAPACITY' ? `Aforo estimado ${d.requiredCapacityEstimate}; máximo compatible ${d.maximumCompatibleCapacity} plazas` : d.code==='NO_COMMON_TIME' ? 'Sin día/franja común autorizada' : d.code==='NO_COMMON_ROOM' ? 'Sin aula común compatible con los grupos vinculados' : 'Sesión anfitriona fija incompatible');
        reason = Array.from(new Set(reasons)).join('; ') + '. Diagnóstico de dominio, no prueba de inviabilidad global.';
      } else {
        reason += ' La búsqueda acotada no demuestra inviabilidad global.';
      }
      issues.push({
        subjectId: sub.id,
        subjectName: sub.name,
        courseTitle: course.fullTitle,
        missingSessions: expected - actual,
        reason,
      });
    }
  }

  // Final-state diagnostic only: never changes search, placements, or preferences.
  // Match generated member identity (unit index and member ordinal), not subject totals.
  const generated = allSessions.filter(r=>!fixedSessions.some(f=>f.id===r.id));
  const domainByTask=new Map(taskDomains.map(d=>[d.taskId,d]));
  const pendingTasks: PendingTaskDiagnostic[]=[];
  roomBusy.clear();profBusy.clear();courseColBusy.clear();subjectDays.clear();courseDayLoad.clear();
  courseDaySlotBuilding.clear();profDaySlotBuilding.clear();profWeeklyHours.clear();profSharedHourCount.clear();
  allSessions.forEach(registerOccupancy);
  for(const task of tasks){
    const missingSubjectIds=task.members.filter((m,i)=>!generated.some(r=>r.subjectId===m.subject.id&&r.kind===task.kind&&r.id.startsWith(`auto-${m.subject.id}-${task.kind}-${task.unitIndex}-${seedUsed}-`)&&r.id.endsWith(`-${i}`))).map(m=>m.subject.id);
    if(!missingSubjectIds.length)continue;
    const domain=domainByTask.get(task.taskId)!;
    const blockedBy:Record<string,number>={};
    let nominalPositions=0,policyPositions=0,directPositions=0;
    const bump=(key:string)=>{blockedBy[key]=(blockedBy[key]??0)+1;};
    // Candidate domain is exactly the solver's domain, including fixed mirror anchors.
    if(domain.code==='DOMAIN_NONEMPTY')for(const day of task.allowedDays)for(const slot of task.allowedSlotIds)for(const room of task.candidateRooms){
      const mirror=task.mirrorFixed;
      if(mirror&&(day!==mirror.day||slot!==mirror.slotId||room.id!==mirror.roomId))continue;
      if(!slotMetaMap.has(slot))continue;
      nominalPositions++;
      const ranges=task.members.map(m=>m.weekRange);
      let excluded=false;
      if(positionAllowed&&!positionAllowed(day,slot,room.id,ranges)){bump('CATALOG_POSITION');excluded=true;}
      if((blockedRanges.get(`${day}__${slot}__${room.id}`)??[]).some(a=>ranges.some(b=>weekRangesOverlap(a,b)))){bump('RESERVATION');excluded=true;}
      if(excluded)continue;
      policyPositions++;
      const reasons=new Set<string>();
      for(const m of task.members){
        const pid=mirror?.professorId??m.subject.professorId,prof=profMap.get(pid);
        if(prof?.availability[`${day}__${slot}`]==='no_disponible')reasons.add('TEACHER_UNAVAILABLE');
        // The mirror already has a physical host; do not charge its nominal load again.
        if(!mirror&&enforceProfessorMaxHours&&prof&&prof.maxWeeklyHours>0&&(profWeeklyHours.get(pid)??0)+(slotDurationMap.get(slot)??2)>prof.maxWeeklyHours)reasons.add('TEACHER_LOAD');
        if(pid&&hasConflictInBucket(profBusy.get(`${day}__${slot}__${pid}`),m.weekRange,task.sharedOfferKey))reasons.add('TEACHER_OCCUPIED');
        if(hasConflictInBucket(roomBusy.get(`${day}__${slot}__${room.id}`),m.weekRange,task.sharedOfferKey))reasons.add('ROOM_OCCUPIED');
        if(hasCourseCellConflict(courseColBusy.get(`${m.course.id}__${day}__${slot}__${m.hasParallel?room.id:'single'}`),m.weekRange,m.subject.id,Boolean(m.subject.isElective||m.subject.isMention)))reasons.add('GROUP_OCCUPIED');
      }
      if(!reasons.size)directPositions++;else reasons.forEach(bump);
    }
    const reason:PendingTaskDiagnostic['reason']=missingSubjectIds.length!==task.members.length?'PARTIAL_ATOMIC_TASK':domain.code!=='DOMAIN_NONEMPTY'?domain.code:!policyPositions?'NO_POLICY_POSITION':directPositions?'DIRECT_SCREEN_POSITION':'NO_DIRECT_POSITION';
    pendingTasks.push({taskId:task.taskId,subjectIds:domain.subjectIds,kind:task.kind,missingSubjectIds,reason,estimatedAttendance:domain.requiredCapacityEstimate,attendanceUnknown:!!domain.attendanceUnknown,maxCompatibleCapacity:domain.maximumCompatibleCapacity,compatibleRoomIds:domain.compatibleRoomIds??[],admissibleRoomCount:domain.admissibleRoomCount,nominalPositions,policyPositions,directPositions,blockedBy});
  }
  const observedMissing=issues.reduce((n,i)=>n+i.missingSessions,0);
  const pendingTaskReconciled=pendingTasks.reduce((n,t)=>n+t.missingSubjectIds.length,0)===observedMissing&&observedMissing===totalRequested-finalNewSessions.length&&issues.every(i=>pendingTasks.reduce((n,t)=>n+t.missingSubjectIds.filter(s=>s===i.subjectId).length,0)===i.missingSessions);

  const nextState: AppState = { ...state, sessions: allSessions };
  const remainingErrors = detectConflicts(nextState, semesterId).filter(
    (c) => c.severity === 'error' || (enforceRoomCapacity && c.type === 'room_capacity_exceeded') || (enforceProfessorMaxHours && c.type === 'professor_overload')
  ).length;
  const metricsAfter = computeScheduleMetrics(
    nextState,
    semesterId,
    scope === 'course' ? courseId : undefined
  );

  const degree = state.degrees.find((d) => d.id === degreeId);
  const course = courseMap.get(courseId);
  const scopeLabel =
    scope === 'faculty'
      ? `Toda la facultad (${state.config.semesters[semesterId].name})`
      : scope === 'degree'
      ? `${degree?.shortName ?? 'Titulación'} (${state.config.semesters[semesterId].name})`
      : `${course?.fullTitle ?? 'Curso'} (${state.config.semesters[semesterId].name})`;

  emitProgress({
    phase: 'done',
    percent: 100,
    message: 'Optimización completada',
    nodesVisited,
    improvements: localSearchImprovements,
    bestPenalty: metricsAfter.objectivePenalty,
  });

  void slotIdxMap;

  return {
    sessions: allSessions,
    report: {
      timestamp: new Date().toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit' }),
      scopeLabel,
      totalRequested,
      totalPlaced: finalNewSessions.length,
      keptLocked,
      durationMs: Math.max(1, Math.round(performance.now() - startTime)),
      issues,
      remainingErrors,
      seedUsed,
      localSearchImprovements,
      repairMoves,
      coordinatedRepair,
      metricsAfter,
      taskDomains,
      pendingTasks,
      pendingTaskReconciled,
      independentValidation: validateScheduleIndependently(nextState, semesterId, {enforceRoomCapacity,enforceProfessorMaxHours}),
      transitionValidation: validateGenerationTransition(state,allSessions,options,{primaryPeriods:primaryPeriodBySubject,preservedIds:new Set(fixedSessions.map(s=>s.id))}),
    },
  };
}
