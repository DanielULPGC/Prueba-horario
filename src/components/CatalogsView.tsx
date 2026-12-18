import { chainReplacement, kindsOf, KIND_LABEL, replaceInSubject, subjectsOfProfessor, teamOf } from '../engine/teachingTeam';
import React, { useEffect, useMemo, useState } from 'react';
import {
  Edit2,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import {
  AppState,
  AvailabilityStatus,
  CourseGroup,
  DAY_LABELS,
  DayId,
  Degree,
  FacultyConfig,
  NonTeachingPeriod,
  Professor,
  ROOM_TYPE_LABELS,
  Room,
  RoomType,
  SemesterId,
  SUBJECT_COLORS,
  Subject,
  SubjectColorKey,
  WeekPeriod,
} from '../types/schedule';
import {
  getProfessorSemesterHoursMap,
  getRoomSemesterHoursMap,
} from '../engine/conflictDetector';
import { Dialog } from './Dialog';

export type CatalogSection = 'degrees' | 'subjects' | 'rooms' | 'professors';

interface CatalogsViewProps {
  section: CatalogSection;
  state: AppState;
  semesterId: SemesterId;
  onUpdateConfig: (patch: Partial<FacultyConfig>) => void;
  onUpsertDegree: (degree: Degree) => void;
  onDeleteDegree: (id: string) => void;
  onUpsertCourse: (course: CourseGroup) => void;
  onDeleteCourse: (id: string) => void;
  onUpsertRoom: (room: Room) => void;
  onDeleteRoom: (id: string) => void;
  onUpsertProfessor: (prof: Professor) => void;
  onDeleteProfessor: (id: string) => void;
  onUpsertSubject: (subject: Subject, replaced?: Record<string, string>) => void;
  onDeleteSubject: (id: string) => void;
}

const ALL_DAYS: DayId[] = ['LUNES', 'MARTES', 'MIERCOLES', 'JUEVES', 'VIERNES'];
const COLOR_KEYS = Object.keys(SUBJECT_COLORS) as SubjectColorKey[];

export const CatalogsView: React.FC<CatalogsViewProps> = ({
  section,
  state,
  semesterId,
  onUpdateConfig,
  onUpsertDegree,
  onDeleteDegree,
  onUpsertCourse,
  onDeleteCourse,
  onUpsertRoom,
  onDeleteRoom,
  onUpsertProfessor,
  onDeleteProfessor,
  onUpsertSubject,
  onDeleteSubject,
}) => {
  // ---------------- ROOMS ----------------
  const [editingRoom, setEditingRoom] = useState<Room | null>(null);
  const [roomSearch, setRoomSearch] = useState('');

  // ---------------- PROFESSORS ----------------
  const [selectedProfId, setSelectedProfId] = useState<string>(state.professors[0]?.id ?? '');
  const [profSearch, setProfSearch] = useState('');
  const [editingProf, setEditingProf] = useState<Professor | null>(null);

  // ---------------- SUBJECTS ----------------
  const [subjectSearch, setSubjectSearch] = useState('');
  const [subjectDegreeFilter, setSubjectDegreeFilter] = useState<string>('all');
  const [subjectSemFilter, setSubjectSemFilter] = useState<SemesterId | 'all'>(semesterId);
  const [editingSubject, setEditingSubject] = useState<Subject | null>(null);
  const [replacedInSubject, setReplacedInSubject] = useState<Record<string, string>>({});
  const editingSubjectId = editingSubject?.id;
  useEffect(() => { setReplacedInSubject({}); }, [editingSubjectId]);

  // ---------------- DEGREES & COURSES ----------------
  const [editingDegree, setEditingDegree] = useState<Degree | null>(null);
  const [editingCourse, setEditingCourse] = useState<CourseGroup | null>(null);
  const [newSlotStart, setNewSlotStart] = useState('15');
  const [newSlotEnd, setNewSlotEnd] = useState('17');
  const [newHolidaySem, setNewHolidaySem] = useState<SemesterId>('S1');
  const [newHolidayLabel, setNewHolidayLabel] = useState('');
  const [newHolidayStart, setNewHolidayStart] = useState('');
  const [newHolidayEnd, setNewHolidayEnd] = useState('');

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return state.rooms.filter(
      (r) =>
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.building.toLowerCase().includes(q) ||
        ROOM_TYPE_LABELS[r.type].toLowerCase().includes(q)
    );
  }, [state.rooms, roomSearch]);

  const filteredProfs = useMemo(() => {
    const q = profSearch.trim().toLowerCase();
    return state.professors.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.department.toLowerCase().includes(q)
    );
  }, [state.professors, profSearch]);

  const s1ProfHoursMap = useMemo(() => getProfessorSemesterHoursMap(state, 'S1'), [state]);
  const s2ProfHoursMap = useMemo(() => getProfessorSemesterHoursMap(state, 'S2'), [state]);
  const s1RoomHoursMap = useMemo(() => getRoomSemesterHoursMap(state, 'S1'), [state]);
  const s2RoomHoursMap = useMemo(() => getRoomSemesterHoursMap(state, 'S2'), [state]);

  const activeProf =
    state.professors.find((p) => p.id === selectedProfId) ?? filteredProfs[0] ?? null;

  const filteredSubjects = useMemo(() => {
    const q = subjectSearch.trim().toLowerCase();
    return state.subjects.filter((s) => {
      if (subjectDegreeFilter !== 'all' && s.degreeId !== subjectDegreeFilter) return false;
      if (subjectSemFilter !== 'all' && s.semesterId !== subjectSemFilter) return false;
      if (
        q &&
        !s.name.toLowerCase().includes(q) &&
        !(s.code ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [state.subjects, subjectDegreeFilter, subjectSemFilter, subjectSearch]);

  const cycleAvailability = (prof: Professor, day: DayId, slotId: string) => {
    const key = `${day}__${slotId}`;
    const current = (prof.availability[key] ?? 'no_declarada') as AvailabilityStatus | 'no_declarada';
    const next = current === 'no_declarada' ? 'disponible' : current === 'disponible' ? 'preferente' : current === 'preferente' ? 'no_disponible' : 'no_declarada';
    const nextAvail = { ...prof.availability };
    if (next === 'no_declarada') delete nextAvail[key];
    else nextAvail[key] = next;
    onUpsertProfessor({ ...prof, availability: nextAvail });
  };

  // ==================== SECTION: DEGREES & COURSES ====================
  if (section === 'degrees') {
    const toggleGlobalDay = (day: DayId) => {
      const exists = state.config.activeDays.includes(day);
      if (exists && state.config.activeDays.length <= 1) return;
      if(exists && state.sessions.some(s=>s.day===day)){window.alert("No se puede eliminar un día con sesiones asignadas. Reubícalas primero.");return;}
      const nextDays = exists
        ? state.config.activeDays.filter((d) => d !== day)
        : ALL_DAYS.filter((d) => d === day || state.config.activeDays.includes(d));
      onUpdateConfig({ activeDays: nextDays });
    };

    const addTimeSlot = () => {
      const sh = Number(newSlotStart);
      const eh = Number(newSlotEnd);
      if (!Number.isFinite(sh) || !Number.isFinite(eh) || eh <= sh || sh<0 || eh>24 || Math.abs(sh*60-Math.round(sh*60))>1e-8 || Math.abs(eh*60-Math.round(eh*60))>1e-8) return;
      const id = `${sh}-${eh}`;
      if (state.config.timeSlots.some((t) => t.id === id)) return;
      const nextSlots = [
        ...state.config.timeSlots,
        {
          id,
          label: id,
          startHour: sh,
          endHour: eh,
          shift: sh >= 15 ? ('tarde' as const) : ('manana' as const),
        },
      ].sort((a, b) => a.startHour - b.startHour);
      onUpdateConfig({ timeSlots: nextSlots });
    };

    const removeTimeSlot = (slotId: string) => {
      if (state.config.timeSlots.length <= 1) return;
      if(state.sessions.some(s=>s.slotId===slotId)){window.alert("No se puede eliminar una franja con sesiones asignadas. Reubícalas primero.");return;}
      onUpdateConfig({
        timeSlots: state.config.timeSlots.filter((s) => s.id !== slotId),
      });
    };

    const nonTeachingPeriods = state.config.nonTeachingPeriods ?? [];

    const addNonTeachingPeriod = () => {
      const label = newHolidayLabel.trim();
      if (!label || !newHolidayStart) return;
      const end = newHolidayEnd && newHolidayEnd >= newHolidayStart ? newHolidayEnd : newHolidayStart;
      const item: NonTeachingPeriod = {
        id: `ntp-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
        semesterId: newHolidaySem,
        label,
        startDate: newHolidayStart,
        endDate: end,
      };
      onUpdateConfig({
        nonTeachingPeriods: [...nonTeachingPeriods, item].sort((a, b) =>
          a.startDate.localeCompare(b.startDate)
        ),
      });
      setNewHolidayLabel('');
      setNewHolidayStart('');
      setNewHolidayEnd('');
    };

    const removeNonTeachingPeriod = (id: string) => {
      onUpdateConfig({
        nonTeachingPeriods: nonTeachingPeriods.filter((p) => p.id !== id),
      });
    };

    return (
      <div className="space-y-6">
        {/* Institutional & Calendar Settings */}
        <section className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Configuración de facultad y calendario lectivo
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Cabeceras institucionales, fechas de semestres, días lectivos y franjas horarias
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Facultad</label>
              <input
                aria-label="Facultad"
                type="text"
                value={state.config.facultyName}
                onChange={(e) => onUpdateConfig({ facultyName: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#005A8C]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Universidad</label>
              <input
                aria-label="Universidad"
                type="text"
                value={state.config.universityName}
                onChange={(e) => onUpdateConfig({ universityName: e.target.value })}
                className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#005A8C]"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Curso académico
              </label>
              <input
                aria-label="Curso académico"
                type="text"
                value={state.config.academicYear}
                onChange={(e) => onUpdateConfig({ academicYear: e.target.value })}
                className="w-full px-3 py-2 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#005A8C]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-3 border-t border-slate-200">
            {(['S1', 'S2'] as const).map((sid) => {
              const sem = state.config.semesters[sid];
              return (
                <div key={sid} className="space-y-2">
                  <div className="text-xs font-semibold text-slate-800">{sem.name}</div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      aria-label="Rango de fechas"
                      type="text"
                      value={sem.dateRange}
                      onChange={(e) =>
                        onUpdateConfig({
                          semesters: {
                            ...state.config.semesters,
                            [sid]: { ...sem, dateRange: e.target.value },
                          },
                        })
                      }
                      placeholder="Rango de fechas"
                      className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#005A8C]"
                    />
                    <input
                      aria-label="SEMANA 1-15"
                      type="text"
                      value={sem.weeksLabel}
                      onChange={(e) =>
                        onUpdateConfig({
                          semesters: {
                            ...state.config.semesters,
                            [sid]: { ...sem, weeksLabel: e.target.value },
                          },
                        })
                      }
                      placeholder="SEMANA 1-15"
                      className="px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#005A8C]"
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-3 border-t border-slate-200">
            {/* Active days */}
            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2">
                Días lectivos activos en la facultad
              </div>
              <div className="flex flex-wrap gap-1.5">
                {ALL_DAYS.map((day) => {
                  const active = state.config.activeDays.includes(day);
                  return (
                    <button
                      key={day}
                      type="button"
                      onClick={() => toggleGlobalDay(day)}
                      className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#005A8C] text-white border-[#005A8C]'
                          : 'bg-white text-slate-600 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {DAY_LABELS[day]}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Time Slots */}
            <div>
              <div className="text-xs font-semibold text-slate-700 mb-2">
                Franjas horarias (bloques)
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {state.config.timeSlots.map((slot) => (
                  <div
                    key={slot.id}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-mono tabular-nums bg-slate-100 text-slate-800 rounded-lg"
                  >
                    <span>{slot.label}</span>
                    {state.config.timeSlots.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeTimeSlot(slot.id)}
                        className="text-slate-500 hover:text-red-600"
                        aria-label={`Quitar franja ${slot.label}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>
                ))}

                <div className="inline-flex items-center gap-1 ml-1">
                  <input
                    type="number"
                    min={7}
                    max={21}
                    value={newSlotStart}
                    onChange={(e) => setNewSlotStart(e.target.value)}
                    className="w-12 px-2 py-1 text-xs font-mono tabular-nums border border-slate-300 rounded-md"
                    aria-label="Hora inicio"
                  />
                  <span className="text-xs text-slate-500">-</span>
                  <input
                    type="number"
                    min={8}
                    max={22}
                    value={newSlotEnd}
                    onChange={(e) => setNewSlotEnd(e.target.value)}
                    className="w-12 px-2 py-1 text-xs font-mono tabular-nums border border-slate-300 rounded-md"
                    aria-label="Hora fin"
                  />
                  <button
                    type="button"
                    onClick={addTimeSlot}
                    className="px-2.5 py-1 text-xs font-medium text-[#005A8C] border border-[#005A8C]/30 rounded-md hover:bg-[#005A8C]/5 whitespace-nowrap"
                  >
                    Añadir
                  </button>
                </div>
              </div>
            </div>
          </div>

          {/* Non-teaching days / ULPGC holidays */}
          <div className="pt-4 border-t border-slate-200 space-y-3">
            <div>
              <div className="text-xs font-semibold text-slate-700">
                Festivos y periodos no lectivos (exclusión automática en calendarios .ics)
              </div>
              <p className="text-[11px] text-slate-500 mt-0.5">
                Las fechas registradas se excluyen con <span className="font-mono">EXDATE</span> y
                ajustan el cómputo de semanas lectivas (ej. Semana Santa).
              </p>
            </div>

            {nonTeachingPeriods.length > 0 && (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg overflow-hidden">
                {nonTeachingPeriods.map((ntp) => (
                  <div
                    key={ntp.id}
                    className="px-3.5 py-2 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center gap-2 text-slate-800">
                      <span className="font-mono font-semibold text-[#005A8C]">
                        {ntp.semesterId}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-medium">{ntp.label}</span>
                      <span aria-hidden="true" className="text-slate-300">
                        ·
                      </span>
                      <span className="font-mono tabular-nums text-slate-600">
                        {ntp.startDate === ntp.endDate
                          ? ntp.startDate
                          : `${ntp.startDate} → ${ntp.endDate}`}
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => removeNonTeachingPeriod(ntp.id)}
                      className="p-1 text-slate-500 hover:text-red-700 rounded"
                      aria-label={`Eliminar festivo ${ntp.label}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-end">
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Semestre
                </label>
                <select
                  aria-label="Semestre"
                  value={newHolidaySem}
                  onChange={(e) => setNewHolidaySem(e.target.value as SemesterId)}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                >
                  <option value="S1">1.er sem. (S1)</option>
                  <option value="S2">2.º sem. (S2)</option>
                </select>
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Motivo / Festividad
                </label>
                <input
                  aria-label="Motivo / Festividad"
                  type="text"
                  value={newHolidayLabel}
                  onChange={(e) => setNewHolidayLabel(e.target.value)}
                  placeholder="Ej. Semana Santa, Día de Canarias..."
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Desde
                </label>
                <input
                  aria-label="Desde"
                  type="date"
                  value={newHolidayStart}
                  onChange={(e) => setNewHolidayStart(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                  Hasta
                </label>
                <input
                  aria-label="Hasta"
                  type="date"
                  value={newHolidayEnd}
                  min={newHolidayStart || undefined}
                  onChange={(e) => setNewHolidayEnd(e.target.value)}
                  className="w-full px-2 py-1.5 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div className="sm:col-span-2">
                <button
                  type="button"
                  onClick={addNonTeachingPeriod}
                  disabled={!newHolidayLabel.trim() || !newHolidayStart}
                  className="w-full px-3 py-1.5 text-xs font-semibold text-[#005A8C] bg-white border border-[#005A8C]/40 rounded-lg hover:bg-[#005A8C]/5 disabled:opacity-45 whitespace-nowrap"
                >
                  Añadir festivo
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Degrees & Courses List */}
        <section className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Titulaciones y cursos</h2>
              <p className="text-xs text-slate-500">
                Configura aulas base, días por curso y columnas paralelas para optativas
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                setEditingDegree({
                  id: `deg-${Date.now()}`,
                  name: 'GRADO EN ',
                  shortName: '',
                  code: '',
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] transition-colors whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              Nueva titulación
            </button>
          </div>

          {state.degrees.map((deg) => {
            const degCourses = state.courses
              .filter((c) => c.degreeId === deg.id)
              .sort((a, b) => a.yearNumber - b.yearNumber);
            return (
              <div key={deg.id} className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-5 py-3.5 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-slate-900">{deg.name}</h3>
                    <p className="text-xs text-slate-500">
                      {deg.shortName} · Código <span className="font-mono">{deg.code}</span> ·{' '}
                      <span className="font-mono tabular-nums">{degCourses.length}</span> cursos
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        const nextYear = degCourses.length + 1;
                        const labels = ['PRIMERO', 'SEGUNDO', 'TERCERO', 'CUARTO', 'QUINTO'];
                        const lbl = labels[nextYear - 1] ?? `CURSO ${nextYear}`;
                        setEditingCourse({
                          id: `course-${Date.now()}`,
                          degreeId: deg.id,
                          yearNumber: nextYear,
                          label: lbl,
                          fullTitle: `${lbl} DE ${deg.shortName.toUpperCase()}`,
                          semesters: {
                            S1: {
                              enabled: true,
                              days: [...state.config.activeDays],
                              defaultRoomId: state.rooms[0]?.id ?? '',
                            },
                            S2: {
                              enabled: true,
                              days: [...state.config.activeDays],
                              defaultRoomId: state.rooms[0]?.id ?? '',
                            },
                          },
                        });
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#005A8C] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Añadir curso
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingDegree(deg)}
                      className="p-1.5 text-slate-500 hover:text-slate-900 rounded-lg hover:bg-slate-200/60"
                      aria-label="Editar titulación"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    {state.degrees.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onDeleteDegree(deg.id)}
                        className="p-1.5 text-slate-500 hover:text-red-700 rounded-lg hover:bg-red-50"
                        aria-label="Eliminar titulación"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {degCourses.length === 0 ? (
                  <div className="px-5 py-6 text-xs text-slate-500">
                    No hay cursos añadidos todavía en esta titulación.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse">
                      <thead>
                        <tr className="border-b border-slate-200 text-[11px] font-semibold text-slate-500 bg-white">
                          <th className="px-5 py-2.5">Curso</th>
                          <th className="px-4 py-2.5">1.er semestre</th>
                          <th className="px-4 py-2.5">2.º semestre</th>
                          <th className="px-4 py-2.5 text-right">Asignaturas</th>
                          <th className="px-5 py-2.5 text-right">Acciones</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 text-xs">
                        {degCourses.map((crs) => {
                          const s1Room = state.rooms.find(
                            (r) => r.id === crs.semesters.S1.defaultRoomId
                          );
                          const s2Room = state.rooms.find(
                            (r) => r.id === crs.semesters.S2.defaultRoomId
                          );
                          const subCount = state.subjects.filter(
                            (s) => s.courseId === crs.id
                          ).length;
                          return (
                            <tr key={crs.id} className="hover:bg-slate-50/70">
                              <td className="px-5 py-3 font-semibold text-slate-900">
                                {crs.fullTitle}
                              </td>
                              <td className="px-4 py-3 text-slate-600">
                                {crs.semesters.S1.enabled ? (
                                  <>
                                    {crs.semesters.S1.parallelRoomIds &&
                                    crs.semesters.S1.parallelRoomIds.length > 1
                                      ? `Paralelo (${crs.semesters.S1.parallelRoomIds
                                          .map(
                                            (id) =>
                                              state.rooms.find((r) => r.id === id)?.shortName ?? id
                                          )
                                          .join(' / ')})`
                                      : s1Room?.name ?? 'Sin aula'}
                                    {' · '}
                                    {crs.semesters.S1.days.length} días
                                  </>
                                ) : (
                                  <span className="text-slate-500">Sin docencia en tabla</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-slate-600">
                                {crs.semesters.S2.enabled ? (
                                  <>
                                    {crs.semesters.S2.parallelRoomIds &&
                                    crs.semesters.S2.parallelRoomIds.length > 1
                                      ? `Paralelo (${crs.semesters.S2.parallelRoomIds.length} aulas)`
                                      : s2Room?.name ?? 'Sin aula'}
                                    {' · '}
                                    {crs.semesters.S2.days.length} días
                                  </>
                                ) : (
                                  <span className="text-slate-500">Prácticas / Sin tabla</span>
                                )}
                              </td>
                              <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                                {subCount}
                              </td>
                              <td className="px-5 py-3 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => setEditingCourse(crs)}
                                    className="px-2.5 py-1 text-xs font-medium text-[#005A8C] hover:bg-[#005A8C]/5 rounded-md"
                                  >
                                    Configurar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => onDeleteCourse(crs.id)}
                                    className="p-1 text-slate-500 hover:text-red-700 rounded-md"
                                    aria-label="Eliminar curso"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            );
          })}
        </section>

        {/* Modal: Edit Degree */}
        {editingDegree && (
          <Dialog onClose={() => setEditingDegree(null)} role="dialog" aria-modal="true" aria-label="Datos de la titulación" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Datos de la titulación</h3>
                <button
                  type="button"
                  onClick={() => setEditingDegree(null)}
                  className="p-1 text-slate-500 hover:text-slate-900"
                  aria-label="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nombre oficial (para portada PDF)
                  </label>
                  <input
                    aria-label="Nombre oficial (para portada PDF)"
                    type="text"
                    value={editingDegree.name}
                    onChange={(e) =>
                      setEditingDegree({ ...editingDegree, name: e.target.value })
                    }
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-3 gap-3">
                  <div className="col-span-2">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nombre corto
                    </label>
                    <input
                      aria-label="Nombre corto"
                      type="text"
                      value={editingDegree.shortName}
                      onChange={(e) =>
                        setEditingDegree({ ...editingDegree, shortName: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Código</label>
                    <input
                      aria-label="Código"
                      type="text"
                      value={editingDegree.code}
                      onChange={(e) =>
                        setEditingDegree({ ...editingDegree, code: e.target.value.toUpperCase() })
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingDegree(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!editingDegree.name.trim()) return;
                    onUpsertDegree({
                      ...editingDegree,
                      shortName: editingDegree.shortName.trim() || editingDegree.name.trim(),
                      code: editingDegree.code.trim() || 'GRD',
                    });
                    setEditingDegree(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E]"
                >
                  Guardar
                </button>
              </div>
            </div>
          </Dialog>
        )}

        {/* Modal: Edit Course */}
        {editingCourse && (
          <Dialog onClose={() => setEditingCourse(null)} role="dialog" aria-modal="true" aria-label="Configurar curso" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">
                  Configurar curso: {editingCourse.fullTitle}
                </h3>
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  className="p-1 text-slate-500 hover:text-slate-900"
                  aria-label="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 space-y-5 overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Nº curso</label>
                    <input
                      aria-label="Nº curso"
                      type="number"
                      min={1}
                      max={6}
                      value={editingCourse.yearNumber}
                      onChange={(e) =>
                        setEditingCourse({
                          ...editingCourse,
                          yearNumber: Number(e.target.value) || 1,
                        })
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Etiqueta índice
                    </label>
                    <input
                      aria-label="Etiqueta índice"
                      type="text"
                      value={editingCourse.label}
                      onChange={(e) =>
                        setEditingCourse({ ...editingCourse, label: e.target.value.toUpperCase() })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Título cabecera
                    </label>
                    <input
                      aria-label="Título cabecera"
                      type="text"
                      value={editingCourse.fullTitle}
                      onChange={(e) =>
                        setEditingCourse({ ...editingCourse, fullTitle: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>

                {(['S1', 'S2'] as const).map((sid) => {
                  const cfg = editingCourse.semesters[sid];
                  const updateSem = (patch: Partial<typeof cfg>) => {
                    setEditingCourse({
                      ...editingCourse,
                      semesters: {
                        ...editingCourse.semesters,
                        [sid]: { ...cfg, ...patch },
                      },
                    });
                  };
                  const hasParallel = Boolean(cfg.parallelRoomIds && cfg.parallelRoomIds.length > 1);
                  return (
                    <div
                      key={sid}
                      className="p-4 rounded-lg border border-slate-200 bg-slate-50/50 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-slate-900">
                          {sid === 'S1' ? 'Primer Semestre' : 'Segundo Semestre'}
                        </span>
                        <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={cfg.enabled}
                            onChange={(e) => updateSem({ enabled: e.target.checked })}
                            className="rounded border-slate-300 text-[#005A8C]"
                          />
                          Activo en cuadrante y PDF
                        </label>
                      </div>

                      {cfg.enabled && (
                        <>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                Aula base ordinaria
                              </label>
                              <select
                                aria-label="Aula base ordinaria"
                                value={cfg.defaultRoomId}
                                onChange={(e) => updateSem({ defaultRoomId: e.target.value })}
                                className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                              >
                                {state.rooms.map((r) => (
                                  <option key={r.id} value={r.id}>
                                    {r.name} ({r.building})
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                Días del curso
                              </label>
                              <div className="flex flex-wrap gap-1">
                                {state.config.activeDays.map((d) => {
                                  const on = cfg.days.includes(d);
                                  return (
                                    <button
                                      key={d}
                                      type="button"
                                      onClick={() => {
                                        if (on && cfg.days.length <= 1) return;
                                        const next = on
                                          ? cfg.days.filter((x) => x !== d)
                                          : ALL_DAYS.filter((x) => x === d || cfg.days.includes(x));
                                        updateSem({ days: next });
                                      }}
                                      className={`px-2 py-1 text-[11px] rounded border ${
                                        on
                                          ? 'bg-[#005A8C] text-white border-[#005A8C]'
                                          : 'bg-white text-slate-600 border-slate-300'
                                      }`}
                                    >
                                      {DAY_LABELS[d].slice(0, 3)}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>

                          {/* Parallel mode toggle */}
                          <div className="pt-2 border-t border-slate-200/80 space-y-2">
                            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={hasParallel}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    const r1 = cfg.defaultRoomId || state.rooms[0]?.id || '';
                                    const r2 =
                                      state.rooms.find((r) => r.id !== r1)?.id || r1;
                                    updateSem({ parallelRoomIds: [r1, r2] });
                                  } else {
                                    updateSem({
                                      parallelRoomIds: undefined,
                                      headerRoomLabel: undefined,
                                    });
                                  }
                                }}
                                className="rounded border-slate-300 text-[#005A8C]"
                              />
                              Modo columnas paralelas para optativas (ej. 2 aulas simultáneas por día)
                            </label>

                            {hasParallel && (
                              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                {[0, 1].map((idx) => (
                                  <select aria-label={`Aula paralela ${idx + 1}`}
                                    key={idx}
                                    value={cfg.parallelRoomIds?.[idx] ?? ''}
                                    onChange={(e) => {
                                      const next = [...(cfg.parallelRoomIds ?? [])];
                                      next[idx] = e.target.value;
                                      updateSem({ parallelRoomIds: next });
                                    }}
                                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                                  >
                                    {state.rooms.map((r) => (
                                      <option key={r.id} value={r.id}>
                                        Columna {idx + 1}: {r.name} ({r.building})
                                      </option>
                                    ))}
                                  </select>
                                ))}
                              </div>
                            )}
                          </div>

                          {/* Visual weekPeriods sub-tables editor */}
                          <div className="pt-2.5 border-t border-slate-200/80 space-y-2.5">
                            <div className="flex items-center justify-between gap-2">
                              <div>
                                <div className="text-xs font-semibold text-slate-800">
                                  Subtablas por tramos de semanas
                                </div>
                                <p className="text-[11px] text-slate-500">
                                  Útil cuando un curso cambia de horario o aula a mitad de semestre
                                  (ej. Semana 1–6 y Semana 7–10).
                                </p>
                              </div>
                              <button
                                type="button"
                                onClick={() => {
                                  const existing = cfg.weekPeriods ?? [];
                                  const lastEnd = existing.length
                                    ? Math.max(...existing.map((p) => p.endWeek))
                                    : 0;
                                  const startW = Math.min(15, lastEnd + 1);
                                  const endW = Math.min(15, Math.max(startW, startW + 4));
                                  const nextPeriod: WeekPeriod = {
                                    id: `wp-${sid.toLowerCase()}-${Date.now().toString(36).slice(-4)}`,
                                    title: `TRAMO ${existing.length + 1}`,
                                    weeksLabel: `SEMANA ${startW}-${endW}`,
                                    weeksSubLabel: '',
                                    startWeek: startW,
                                    endWeek: endW,
                                    days: [...cfg.days],
                                    slotIds:
                                      cfg.slotIds && cfg.slotIds.length > 0
                                        ? [...cfg.slotIds]
                                        : state.config.timeSlots.slice(0, 3).map((t) => t.id),
                                  };
                                  updateSem({ weekPeriods: [...existing, nextPeriod] });
                                }}
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-[#005A8C] bg-white border border-[#005A8C]/35 rounded-md hover:bg-[#005A8C]/5 whitespace-nowrap shrink-0"
                              >
                                <Plus className="w-3 h-3" />
                                Añadir tramo
                              </button>
                            </div>

                            {cfg.weekPeriods && cfg.weekPeriods.length > 0 && (
                              <div className="space-y-2.5">
                                {cfg.weekPeriods.map((wp, wpIdx) => {
                                  const patchPeriod = (patch: Partial<WeekPeriod>) => {
                                    const next = (cfg.weekPeriods ?? []).map((item) =>
                                      item.id === wp.id ? { ...item, ...patch } : item
                                    );
                                    updateSem({ weekPeriods: next });
                                  };
                                  const removePeriod = () => {
                                    const next = (cfg.weekPeriods ?? []).filter(
                                      (item) => item.id !== wp.id
                                    );
                                    updateSem({
                                      weekPeriods: next.length > 0 ? next : undefined,
                                    });
                                  };
                                  return (
                                    <div
                                      key={wp.id}
                                      className="p-3 rounded-lg bg-white border border-slate-200 space-y-2.5"
                                    >
                                      <div className="flex items-center justify-between gap-2">
                                        <span className="text-[11px] font-bold text-[#005A8C] font-mono tabular-nums">
                                          Tramo #{wpIdx + 1} · {wp.weeksLabel}
                                        </span>
                                        <button
                                          type="button"
                                          onClick={removePeriod}
                                          className="inline-flex items-center gap-1 text-[11px] text-red-700 hover:underline"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                          Quitar
                                        </button>
                                      </div>

                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <div>
                                          <label className="block text-[10.5px] text-slate-600 mb-0.5">
                                            Título de cabecera
                                          </label>
                                          <input
                                            aria-label="Título de cabecera"
                                            type="text"
                                            value={wp.title ?? ''}
                                            onChange={(e) =>
                                              patchPeriod({ title: e.target.value })
                                            }
                                            placeholder="Ej. GRUPO 1: 2.º B EDUCACIÓN INFANTIL"
                                            className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded-md"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-[10.5px] text-slate-600 mb-0.5">
                                            Aula cabecera (opcional)
                                          </label>
                                          <input
                                            aria-label="Aula cabecera (opcional)"
                                            type="text"
                                            value={wp.roomLabel ?? ''}
                                            onChange={(e) =>
                                              patchPeriod({
                                                roomLabel: e.target.value || undefined,
                                              })
                                            }
                                            placeholder="Ej. AULA A27 (Aulario del Obelisco)"
                                            className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded-md"
                                          />
                                        </div>
                                      </div>

                                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                                        <div>
                                          <label className="block text-[10.5px] text-slate-600 mb-0.5">
                                            Sem. inicio
                                          </label>
                                          <input
                                            aria-label="Sem. inicio"
                                            type="number"
                                            min={1}
                                            max={15}
                                            value={wp.startWeek}
                                            onChange={(e) => {
                                              const sw = Math.max(
                                                1,
                                                Math.min(15, Number(e.target.value) || 1)
                                              );
                                              const ew = Math.max(sw, wp.endWeek);
                                              patchPeriod({
                                                startWeek: sw,
                                                endWeek: ew,
                                                weeksLabel: `SEMANA ${sw}-${ew}`,
                                              });
                                            }}
                                            className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md"
                                          />
                                        </div>
                                        <div>
                                          <label className="block text-[10.5px] text-slate-600 mb-0.5">
                                            Sem. fin
                                          </label>
                                          <input
                                            aria-label="Sem. fin"
                                            type="number"
                                            min={wp.startWeek}
                                            max={15}
                                            value={wp.endWeek}
                                            onChange={(e) => {
                                              const ew = Math.max(
                                                wp.startWeek,
                                                Math.min(15, Number(e.target.value) || wp.startWeek)
                                              );
                                              patchPeriod({
                                                endWeek: ew,
                                                weeksLabel: `SEMANA ${wp.startWeek}-${ew}`,
                                              });
                                            }}
                                            className="w-full px-2 py-1 text-xs font-mono tabular-nums bg-white border border-slate-300 rounded-md"
                                          />
                                        </div>
                                        <div className="col-span-2">
                                          <label className="block text-[10.5px] text-slate-600 mb-0.5">
                                            Fechas reales (para PDF e ICS)
                                          </label>
                                          <input
                                            aria-label="Fechas reales (para PDF e ICS)"
                                            type="text"
                                            value={wp.weeksSubLabel ?? ''}
                                            onChange={(e) =>
                                              patchPeriod({
                                                weeksSubLabel: e.target.value || undefined,
                                              })
                                            }
                                            placeholder="Ej. Del 29 de marzo al 21 de mayo"
                                            className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded-md"
                                          />
                                        </div>
                                      </div>

                                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                        <div>
                                          <span className="block text-[10.5px] text-slate-600 mb-1">
                                            Días del tramo
                                          </span>
                                          <div className="flex flex-wrap gap-1">
                                            {ALL_DAYS.map((d) => {
                                              const on = wp.days.includes(d);
                                              return (
                                                <button
                                                  key={d}
                                                  type="button"
                                                  onClick={() => {
                                                    if (on && wp.days.length <= 1) return;
                                                    const nextDays = on
                                                      ? wp.days.filter((x) => x !== d)
                                                      : ALL_DAYS.filter(
                                                          (x) => x === d || wp.days.includes(x)
                                                        );
                                                    patchPeriod({ days: nextDays });
                                                  }}
                                                  className={`px-1.5 py-0.5 text-[10.5px] rounded border ${
                                                    on
                                                      ? 'bg-[#005A8C] text-white border-[#005A8C]'
                                                      : 'bg-white text-slate-600 border-slate-300'
                                                  }`}
                                                >
                                                  {DAY_LABELS[d].slice(0, 3)}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </div>
                                        <div>
                                          <span className="block text-[10.5px] text-slate-600 mb-1">
                                            Franjas del tramo
                                          </span>
                                          <div className="flex flex-wrap gap-1">
                                            {state.config.timeSlots.map((ts) => {
                                              const on = wp.slotIds.includes(ts.id);
                                              return (
                                                <button
                                                  key={ts.id}
                                                  type="button"
                                                  onClick={() => {
                                                    if (on && wp.slotIds.length <= 1) return;
                                                    const nextSlots = on
                                                      ? wp.slotIds.filter((x) => x !== ts.id)
                                                      : state.config.timeSlots
                                                          .map((s) => s.id)
                                                          .filter(
                                                            (id) =>
                                                              id === ts.id ||
                                                              wp.slotIds.includes(id)
                                                          );
                                                    patchPeriod({ slotIds: nextSlots });
                                                  }}
                                                  className={`px-1.5 py-0.5 text-[10.5px] font-mono tabular-nums rounded border ${
                                                    on
                                                      ? 'bg-[#005A8C] text-white border-[#005A8C]'
                                                      : 'bg-white text-slate-600 border-slate-300'
                                                  }`}
                                                >
                                                  {ts.label}
                                                </button>
                                              );
                                            })}
                                          </div>
                                        </div>
                                      </div>

                                      <div>
                                        <input
                                          aria-label="Nota al pie específica del tramo (opcional)"
                                          type="text"
                                          value={wp.footnote ?? ''}
                                          onChange={(e) =>
                                            patchPeriod({
                                              footnote: e.target.value || undefined,
                                            })
                                          }
                                          placeholder="Nota al pie específica del tramo (opcional)"
                                          className="w-full px-2 py-1 text-xs bg-white border border-slate-300 rounded-md"
                                        />
                                      </div>
                                    </div>
                                  );
                                })}
                              </div>
                            )}
                          </div>

                          <div>
                            <label className="block text-[11px] font-medium text-slate-600 mb-1">
                              Nota al pie del cuadrante (opcional, ej. fechas de desdobles)
                            </label>
                            <input
                              aria-label="Nota al pie del cuadrante (opcional, ej. fechas de desdobles)"
                              type="text"
                              value={cfg.footnote ?? ''}
                              onChange={(e) => updateSem({ footnote: e.target.value })}
                              placeholder="Ej. Los desdobles comienzan el 16 de febrero..."
                              className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                            />
                          </div>
                        </>
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingCourse(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onUpsertCourse(editingCourse);
                    setEditingCourse(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E]"
                >
                  Guardar curso
                </button>
              </div>
            </div>
          </Dialog>
        )}
      </div>
    );
  }

  // ==================== SECTION: SUBJECTS ====================
  if (section === 'subjects') {
    const courseMap = new Map(state.courses.map((c) => [c.id, c]));
    const profMap = new Map(state.professors.map((p) => [p.id, p]));

    const openNewSubject = () => {
      const defCourse =
        (subjectDegreeFilter !== 'all'
          ? state.courses.find((c) => c.degreeId === subjectDegreeFilter)
          : state.courses[0]) ?? state.courses[0];
      setEditingSubject({
        id: `sub-${Date.now()}`,
        degreeId: defCourse?.degreeId ?? state.degrees[0]?.id ?? '',
        courseId: defCourse?.id ?? '',
        semesterId: subjectSemFilter === 'all' ? semesterId : subjectSemFilter,
        name: '',
        color: 'ice',
        sessionsPerWeek: 2,
        requiredRoomType: 'ordinaria',
        professorId: '',
        isElective: false,
        hasDesdoble: false,
      });
    };

    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5 flex-1">
            <div className="relative min-w-[220px] flex-1 max-w-sm">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                aria-label="Buscar por nombre o código ULPGC (ej. 46300)..."
                type="text"
                value={subjectSearch}
                onChange={(e) => setSubjectSearch(e.target.value)}
                placeholder="Buscar por nombre o código ULPGC (ej. 46300)..."
                className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#005A8C]"
              />
            </div>

            <select aria-label="Filtrar asignaturas por titulación"
              value={subjectDegreeFilter}
              onChange={(e) => setSubjectDegreeFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            >
              <option value="all">Todas las titulaciones</option>
              {state.degrees.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.shortName}
                </option>
              ))}
            </select>

            <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'S1', label: '1.er sem.' },
                  { id: 'S2', label: '2.º sem.' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSubjectSemFilter(tab.id)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md whitespace-nowrap ${
                    subjectSemFilter === tab.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <button
            type="button"
            onClick={openNewSubject}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva asignatura
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="px-4 py-3 whitespace-nowrap">Código</th>
                  <th className="px-4 py-3">Asignatura</th>
                  <th className="px-4 py-3">Curso · Semestre</th>
                  <th className="px-4 py-3">Docente</th>
                  <th className="px-4 py-3">Requisitos</th>
                  <th className="px-4 py-3 text-right">Bloques/sem</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredSubjects.length === 0 ? (
                  <tr>
                    <td colSpan={7} className="px-6 py-10 text-center text-slate-500">
                      No se encontraron asignaturas con los filtros seleccionados.
                    </td>
                  </tr>
                ) : (
                  filteredSubjects.map((sub) => {
                    const crs = courseMap.get(sub.courseId);
                    const team = teamOf(sub);
                    const pal = SUBJECT_COLORS[sub.color];
                    const reqCount = sub.hasDesdoble
                      ? (sub.granGrupoSessions ?? 1) + (sub.desdobladoSessions ?? 2)
                      : sub.sessionsPerWeek;
                    return (
                      <tr key={sub.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3 font-mono tabular-nums text-slate-600 whitespace-nowrap">
                          {sub.code || '—'}
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex items-start gap-2.5">
                            <span
                              className="w-3.5 h-3.5 rounded-sm border shrink-0 mt-0.5"
                              style={{ backgroundColor: pal.bg, borderColor: pal.border }}
                            />
                            <div className="font-medium text-slate-900 leading-snug max-w-md">
                              {sub.name}
                            </div>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-slate-600 whitespace-nowrap">
                          {crs?.fullTitle ?? '—'} ·{' '}
                          <span className="font-mono">{sub.semesterId}</span>
                        </td>
                        <td className="px-4 py-3 text-slate-700 whitespace-nowrap">
                          {team.length ? team.map((id) => profMap.get(id)?.name ?? id).join(' / ') : <span className="text-slate-500">Sin asignar</span>}
                        </td>
                        <td className="px-4 py-3 text-slate-600">
                          {[
                            ROOM_TYPE_LABELS[sub.requiredRoomType],
                            sub.isElective ? 'Optativa' : null,
                            sub.hasDesdoble ? 'Desdoble' : null,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </td>
                        <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-800">
                          {reqCount} ({reqCount * 2} h)
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setEditingSubject(sub)}
                            className="p-1.5 text-slate-500 hover:text-[#005A8C] rounded-md"
                            aria-label="Editar asignatura"
                          >
                            <Edit2 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDeleteSubject(sub.id)}
                            className="p-1.5 text-slate-500 hover:text-red-700 rounded-md"
                            aria-label="Eliminar asignatura"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal: Edit Subject */}
        {editingSubject && (
          <Dialog onClose={() => setEditingSubject(null)} role="dialog" aria-modal="true" aria-label="Ficha de asignatura" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-xl bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
              
              <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Ficha de asignatura</h3>
                <button
                  type="button"
                  onClick={() => setEditingSubject(null)}
                  className="p-1 text-slate-500 hover:text-slate-900"
                  aria-label="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="p-6 space-y-4 overflow-y-auto">
                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3">
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Código ULPGC
                    </label>
                    <input
                      aria-label="Código ULPGC"
                      type="text"
                      value={editingSubject.code ?? ''}
                      onChange={(e) =>
                        setEditingSubject({
                          ...editingSubject,
                          code: e.target.value.trim() || undefined,
                        })
                      }
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-300 rounded-lg"
                      placeholder="Ej. 46300"
                    />
                  </div>
                  <div className="sm:col-span-9">
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nombre oficial de la asignatura
                    </label>
                    <input
                      aria-label="Nombre oficial de la asignatura"
                      type="text"
                      value={editingSubject.name}
                      onChange={(e) =>
                        setEditingSubject({ ...editingSubject, name: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                      placeholder="Ej. PSICOLOGÍA DEL DESARROLLO Y DEL APRENDIZAJE"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Curso</label>
                    <select
                      aria-label="Curso"
                      value={editingSubject.courseId}
                      onChange={(e) => {
                        const crs = state.courses.find((c) => c.id === e.target.value);
                        setEditingSubject({
                          ...editingSubject,
                          courseId: e.target.value,
                          degreeId: crs?.degreeId ?? editingSubject.degreeId,
                        });
                      }}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      {state.courses.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullTitle}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Semestre
                    </label>
                    <select
                      aria-label="Semestre"
                      value={editingSubject.semesterId}
                      onChange={(e) =>
                        setEditingSubject({
                          ...editingSubject,
                          semesterId: e.target.value as SemesterId,
                        })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="S1">1.er semestre</option>
                      <option value="S2">2.º semestre</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Docente responsable</label>
                    <select
                      aria-label="Docente"
                      value={editingSubject.professorId}
                      onChange={(e) =>
                        setEditingSubject({ ...editingSubject, professorId: e.target.value })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="">Sin asignar (seleccionar docente)</option>
                      {[...state.professors]
                        .sort((a, b) => a.department.localeCompare(b.department) || a.name.localeCompare(b.name))
                        .map((p) => {
                          const hrs =
                            (editingSubject.semesterId === 'S1'
                              ? s1ProfHoursMap.get(p.id)
                              : s2ProfHoursMap.get(p.id)) ?? 0;
                          return (
                            <option key={p.id} value={p.id}>
                              {p.name} — {p.department} ({hrs}/{p.maxWeeklyHours}h)
                            </option>
                          );
                        })}
                    </select>
                  </div>
                  <fieldset className="sm:col-span-2 border border-slate-200 rounded-lg p-3">
                    <legend className="text-xs font-medium text-slate-700 px-1">Equipo docente</legend>
                    <ul className="flex flex-wrap gap-2 mb-2">
                      {(editingSubject.teamIds ?? []).filter((id) => id !== editingSubject.professorId).map((id) => (
                        <li key={id} className="inline-flex items-center gap-1 bg-slate-100 rounded-full pl-3 pr-1 py-0.5 text-xs">
                          {state.professors.find((p) => p.id === id)?.name ?? id}
                          <button
                            type="button"
                            aria-label={`Quitar del equipo a ${state.professors.find((p) => p.id === id)?.name ?? id}`}
                            className="w-6 h-6 rounded-full hover:bg-slate-200"
                            onClick={() => setEditingSubject({ ...editingSubject, teamIds: (editingSubject.teamIds ?? []).filter((x) => x !== id) })}
                          >
                            ×
                          </button>
                        </li>
                      ))}
                    </ul>
                    <select
                      aria-label="Añadir docente al equipo"
                      value=""
                      onChange={(e) => {
                        if (e.target.value) setEditingSubject({ ...editingSubject, teamIds: [...new Set([...(editingSubject.teamIds ?? []), e.target.value])] });
                      }}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="">{state.professors.length ? 'Añadir docente al equipo…' : 'Primero registre docentes en Profesorado'}</option>
                      {[...state.professors]
                        .filter((p) => p.id !== editingSubject.professorId && !(editingSubject.teamIds ?? []).includes(p.id))
                        .sort((a, b) => a.name.localeCompare(b.name, 'es'))
                        .map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                    </select>
                  </fieldset>
                  {(() => {
                    const team = teamOf(editingSubject);
                    const kinds = kindsOf(editingSubject, state.sessions);
                    const name = (id: string) => state.professors.find((p) => p.id === id)?.name ?? id;
                    const outsiders = [...state.professors].filter((p) => !team.includes(p.id)).sort((a, b) => a.name.localeCompare(b.name, 'es'));
                    if (team.length === 0 && kinds.length === 0) return null;
                    return (
                      <fieldset className="sm:col-span-2 border border-slate-200 rounded-lg p-3 space-y-3">
                        <legend className="text-xs font-medium text-slate-700 px-1">Corregir quién la imparte</legend>
                        {team.length > 0 && (
                          <div>
                            <p className="text-xs text-slate-600 mb-1.5">Sustituir a una persona por otra en esta asignatura y en sus clases del horario:</p>
                            <ul className="space-y-1.5">
                              {team.map((id) => (
                                <li key={id} className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="min-w-[8rem] font-medium text-slate-800">{name(id)}</span>
                                  <select
                                    aria-label={`Sustituir a ${name(id)} por`}
                                    value=""
                                    onChange={(e) => {
                                      const to = e.target.value;
                                      if (!to) return;
                                      setEditingSubject(replaceInSubject(editingSubject, id, to));
                                      setReplacedInSubject((prev) => chainReplacement(prev, id, to));
                                    }}
                                    className="flex-1 min-w-[10rem] px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                                  >
                                    <option value="">{outsiders.length ? 'Sustituir por…' : 'No hay más docentes registrados'}</option>
                                    {outsiders.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                                  </select>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        {kinds.length > 0 && team.length > 0 && (
                          <div>
                            <p className="text-xs text-slate-600 mb-1.5">Quién imparte cada modalidad. «Según la sesión» deja que cada clase indique a su docente.</p>
                            <ul className="space-y-1.5">
                              {kinds.map((kind) => (
                                <li key={kind} className="flex flex-wrap items-center gap-2 text-xs">
                                  <span className="min-w-[8rem] font-medium text-slate-800">{KIND_LABEL[kind]}</span>
                                  <select
                                    aria-label={`Docente de ${KIND_LABEL[kind]}`}
                                    value={editingSubject.professorByKind?.[kind] ?? ''}
                                    onChange={(e) => {
                                      const rest = { ...(editingSubject.professorByKind ?? {}) };
                                      if (e.target.value) rest[kind] = e.target.value; else delete rest[kind];
                                      setEditingSubject({ ...editingSubject, professorByKind: Object.keys(rest).length ? rest : undefined });
                                    }}
                                    className="flex-1 min-w-[10rem] px-2 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                                  >
                                    <option value="">Según la sesión</option>
                                    {team.map((id) => <option key={id} value={id}>{name(id)}</option>)}
                                  </select>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                        <p className="text-xs text-slate-500">Los cambios se aplican al pulsar «Guardar asignatura» y pueden deshacerse con «Deshacer».</p>
                      </fieldset>
                    );
                  })()}
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Tipo de aula requerida
                    </label>
                    <select
                      aria-label="Tipo de aula requerida"
                      value={editingSubject.requiredRoomType}
                      onChange={(e) => {
                        const t = e.target.value as RoomType;
                        setEditingSubject({
                          ...editingSubject,
                          requiredRoomType: t,
                          roomNote: t === 'informatica' ? '(aula informática)' : undefined,
                        });
                      }}
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      {(Object.keys(ROOM_TYPE_LABELS) as RoomType[]).map((rt) => (
                        <option key={rt} value={rt}>
                          {ROOM_TYPE_LABELS[rt]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Color Picker */}
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Color en cuadrante y PDF
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {COLOR_KEYS.map((ck) => {
                      const pal = SUBJECT_COLORS[ck];
                      const active = editingSubject.color === ck;
                      return (
                        <button
                          key={ck}
                          type="button"
                          onClick={() => setEditingSubject({ ...editingSubject, color: ck })}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] rounded-md border ${
                            active
                              ? 'border-[#005A8C] ring-2 ring-[#005A8C]/20 font-semibold'
                              : 'border-slate-200 hover:border-slate-300'
                          }`}
                          style={{ backgroundColor: pal.bg, color: pal.text }}
                        >
                          {pal.label}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Sessions & Desdoble */}
                <div className="pt-2 border-t border-slate-200 space-y-3">
                  <div className="flex flex-wrap items-center gap-5">
                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingSubject.hasDesdoble}
                        onChange={(e) =>
                          setEditingSubject({
                            ...editingSubject,
                            hasDesdoble: e.target.checked,
                            granGrupoSessions: e.target.checked ? 1 : undefined,
                            desdobladoSessions: e.target.checked ? 2 : undefined,
                            sessionsPerWeek: e.target.checked ? 3 : 2,
                          })
                        }
                        className="rounded border-slate-300 text-[#005A8C]"
                      />
                      Tiene desdoble (Gran grupo + Grupo desdoblado)
                    </label>

                    <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={editingSubject.isElective}
                        onChange={(e) =>
                          setEditingSubject({ ...editingSubject, isElective: e.target.checked })
                        }
                        className="rounded border-slate-300 text-[#005A8C]"
                      />
                      Optativa (en paralelo)
                    </label>
                  </div>

                  {editingSubject.hasDesdoble ? (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Sesiones Gran grupo / sem
                        </label>
                        <input
                          aria-label="Sesiones Gran grupo / sem"
                          type="number"
                          min={0}
                          max={4}
                          value={editingSubject.granGrupoSessions ?? 1}
                          onChange={(e) =>
                            setEditingSubject({
                              ...editingSubject,
                              granGrupoSessions: Number(e.target.value) || 0,
                            })
                          }
                          className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Sesiones Desdoblado / sem
                        </label>
                        <input
                          aria-label="Sesiones Desdoblado / sem"
                          type="number"
                          min={1}
                          max={4}
                          value={editingSubject.desdobladoSessions ?? 2}
                          onChange={(e) =>
                            setEditingSubject({
                              ...editingSubject,
                              desdobladoSessions: Number(e.target.value) || 1,
                            })
                          }
                          className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          Bloques de 2 h por semana
                        </label>
                        <input
                          aria-label="Bloques de 2 h por semana"
                          type="number"
                          min={1}
                          max={5}
                          value={editingSubject.sessionsPerWeek}
                          onChange={(e) =>
                            setEditingSubject({
                              ...editingSubject,
                              sessionsPerWeek: Number(e.target.value) || 2,
                            })
                          }
                          className="w-full px-3 py-1.5 text-xs font-mono border border-slate-300 rounded-lg"
                        />
                      </div>
                      {editingSubject.isElective && (
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            Columna/aula paralela preferida
                          </label>
                          <select
                            aria-label="Columna/aula paralela preferida"
                            value={editingSubject.preferredParallelRoomId ?? ''}
                            onChange={(e) =>
                              setEditingSubject({
                                ...editingSubject,
                                preferredParallelRoomId: e.target.value || undefined,
                              })
                            }
                            className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                          >
                            <option value="">Cualquiera disponible</option>
                            {state.rooms.map((r) => (
                              <option key={r.id} value={r.id}>
                                {r.name} ({r.building})
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>
              <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingSubject(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!editingSubject.name.trim()) return;
                    const members = [...new Set([editingSubject.professorId, ...(editingSubject.teamIds ?? [])].filter(Boolean))];
                    const replaced = replacedInSubject;
                    onUpsertSubject({
                      ...editingSubject,
                      name: editingSubject.name.trim(),
                      // Solo hay equipo con dos o más personas, o si ninguna figura como responsable.
                      teamIds: members.length > 1 || (members.length === 1 && !editingSubject.professorId) ? members : undefined,
                    }, replaced);
                    setEditingSubject(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E]"
                >
                  Guardar asignatura
                </button>
              </div>
            </div>
          </Dialog>
        )}
      </div>
    );
  }

  // ==================== SECTION: ROOMS ====================
  if (section === 'rooms') {
    return (
      <div className="space-y-4">
        <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
          <div className="relative min-w-[240px] flex-1 max-w-sm">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              aria-label="Buscar aula o edificio..."
              type="text"
              value={roomSearch}
              onChange={(e) => setRoomSearch(e.target.value)}
              placeholder="Buscar aula o edificio..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#005A8C]"
            />
          </div>

          <button
            type="button"
            onClick={() =>
              setEditingRoom({
                id: `room-${Date.now()}`,
                name: '',
                shortName: '',
                building: 'Aulario del Obelisco',
                type: 'ordinaria',
                capacity: 0,
              })
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Nueva aula
          </button>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                  <th className="px-5 py-3">Aula</th>
                  <th className="px-4 py-3">Edificio / Aulario</th>
                  <th className="px-4 py-3">Tipo</th>
                  <th className="px-4 py-3 text-right">Capacidad</th>
                  <th className="px-4 py-3 text-right">Uso S1 / S2</th>
                  <th className="px-5 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filteredRooms.map((rm) => {
                  const s1Hours = s1RoomHoursMap.get(rm.id) ?? 0;
                  const s2Hours = s2RoomHoursMap.get(rm.id) ?? 0;
                  return (
                    <tr key={rm.id} className="hover:bg-slate-50/70">
                      <td className="px-5 py-3 font-semibold text-slate-900">{rm.name}</td>
                      <td className="px-4 py-3 text-slate-600">{rm.building}</td>
                      <td className="px-4 py-3 text-slate-700">{ROOM_TYPE_LABELS[rm.type]}</td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {rm.capacity || 'Sin registrar'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-700">
                        {s1Hours} h / {s2Hours} h
                      </td>
                      <td className="px-5 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setEditingRoom(rm)}
                          className="p-1.5 text-slate-500 hover:text-[#005A8C] rounded-md"
                          aria-label="Editar aula"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {state.rooms.length > 1 && (
                          <button
                            type="button"
                            onClick={() => onDeleteRoom(rm.id)}
                            className="p-1.5 text-slate-500 hover:text-red-700 rounded-md"
                            aria-label="Eliminar aula"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Modal: Edit Room */}
        {editingRoom && (
          <Dialog onClose={() => setEditingRoom(null)} role="dialog" aria-modal="true" aria-label="Datos del aula" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
            <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-slate-900">Datos del aula</h3>
                <button
                  type="button"
                  onClick={() => setEditingRoom(null)}
                  className="p-1 text-slate-500 hover:text-slate-900"
                  aria-label="Cerrar"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">Nombre</label>
                  <input
                    aria-label="Nombre"
                    type="text"
                    value={editingRoom.name}
                    onChange={(e) =>
                      setEditingRoom({
                        ...editingRoom,
                        name: e.target.value,
                        shortName: e.target.value,
                      })
                    }
                    placeholder="Ej. AULA A14"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Edificio / Aulario
                  </label>
                  <input
                    aria-label="Edificio / Aulario"
                    type="text"
                    value={editingRoom.building}
                    onChange={(e) => setEditingRoom({ ...editingRoom, building: e.target.value })}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">Tipo</label>
                    <select
                      aria-label="Tipo"
                      value={editingRoom.type}
                      onChange={(e) =>
                        setEditingRoom({ ...editingRoom, type: e.target.value as RoomType })
                      }
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      {(Object.keys(ROOM_TYPE_LABELS) as RoomType[]).map((rt) => (
                        <option key={rt} value={rt}>
                          {ROOM_TYPE_LABELS[rt]}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Capacidad en plazas (opcional)
                    </label>
                    <input
                      aria-label="Capacidad"
                      type="number"
                      min={0}
                      max={1000}
                      placeholder="Sin registrar"
                      value={editingRoom.capacity || ''}
                      onChange={(e) =>
                        setEditingRoom({ ...editingRoom, capacity: Math.max(0, Math.trunc(Number(e.target.value))) || 0 })
                      }
                      className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingRoom(null)}
                  className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (!editingRoom.name.trim()) return;
                    onUpsertRoom({
                      ...editingRoom,
                      name: editingRoom.name.trim(),
                      shortName: editingRoom.name.trim(),
                    });
                    setEditingRoom(null);
                  }}
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E]"
                >
                  Guardar aula
                </button>
              </div>
            </div>
          </Dialog>
        )}
      </div>
    );
  }

  // ==================== SECTION: PROFESSORS & AVAILABILITY MATRIX ====================
  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      {/* Left: Professor List */}
      <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
        <div className="p-4 border-b border-slate-200 flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              aria-label="Buscar docente o departamento..."
              type="text"
              value={profSearch}
              onChange={(e) => setProfSearch(e.target.value)}
              placeholder="Buscar docente o departamento..."
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-[#005A8C]"
            />
          </div>
          <button
            type="button"
            onClick={() =>
              setEditingProf({
                id: `prof-${Date.now()}`,
                name: '',
                department: 'Educación',
                maxWeeklyHours: 12,
                availability: {},
              })
            }
            className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            Añadir
          </button>
        </div>

        <div className="divide-y divide-slate-200 max-h-[600px] overflow-y-auto">
          {state.professors.length === 0 ? (
            <div className="px-5 py-10 text-center space-y-2">
              <p className="text-xs font-semibold text-slate-800">
                Catálogo de profesorado vacío
              </p>
              <p className="text-[11px] text-slate-500 leading-relaxed">
                No se precargan nombres ficticios. Añade aquí el profesorado real de la facultad o
                impórtalo desde un archivo Excel/CSV.
              </p>
            </div>
          ) : filteredProfs.length === 0 ? (
            <div className="px-5 py-8 text-center text-xs text-slate-500">
              No hay docentes que coincidan con la búsqueda.
            </div>
          ) : (
            filteredProfs.map((prof) => {
              const isSelected = activeProf?.id === prof.id;
              const s1H = s1ProfHoursMap.get(prof.id) ?? 0;
              const s2H = s2ProfHoursMap.get(prof.id) ?? 0;
              const unavailCount = Object.values(prof.availability).filter(
                (v) => v === 'no_disponible'
              ).length;

              return (
                <button
                  key={prof.id}
                  type="button"
                  onClick={() => setSelectedProfId(prof.id)}
                  className={`w-full text-left px-4 py-3 transition-colors flex items-center justify-between gap-3 ${
                    isSelected ? 'bg-[#005A8C]/8' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <div
                      className={`text-xs font-semibold truncate ${
                        isSelected ? 'text-[#005A8C]' : 'text-slate-900'
                      }`}
                    >
                      {prof.name}
                    </div>
                    <div className="text-[11px] text-slate-600 truncate mt-0.5">
                      {prof.department}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-[11px] font-mono tabular-nums text-slate-700">
                      S1 {s1H}h · S2 {s2H}h
                    </div>
                    {unavailCount > 0 && (
                      <div className="text-[10px] text-red-700 font-medium mt-0.5">
                        {unavailCount} bloq.
                      </div>
                    )}
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>

      {/* Right: Availability Matrix & Profile */}
      <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6 space-y-5">
        {!activeProf ? (
          <div className="py-12 text-center space-y-3">
            <p className="text-sm font-medium text-slate-700">
              {state.professors.length === 0
                ? 'Todavía no hay profesorado registrado'
                : 'Selecciona un docente para gestionar su disponibilidad horaria'}
            </p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Cuando añadas docentes reales, podrás configurar su departamento, carga máxima
              semanal y matriz de franjas preferentes o no disponibles.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-base font-bold text-slate-900">{activeProf.name}</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  {activeProf.department} · Máximo{' '}
                  <span className="font-mono tabular-nums">{activeProf.maxWeeklyHours} h/sem</span>
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProf(activeProf)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                  Editar ficha
                </button>
                <button
                  type="button"
                  onClick={() => onDeleteProfessor(activeProf.id)}
                  className="p-1.5 text-slate-500 hover:text-red-700 border border-slate-200 rounded-lg hover:bg-red-50"
                  aria-label="Eliminar docente"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-xs font-bold text-slate-800">
                  Matriz de disponibilidad y preferencias horarias
                </h3>
                <span className="text-[11px] text-slate-500">
                  Haz clic en cada franja para alternar: No declarada → Disponible → Preferente → No disponible
                </span>
              </div>

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full border-collapse table-fixed min-w-[460px]">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200">
                      <th className="w-20 px-2 py-2 text-[11px] font-mono text-slate-600 border-r border-slate-200">
                        HORA
                      </th>
                      {state.config.activeDays.map((day) => (
                        <th
                          key={day}
                          className="px-2 py-2 text-[11px] font-bold text-slate-700 text-center border-r last:border-r-0 border-slate-200"
                        >
                          {DAY_LABELS[day]}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {state.config.timeSlots.map((slot) => (
                      <tr key={slot.id} className="border-b last:border-b-0 border-slate-200">
                        <td className="px-2 py-3 text-center font-mono tabular-nums text-xs font-semibold text-slate-700 bg-slate-50/50 border-r border-slate-200">
                          {slot.label}
                        </td>
                        {state.config.activeDays.map((day) => {
                          const status: AvailabilityStatus | 'no_declarada' =
                            activeProf.availability[`${day}__${slot.id}`] ?? 'no_declarada';
                          const styleMap: Record<
                            AvailabilityStatus | 'no_declarada',
                            { cls: string; label: string }
                          > = {
                            no_declarada: { cls: 'bg-slate-100 text-slate-600 hover:bg-slate-200', label: 'No declarada' },
                            disponible: {
                              cls: 'bg-white text-slate-600 hover:bg-slate-50',
                              label: 'Disponible',
                            },
                            preferente: {
                              cls: 'bg-emerald-50 text-emerald-800 font-semibold hover:bg-emerald-100/70',
                              label: 'Preferente',
                            },
                            no_disponible: {
                              cls: 'bg-red-50 text-red-800 font-semibold hover:bg-red-100/70',
                              label: 'No disponible',
                            },
                          };
                          return (
                            <td
                              key={`${day}-${slot.id}`}
                              className="p-0 border-r last:border-r-0 border-slate-200"
                            >
                              <button
                                type="button"
                                onClick={() => cycleAvailability(activeProf, day, slot.id)}
                                className={`w-full py-3.5 px-2 text-xs text-center transition-colors ${styleMap[status].cls}`}
                              >
                                {styleMap[status].label}
                              </button>
                            </td>
                          );
                        })}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Assigned Subjects for this professor */}
            <div className="pt-2 border-t border-slate-200">
              <h3 className="text-xs font-bold text-slate-800 mb-2">
                Asignaturas asignadas en la facultad
              </h3>
              {(() => {
                const subs = subjectsOfProfessor(state, activeProf.id);
                if (subs.length === 0) {
                  return (
                    <p className="text-xs text-slate-500">
                      Este docente no tiene asignaturas asignadas todavía.
                    </p>
                  );
                }
                return (
                  <>
                    <p className="text-[11px] text-slate-600 mb-1">
                      {subs.length === 1 ? '1 asignatura' : `${subs.length} asignaturas`}
                      {' · '}{subs.reduce((n, x) => n + x.sessions, 0)} clases semanales en el horario
                    </p>
                    <ul className="divide-y divide-slate-100 text-xs">
                      {subs.map(({ subject: s, inTeam, sessions, kinds }) => {
                        const crs = state.courses.find((c) => c.id === s.courseId);
                        return (
                          <li key={s.id} className="py-2 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-1 sm:gap-3">
                            <span className="font-medium text-slate-800 min-w-0 break-words">
                              {s.code && (
                                <span className="font-mono text-slate-500 mr-1.5">{s.code}</span>
                              )}
                              {s.name}
                              {!inTeam && <span className="block font-normal text-slate-600">Figura solo en sus clases, no en el equipo de la asignatura.</span>}
                            </span>
                            <span className="text-slate-600 sm:text-right sm:shrink-0">
                              {crs?.fullTitle} · <span className="font-mono">{s.semesterId}</span>
                              <span className="block">{sessions === 0 ? 'Sin clases en el horario' : `${sessions} ${sessions === 1 ? 'clase' : 'clases'}${kinds.length ? ` · ${kinds.join(', ')}` : ''}`}</span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </>
                );
              })()}
            </div>
          </>
        )}
      </div>

      {/* Modal: Edit Professor */}
      {editingProf && (
        <Dialog onClose={() => setEditingProf(null)} role="dialog" aria-modal="true" aria-label="Ficha del docente" className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/40 p-4">
          <div className="w-full max-w-md bg-white border border-slate-200 rounded-xl shadow-xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-slate-900">Ficha del docente</h3>
              <button
                type="button"
                onClick={() => setEditingProf(null)}
                className="p-1 text-slate-500 hover:text-slate-900"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="space-y-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nombre completo
                </label>
                <input
                  aria-label="Nombre completo"
                  type="text"
                  value={editingProf.name}
                  onChange={(e) => setEditingProf({ ...editingProf, name: e.target.value })}
                  placeholder="Ej. Dra. Laura Medina Pérez"
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Departamento / Área
                </label>
                <input
                  aria-label="Departamento / Área"
                  type="text"
                  value={editingProf.department}
                  onChange={(e) => setEditingProf({ ...editingProf, department: e.target.value })}
                  className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Carga máxima semanal (horas)
                </label>
                <input
                  aria-label="Carga máxima semanal (horas)"
                  type="number"
                  min={2}
                  max={24}
                  value={editingProf.maxWeeklyHours}
                  onChange={(e) =>
                    setEditingProf({
                      ...editingProf,
                      maxWeeklyHours: Number(e.target.value) || 12,
                    })
                  }
                  className="w-full px-3 py-2 text-xs font-mono border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingProf(null)}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => {
                  if (!editingProf.name.trim()) return;
                  onUpsertProfessor({ ...editingProf, name: editingProf.name.trim() });
                  setSelectedProfId(editingProf.id);
                  setEditingProf(null);
                }}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E]"
              >
                Guardar docente
              </button>
            </div>
          </div>
        </Dialog>
      )}
    </div>
  );
};
