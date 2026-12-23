import { useMemo, useRef, useState } from 'react';
import { AlertTriangle, ChevronLeft, ChevronRight, Plus, Trash2, Wand2 } from 'lucide-react';
import type { AppState, ExamCallId, ExamEntry, FacultyConfig } from '../types/schedule';
import { EXAM_CALLS, EXAM_CALL_LABEL } from '../engine/examCalendar';
import { clock, hourLabel } from '../engine/examPlan';
import { examClusters, examIssues, proposeExams, splitByGroup, subjectUnits, blockedDays, type Proposal } from '../engine/examSchedule';
import { mirrorExam, placeOf, sharedOffers } from '../engine/examShared';
import { matchRoom } from '../engine/roomMatch';

const card = 'bg-white border border-slate-200 rounded-xl p-5 space-y-3';
const field = 'block mt-1 max-w-full min-h-10 border border-slate-300 rounded-lg px-2 text-sm bg-white';
const btn = 'min-h-10 px-3 text-sm font-semibold border border-slate-300 rounded-lg hover:bg-slate-50 inline-flex items-center gap-1.5';
const primary = 'min-h-10 px-4 text-sm font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E] disabled:opacity-50 inline-flex items-center gap-1.5';
const DAYS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo'];
const dm = (iso: string) => `${iso.slice(8, 10)}/${iso.slice(5, 7)}`;
const dmy = (iso: string) => `${dm(iso)}/${iso.slice(0, 4)}`;
const mondayOf = (iso: string) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() - ((d.getUTCDay() + 6) % 7));
  return d.toISOString().slice(0, 10);
};
const addDays = (iso: string, n: number) => {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};
const HOURS = Array.from({ length: 29 }, (_, i) => 8 + i / 2); // de 8:00 a 22:00, cada media hora
/** Las horas del desplegable más la del examen, si es otra (p. ej. 9:15 en un PDF). */
const hoursWith = (list: number[], h: number) => (list.includes(h) ? list : [...list, h].sort((a, b) => a - b));
/** Aula del PDF que no es una sola aula de la aplicación («1.1, 1.2»): se conserva mientras no se elija otra. */
const KEEP_ROOM = 'keep';

interface Props {
  state: AppState;
  onUpdateConfig: (patch: Partial<FacultyConfig>) => void;
  notify: (message: string) => void;
}

type Draft = { id?: string; unitKey: string; call: ExamCallId; date: string; start: number; end: number; hasHours: boolean; roomId: string; oral: boolean; split: boolean; follow: boolean; linked: boolean };

/** Calendario de exámenes dentro de la aplicación: vista semanal, alta y edición, incidencias y propuesta automática. */
export function ExamPlanner({ state, onUpdateConfig, notify }: Props) {
  const exams = state.config.exams ?? [];
  const [degreeId, setDegreeId] = useState(state.degrees[0]?.id ?? '');
  const [call, setCall] = useState<ExamCallId>('ord1');
  const [courseId, setCourseId] = useState('');
  const [weekIdx, setWeekIdx] = useState(0);
  const [draft, setDraft] = useState<Draft | null>(null);
  const [draftError, setDraftError] = useState('');
  const [starts, setStarts] = useState('9, 12');
  const [duration, setDuration] = useState(2);
  const [gap, setGap] = useState(1);
  const [oneRoom, setOneRoom] = useState(false);
  const [separateDegrees, setSeparateDegrees] = useState(false);
  const [proposal, setProposal] = useState<Proposal | null>(null);
  const editorRef = useRef<HTMLFormElement>(null);

  const degree = state.degrees.find((d) => d.id === degreeId) ?? state.degrees[0];
  const window = state.config.examCalls?.[call];
  const offers = useMemo(() => sharedOffers(state), [state]);
  const units = useMemo(() => subjectUnits(state, degreeId), [state, degreeId]);
  const courses = state.courses.filter((c) => c.degreeId === degreeId);
  const shown = exams.filter((e) => e.degreeId === degreeId && e.call === call && (!courseId || e.courseIds.includes(courseId)));
  const allIssues = useMemo(() => examIssues(state), [state]);
  const issues = allIssues.filter((i) => i.examIds.some((id) => exams.find((e) => e.id === id)?.degreeId === degreeId && exams.find((e) => e.id === id)?.call === call));

  // Semanas que se muestran: las de la ventana de la convocatoria y, además, las de los exámenes que la desbordan.
  const weeks = useMemo(() => {
    const dates = shown.map((e) => e.date);
    const from = [window?.from, ...dates].filter(Boolean).sort()[0];
    const to = [window?.to, ...dates].filter(Boolean).sort().slice(-1)[0];
    if (!from || !to) return [] as string[];
    const out: string[] = [];
    for (let m = mondayOf(from); m <= to && out.length < 60; m = addDays(m, 7)) out.push(m);
    return out;
  }, [shown, window]);
  const wi = Math.min(weekIdx, Math.max(0, weeks.length - 1));
  const monday = weeks[wi];
  const blocked = useMemo(() => blockedDays(state), [state]);
  const issueByExam = useMemo(() => {
    const m = new Map<string, string[]>();
    for (const i of issues) for (const id of i.examIds) (m.get(id) ?? m.set(id, []).get(id)!).push(i.severity);
    return m;
  }, [issues]);

  const patchExams = (next: ExamEntry[]) => onUpdateConfig({ exams: next });
  const setWindow = (from: string, to: string) => onUpdateConfig({ examCalls: { ...(state.config.examCalls ?? {}), [call]: { from, to } } });

  const openNew = (date: string) => {
    setDraftError('');
    setDraft({ unitKey: units[0]?.key ?? '', call, date, start: 9, end: 11, hasHours: true, roomId: '', oral: false, split: true, follow: true, linked: true });
    setTimeout(() => editorRef.current?.querySelector<HTMLElement>('select,input')?.focus(), 0);
  };
  const unitOf = (e: ExamEntry) => units.find((x) => e.subjectIds.some((id) => x.subjectIds.includes(id)));
  const openEdit = (e: ExamEntry) => {
    setDraftError('');
    const u = unitOf(e);
    const room = e.roomId ?? matchRoom(state.rooms, e.room)?.id ?? (e.room ? KEEP_ROOM : '');
    setDraft({ id: e.id, unitKey: u?.key ?? '', call: e.call, date: e.date, start: e.startHour ?? 9, end: e.endHour ?? 11, hasHours: e.startHour !== undefined, roomId: room, oral: !!e.oral, split: false, follow: true, linked: true });
    setTimeout(() => editorRef.current?.querySelector<HTMLElement>('select,input')?.focus(), 0);
  };

  const save = (ev: React.FormEvent) => {
    ev.preventDefault();
    if (!draft) return;
    const u = units.find((x) => x.key === draft.unitKey);
    if (!u) return setDraftError('Elija la asignatura.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(draft.date)) return setDraftError('Indique la fecha.');
    if (draft.hasHours && draft.start >= draft.end) return setDraftError('La hora de fin debe ser posterior a la de inicio.');
    const split = draft.split && groupsOf(draft) > 1;
    const room = split ? undefined : state.rooms.find((r) => r.id === draft.roomId);
    const previous = draft.id ? exams.find((e) => e.id === draft.id) : undefined;
    const keepSubjects = !!previous && unitOf(previous)?.key === draft.unitKey;
    const entry: ExamEntry = {
      id: draft.id ?? `ex-m-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`,
      degreeId, call: draft.call, date: draft.date,
      // Si no se cambia la asignatura, se conservan las del examen (un examen del PDF puede agrupar varias).
      ...(keepSubjects && previous
        ? { subjectName: previous.subjectName, subjectIds: previous.subjectIds, courseIds: previous.courseIds }
        : { subjectName: u.label.replace(/^\d+º · /, ''), subjectIds: u.subjectIds, courseIds: u.courseIds }),
      ...(keepSubjects && previous?.groups ? { groups: previous.groups } : {}),
      ...(draft.hasHours ? { startHour: draft.start, endHour: draft.end } : previous?.hourText ? { hourText: previous.hourText } : {}),
      ...(room ? { room: room.name, roomId: room.id } : !split && draft.roomId === KEEP_ROOM && previous?.room ? { room: previous.room } : {}),
      ...(draft.oral ? { oral: true } : {}),
      ...(previous?.section ? { section: previous.section } : {}),
      source: 'manual',
    };
    const siblings = new Set(keepSubjects && draft.follow ? siblingsOf(previous).map((e) => e.id) : []);
    const twins = new Set(keepSubjects && previous && draft.linked ? twinsOf([previous, ...exams.filter((e) => siblings.has(e.id))]).map((e) => e.id) : []);
    const moved = exams.filter((e) => e.id !== draft.id).map((e) => {
      if (!siblings.has(e.id)) return e;
      const { startHour: _start, endHour: _end, hourText: _text, ...rest } = e;
      return { ...rest, call: draft.call, date: draft.date, source: 'manual' as const, ...(draft.hasHours ? { startHour: draft.start, endHour: draft.end } : e.hourText ? { hourText: e.hourText } : {}) };
    });
    // Los exámenes gemelos salen antes de repartir aulas, para que no ocupen la que van a compartir.
    const others = moved.filter((e) => !twins.has(e.id));
    const saved = split ? splitByGroup(state, entry, others) : [entry];
    const all = [...others, ...saved];
    // En las otras titulaciones que comparten la clase, el examen es el mismo: fecha, hora y aula.
    let linkedCount = 0;
    for (const e of moved) {
      if (!twins.has(e.id)) continue;
      const host = all.find((x) => offers.sameExam({ ...e, call: x.call }, x) && (saved.includes(x) || siblings.has(x.id)));
      const { startHour: _s, endHour: _e, hourText: _t, room: _r, roomId: _i, oral: _o, ...rest } = e;
      all.push(host ? { ...rest, call: host.call, ...placeOf(host), source: 'manual' as const } : e);
      if (host) linkedCount++;
    }
    if (!previous && draft.linked) for (const e of saved) { const m = mirrorExam(state, e, all, offers); all.push(...m); linkedCount += m.length; }
    patchExams(all);
    const noRoom = split ? saved.filter((e) => !e.room).length : 0;
    notify(split ? `${saved.length} exámenes, uno por grupo${noRoom ? `; ${noRoom} sin aula libre` : ''}.` : draft.id ? (siblings.size ? `Examen actualizado en ${siblings.size + 1} grupos.` : 'Examen actualizado.') : 'Examen añadido.');
    if (draft.call !== call) setCall(draft.call);
    if (linkedCount) notify(`${draft.id ? 'Guardado' : 'Añadido'}, también en ${linkedDegrees.join(' y ')}.`);
    setDraft(null);
  };
  const remove = (id: string) => { patchExams(exams.filter((e) => e.id !== id)); setDraft(null); notify('Examen eliminado.'); };

  const propose = () => {
    const hours = starts.split(/[ ,;]+/).map(Number).filter((n) => Number.isInteger(n) && n >= 8 && n <= 20);
    setProposal(proposeExams(state, { degreeId, call, starts: hours.length ? hours : [9], duration, minGapDays: gap, oneRoom, separateDegrees }));
  };
  const applyProposal = () => {
    if (!proposal?.entries.length) return;
    patchExams([...exams, ...proposal.entries]);
    notify(`${proposal.entries.length} exámenes propuestos añadidos (borrador).`);
    setProposal(null);
  };

  const courseLabel = (ids: string[]) => ids.map((id) => state.courses.find((c) => c.id === id)).filter((c) => !!c).map((c) => `${c.yearNumber}.º${c.groupCode ? ` ${c.groupCode}` : ''}`).join(', ');
  const dayExams = (iso: string) => shown.filter((e) => e.date === iso).sort((a, b) => (a.startHour ?? 99) - (b.startHour ?? 99) || a.subjectName.localeCompare(b.subjectName, 'es') || courseLabel(a.courseIds).localeCompare(courseLabel(b.courseIds), 'es'));
  // El fin de semana solo aparece si tiene algún examen: así no queda oculto un examen mal fechado.
  const visibleDays = monday && dayExams(addDays(monday, 6)).length ? 7 : monday && dayExams(addDays(monday, 5)).length ? 6 : 5;
  const outsideWeeks = shown.filter((e) => monday && (e.date < monday || e.date > addDays(monday, 6)));
  const selectedUnit = units.find((u) => u.key === draft?.unitKey);
  /** Los demás grupos del mismo examen: misma asignatura, convocatoria, fecha y hora. */
  function siblingsOf(e: ExamEntry | undefined): ExamEntry[] {
    const key = e && unitOf(e)?.key;
    return e && key ? exams.filter((x) => x.id !== e.id && x.degreeId === e.degreeId && x.call === e.call && x.date === e.date && x.startHour === e.startHour && unitOf(x)?.key === key) : [];
  }
  /** Cuántos exámenes saldrían al separar por grupos lo que se está editando. */
  function groupsOf(d: Draft): number {
    const own = exams.find((e) => e.id === d.id);
    const ids = own && unitOf(own)?.key === d.unitKey ? own.subjectIds : units.find((u) => u.key === d.unitKey)?.subjectIds ?? [];
    return examClusters(state.subjects.filter((s) => ids.includes(s.id))).length;
  }
  /** El mismo examen en las titulaciones que comparten la clase: solo si hoy coincide en convocatoria, fecha y hora. */
  function twinsOf(list: ExamEntry[]): ExamEntry[] {
    return exams.filter((x) => list.some((e) => offers.sameExam(e, x) && e.date === x.date && e.startHour === x.startHour));
  }
  const edited = draft?.id ? exams.find((e) => e.id === draft.id) : undefined;
  const keepsSubject = !!edited && unitOf(edited)?.key === draft?.unitKey;
  const draftGroups = draft ? groupsOf(draft) : 0;
  const draftSiblings = keepsSubject ? siblingsOf(edited).length : 0;
  const draftCourses = keepsSubject ? edited.courseIds : selectedUnit?.courseIds ?? [];
  const degreeNames = (ids: string[]) => [...new Set(ids)].map((id) => state.degrees.find((d) => d.id === id)?.shortName ?? id);
  const linkedDegrees = !draft ? [] : edited
    ? (keepsSubject ? degreeNames(twinsOf([edited, ...(draft.follow ? siblingsOf(edited) : [])]).map((e) => e.degreeId)) : [])
    : degreeNames(offers.partners(selectedUnit?.subjectIds ?? [], degreeId).filter((s) => !exams.some((e) => e.call === draft.call && e.subjectIds.includes(s.id))).map((s) => s.degreeId));
  const degreeShares = useMemo(() => offers.partners(state.subjects.filter((s) => s.degreeId === degreeId).map((s) => s.id), degreeId).length > 0, [offers, state.subjects, degreeId]);
  const proposedSubjects = new Set(proposal?.entries.map((e) => `${e.date}|${e.startHour}|${e.subjectName}`)).size;

  return (
    <section className={card} aria-labelledby="exam-planner-title">
      <h3 id="exam-planner-title" className="font-bold text-slate-900">Calendario de exámenes</h3>
      <p className="text-sm text-slate-600">Cree y mueva los exámenes como en el horario de clases. Cada cambio se puede deshacer. Lo que genera la aplicación es un borrador: revíselo antes de publicarlo.</p>

      <div className="flex flex-wrap items-end gap-3">
        <label className="text-sm font-medium text-slate-700">Titulación
          <select className={field} value={degreeId} onChange={(e) => { setDegreeId(e.target.value); setCourseId(''); setDraft(null); setProposal(null); }}>
            {state.degrees.map((d) => <option key={d.id} value={d.id}>{d.shortName}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">Convocatoria
          <select className={field} value={call} onChange={(e) => { setCall(e.target.value as ExamCallId); setWeekIdx(0); setProposal(null); }}>
            {EXAM_CALLS.map((c) => <option key={c} value={c}>{EXAM_CALL_LABEL[c]}</option>)}
          </select>
        </label>
        <label className="min-w-0 max-w-full text-sm font-medium text-slate-700">Curso o grupo
          <select className={`${field} sm:max-w-xs`} value={courseId} onChange={(e) => setCourseId(e.target.value)}>
            <option value="">Todos</option>
            {courses.map((c) => <option key={c.id} value={c.id}>{c.fullTitle}</option>)}
          </select>
        </label>
        <label className="text-sm font-medium text-slate-700">Desde
          <input type="date" className={field} value={window?.from ?? ''} onChange={(e) => e.target.value && setWindow(e.target.value, window?.to && window.to >= e.target.value ? window.to : e.target.value)} />
        </label>
        <label className="text-sm font-medium text-slate-700">Hasta
          <input type="date" className={field} value={window?.to ?? ''} min={window?.from} onChange={(e) => e.target.value && setWindow(window?.from && window.from <= e.target.value ? window.from : e.target.value, e.target.value)} />
        </label>
      </div>

      {!window && shown.length === 0 && <p className="text-sm text-amber-900">Indique las fechas de la convocatoria (o importe un PDF) para ver el calendario por semanas.</p>}

      {monday && (
        <div>
          <div className="flex items-center gap-2 mb-2">
            <button type="button" className={btn} onClick={() => setWeekIdx(Math.max(0, wi - 1))} disabled={wi === 0} aria-label="Semana anterior"><ChevronLeft className="w-4 h-4" aria-hidden="true" /></button>
            <p className="text-sm font-semibold text-slate-800" aria-live="polite">Semana del {dmy(monday)} al {dmy(addDays(monday, visibleDays - 1))} ({wi + 1} de {weeks.length})</p>
            <button type="button" className={btn} onClick={() => setWeekIdx(Math.min(weeks.length - 1, wi + 1))} disabled={wi >= weeks.length - 1} aria-label="Semana siguiente"><ChevronRight className="w-4 h-4" aria-hidden="true" /></button>
          </div>
          <ol className={`grid grid-cols-1 gap-2 list-none p-0 m-0 ${visibleDays === 7 ? 'md:grid-cols-7' : visibleDays === 6 ? 'md:grid-cols-6' : 'md:grid-cols-5'}`}>
            {DAYS.slice(0, visibleDays).map((name, i) => {
              const iso = addDays(monday, i);
              const list = dayExams(iso);
              const off = blocked.has(iso);
              const out = window && (iso < window.from || iso > window.to);
              return (
                <li key={iso} className={`border rounded-lg p-2 min-h-24 ${off ? 'bg-slate-100 border-slate-200' : 'border-slate-200'}`}>
                  <div className="flex items-center justify-between gap-1">
                    <h4 className="text-xs font-bold text-slate-700 capitalize">{name} {dm(iso)}</h4>
                    <button type="button" className="min-h-8 min-w-8 inline-flex items-center justify-center rounded border border-slate-300 hover:bg-slate-50" onClick={() => openNew(iso)} aria-label={`Añadir un examen el ${name} ${dm(iso)}`}><Plus className="w-4 h-4" aria-hidden="true" /></button>
                  </div>
                  {(off || out) && <p className="text-[11px] text-slate-600">{off ? 'Día sin clase' : 'Fuera de la convocatoria'}</p>}
                  <ul className="mt-1 space-y-1 list-none p-0">
                    {list.map((e) => {
                      const sev = issueByExam.get(e.id);
                      return (
                        <li key={e.id}>
                          <button type="button" onClick={() => openEdit(e)} aria-label={`Editar ${e.subjectName}, ${courseLabel(e.courseIds)}, ${hourLabel(e)}${sev ? ', con incidencias' : ''}`}
                            className={`w-full text-left rounded border px-2 py-1 text-xs break-words hover:bg-slate-50 ${sev?.includes('error') ? 'border-red-400 bg-red-50' : sev ? 'border-amber-400 bg-amber-50' : 'border-slate-300 bg-white'}`}>
                            <span className="block font-semibold text-slate-900">{e.subjectName}</span>
                            <span className="block text-slate-700">{courseLabel(e.courseIds)} · {hourLabel(e)}{e.oral ? ' · oral' : ''}{e.room ? ` · ${e.room}` : ''}</span>
                            {sev && <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-800"><AlertTriangle className="w-3 h-3" aria-hidden="true" />{sev.includes('error') ? 'Conflicto' : 'Aviso'}</span>}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </li>
              );
            })}
          </ol>
          {outsideWeeks.length > 0 && <p className="text-xs text-slate-600 mt-2">En total, {shown.length} {shown.length === 1 ? 'examen' : 'exámenes'} en esta convocatoria; {outsideWeeks.length} {outsideWeeks.length === 1 ? 'cae' : 'caen'} en otras semanas.</p>}
        </div>
      )}

      {draft && (
        <form ref={editorRef} onSubmit={save} className="border border-slate-300 rounded-lg p-4 space-y-3 bg-slate-50" aria-label={draft.id ? 'Editar examen' : 'Nuevo examen'}>
          <h4 className="font-bold text-slate-900">{draft.id ? 'Editar examen' : 'Nuevo examen'}</h4>
          <div className="flex flex-wrap items-end gap-3">
            <label className="min-w-0 max-w-full text-sm font-medium text-slate-700">Asignatura
              <select className={`${field} sm:max-w-sm`} value={draft.unitKey} onChange={(e) => setDraft({ ...draft, unitKey: e.target.value })}>
                {units.map((u) => <option key={u.key} value={u.key}>{u.label}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">Convocatoria
              <select className={field} value={draft.call} onChange={(e) => setDraft({ ...draft, call: e.target.value as ExamCallId })}>
                {EXAM_CALLS.map((c) => <option key={c} value={c}>{EXAM_CALL_LABEL[c]}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">Fecha
              <input type="date" className={field} value={draft.date} onChange={(e) => setDraft({ ...draft, date: e.target.value })} />
            </label>
            <label className="text-sm font-medium text-slate-700 inline-flex items-center gap-2 min-h-10">
              <input type="checkbox" checked={!draft.hasHours} onChange={(e) => setDraft({ ...draft, hasHours: !e.target.checked })} /> Hora por confirmar
            </label>
            <label className="text-sm font-medium text-slate-700">Inicio
              <select className={field} disabled={!draft.hasHours} value={draft.start} onChange={(e) => setDraft({ ...draft, start: Number(e.target.value) })}>
                {hoursWith(HOURS.slice(0, -1), draft.start).map((h) => <option key={h} value={h}>{clock(h)}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700">Fin
              <select className={field} disabled={!draft.hasHours} value={draft.end} onChange={(e) => setDraft({ ...draft, end: Number(e.target.value) })}>
                {hoursWith(HOURS.slice(1), draft.end).map((h) => <option key={h} value={h}>{clock(h)}</option>)}
              </select>
            </label>
            <label className="min-w-0 max-w-full text-sm font-medium text-slate-700">Aula
              <select className={`${field} sm:max-w-xs`} disabled={draft.split && draftGroups > 1} value={draft.split && draftGroups > 1 ? '' : draft.roomId} onChange={(e) => setDraft({ ...draft, roomId: e.target.value })}>
                <option value="">{draft.split && draftGroups > 1 ? 'Una por grupo' : 'Sin aula'}</option>
                {edited?.room && !edited.roomId && !matchRoom(state.rooms, edited.room) && <option value={KEEP_ROOM}>{edited.room} (del PDF)</option>}
                {state.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </label>
            <label className="text-sm font-medium text-slate-700 inline-flex items-center gap-2 min-h-10">
              <input type="checkbox" checked={draft.oral} onChange={(e) => setDraft({ ...draft, oral: e.target.checked })} /> Examen oral
            </label>
          </div>
          {draftGroups > 1 && (
            <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
              <input type="checkbox" checked={draft.split} onChange={(e) => setDraft({ ...draft, split: e.target.checked })} /> Un aula para cada uno de los {draftGroups} grupos (la habitual, si está libre)
            </label>
          )}
          {draftSiblings > 0 && (
            <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
              <input type="checkbox" checked={draft.follow} onChange={(e) => setDraft({ ...draft, follow: e.target.checked })} /> Cambiar también la fecha, la hora y la convocatoria {draftSiblings === 1 ? 'del otro grupo' : `de los otros ${draftSiblings} grupos`}
            </label>
          )}
          {linkedDegrees.length > 0 && (
            <label className="text-sm font-medium text-slate-700 flex items-center gap-2">
              <input type="checkbox" checked={draft.linked} onChange={(e) => setDraft({ ...draft, linked: e.target.checked })} /> {draft.id ? 'Mantener el mismo examen en' : 'Añadirlo también en'} {linkedDegrees.join(' y ')}, que comparte la clase
            </label>
          )}
          {draftCourses.length > 0 && <p className="text-xs text-slate-600">{draftCourses.length === 1 ? 'Grupo' : 'Grupos'}: {courseLabel(draftCourses)}.</p>}
          {draft.id && (() => { const pv = exams.find((e) => e.id === draft.id); return pv && pv.subjectIds.length > (selectedUnit?.subjectIds.length ?? 0) && selectedUnit?.key === draft.unitKey ? <p className="text-xs text-slate-600">Este examen agrupa más asignaturas; se mantienen todas mientras no cambie la asignatura.</p> : null; })()}
          {draftError && <p role="alert" className="text-sm text-red-700">{draftError}</p>}
          <div className="flex flex-wrap gap-2">
            <button type="submit" className={primary}>{draft.id ? 'Guardar cambios' : 'Añadir examen'}</button>
            <button type="button" className={btn} onClick={() => setDraft(null)}>Cancelar</button>
            {draft.id && <button type="button" className={`${btn} text-red-800`} onClick={() => remove(draft.id!)}><Trash2 className="w-4 h-4" aria-hidden="true" /> Eliminar</button>}
          </div>
        </form>
      )}

      <div>
        <h4 className="font-bold text-slate-900 text-sm">Incidencias de esta convocatoria ({issues.length})</h4>
        {issues.length === 0 ? <p className="text-sm text-slate-700">Sin incidencias.</p> : (
          <ul className="mt-1 space-y-1 list-none p-0 max-h-60 overflow-auto" role="list">
            {issues.slice(0, 80).map((i) => (
              <li key={i.id} className="text-sm flex items-start gap-2">
                <span className={`shrink-0 text-xs font-bold px-1.5 py-0.5 rounded ${i.severity === 'error' ? 'bg-red-100 text-red-900' : 'bg-amber-100 text-amber-900'}`}>{i.severity === 'error' ? 'Conflicto' : 'Aviso'}</span>
                <span className="text-slate-800">{i.message}</span>
              </li>
            ))}
            {issues.length > 80 && <li className="text-xs text-slate-600">Y {issues.length - 80} más.</li>}
          </ul>
        )}
      </div>

      <details className="border border-slate-200 rounded-lg p-3">
        <summary className="cursor-pointer font-semibold text-sm text-slate-900 inline-flex items-center gap-1.5"><Wand2 className="w-4 h-4" aria-hidden="true" /> Proponer fechas automáticamente</summary>
        <div className="mt-3 space-y-3">
          <p className="text-sm text-slate-600">Reparte las asignaturas de {degree?.shortName} que aún no tienen examen en esta convocatoria, con huecos entre exámenes del mismo curso y sin repetir aula a la misma hora. Es una propuesta orientativa: no conoce aforos ni matrículas.</p>
          <div className="flex flex-wrap items-end gap-3">
            <label className="text-sm font-medium text-slate-700">Horas de inicio
              <input className={`${field} w-32`} value={starts} onChange={(e) => setStarts(e.target.value)} inputMode="numeric" aria-describedby="starts-help" />
            </label>
            <label className="text-sm font-medium text-slate-700">Duración (horas)
              <select className={field} value={duration} onChange={(e) => setDuration(Number(e.target.value))}>{[1, 2, 3, 4].map((n) => <option key={n} value={n}>{n}</option>)}</select>
            </label>
            <label className="text-sm font-medium text-slate-700">Días libres entre exámenes de un curso
              <select className={field} value={gap} onChange={(e) => setGap(Number(e.target.value))}>{[0, 1, 2, 3].map((n) => <option key={n} value={n}>{n}</option>)}</select>
            </label>
            <label className="text-sm font-medium text-slate-700">Aulas
              <select className={field} value={oneRoom ? 'one' : 'group'} onChange={(e) => setOneRoom(e.target.value === 'one')}>
                <option value="group">Una por grupo</option>
                <option value="one">Una por asignatura</option>
              </select>
            </label>
            {degreeShares && (
              <label className="min-w-0 max-w-full text-sm font-medium text-slate-700">Clases compartidas con otra titulación
                <select className={field} value={separateDegrees ? 'own' : 'same'} onChange={(e) => setSeparateDegrees(e.target.value === 'own')}>
                  <option value="same">El mismo examen</option>
                  <option value="own">Examen aparte</option>
                </select>
              </label>
            )}
            <button type="button" className={btn} onClick={propose}>Calcular propuesta</button>
          </div>
          <p id="starts-help" className="text-xs text-slate-600">Horas separadas por comas, entre 8 y 20 (por ejemplo, 9, 12, 16).</p>
          {proposal && (
            <div className="space-y-2" aria-live="polite">
              <p className="text-sm font-semibold text-slate-900">{proposal.entries.length === 1 ? '1 examen propuesto' : `${proposal.entries.length} exámenes propuestos`}{proposedSubjects < proposal.entries.length ? ` de ${proposedSubjects} asignaturas, uno por grupo` : ''}{proposal.unplaced.length ? `, ${proposal.unplaced.length} sin colocar` : ''}.</p>
              {proposal.notes.map((n, k) => <p key={k} className="text-xs text-slate-700">{n}</p>)}
              {proposal.entries.length > 0 && (
                <ul className="text-xs text-slate-800 list-none p-0 max-h-48 overflow-auto space-y-0.5">
                  {[...proposal.entries].sort((a, b) => a.date.localeCompare(b.date) || (a.startHour ?? 0) - (b.startHour ?? 0)).map((e) => (
                    <li key={e.id}>{dmy(e.date)} · {hourLabel(e)} · {e.subjectName} · {courseLabel(e.courseIds)} · {e.room}</li>
                  ))}
                </ul>
              )}
              {proposal.unplaced.map((u, k) => <p key={k} className="text-xs text-red-800">{u.name}: {u.reason}</p>)}
              <button type="button" className={primary} onClick={applyProposal} disabled={!proposal.entries.length}>Añadir {proposal.entries.length} exámenes al calendario</button>
            </div>
          )}
        </div>
      </details>
    </section>
  );
}
