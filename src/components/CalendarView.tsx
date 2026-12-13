import { useMemo, useState } from 'react';
import { CalendarPlus, RefreshCw, Trash2 } from 'lucide-react';
import type { AppState, FacultyConfig, SemesterId } from '../types/schedule';
import {
  TEACHING_WEEKS, MONTHS, baseYearOf, datedNotes, fitsAllWeeks, formatRange, fromIso, outdatedDates,
  parseSpanishDateRange, semesterCalendar, toIso, dateTexts, type SemesterCalendar,
} from '../engine/teachingDates';
import { buildIcsCalendarContent } from '../utils/excelCsv';

const DAY = 86400000;
const input = 'px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg';
const card = 'bg-white border border-slate-200 rounded-xl p-5 space-y-3';
const shortDate = (iso: string) => {
  const d = fromIso(iso);
  return d ? `${d.getUTCDate()} de ${MONTHS[d.getUTCMonth()]} de ${d.getUTCFullYear()}` : iso;
};

/** Devuelve el texto del intervalo si las fechas son válidas para ese semestre; si no, el motivo. */
export function semesterRangeText(year: string, semester: SemesterId, from: string, to: string): { text: string } | { error: string } {
  const base = baseYearOf(year), a = fromIso(from), b = fromIso(to);
  if (base === null) return { error: 'El curso académico debe tener el formato 2030-2031.' };
  if (!a || !b) return { error: 'Indique la fecha de inicio y la de fin.' };
  if (a >= b) return { error: 'El fin debe ser posterior al inicio.' };
  if ([a, b].some((d) => d.getUTCDay() === 0 || d.getUTCDay() === 6)) return { error: 'El inicio y el fin deben ser días de lunes a viernes.' };
  const text = formatRange(a, b);
  const read = parseSpanishDateRange(text, base, semester);
  if (!read || toIso(read.start) !== from || toIso(read.end) !== to) {
    return { error: semester === 'S1' ? `El primer semestre va de agosto de ${base} a julio de ${base + 1}.` : `El segundo semestre pertenece a ${base + 1}.` };
  }
  return { text };
}

function Month({ year, month, cal, labels }: { year: number; month: number; cal: SemesterCalendar; labels: Map<number, string> }) {
  const first = Date.UTC(year, month, 1), last = Date.UTC(year, month + 1, 0);
  const dow = new Date(first).getUTCDay();
  const rows: number[] = [];
  // Solo las filas con algún día de lunes a viernes dentro del mes.
  for (let t = first + (dow === 0 ? -6 : 1 - dow) * DAY; t <= last; t += 7 * DAY) if (t + 4 * DAY >= first) rows.push(t);
  let week = 0;
  const numbers = new Map<number, number>();
  for (let t = cal.week1Monday.getTime(); t <= cal.end.getTime(); t += 7 * DAY) if (!cal.isFullHolidayWeek(t)) numbers.set(t, ++week);
  return (
    <table className="w-full text-xs text-center tabular-nums border-collapse">
      <caption className="font-bold text-slate-900 text-sm pb-1 capitalize">{MONTHS[month]} {year}</caption>
      <thead>
        <tr className="text-slate-600">
          <th scope="col" className="font-semibold"><abbr title="Semana lectiva" className="no-underline">Sem.</abbr></th>
          {['L', 'M', 'X', 'J', 'V'].map((d) => <th scope="col" key={d} className="font-semibold">{d}</th>)}
        </tr>
      </thead>
      <tbody>
        {rows.map((monday) => {
          const n = numbers.get(monday);
          return (
            <tr key={monday}>
              <th scope="row" className="font-semibold text-[#005A8C]">{n && n <= TEACHING_WEEKS ? n : '·'}</th>
              {[0, 1, 2, 3, 4].map((i) => {
                const t = monday + i * DAY, date = new Date(t);
                if (date.getUTCMonth() !== month) return <td key={i} />;
                const holiday = cal.holidays.has(t), outside = t < cal.start.getTime() || t > cal.end.getTime();
                return (
                  <td key={i} title={holiday ? labels.get(t) : outside ? 'Fuera del semestre' : undefined}
                    className={`py-1 border border-slate-100 ${holiday ? 'bg-amber-100 text-amber-900 font-bold' : outside ? 'bg-slate-50 text-slate-600 italic' : 'text-slate-900'}`}>
                    {date.getUTCDate()}
                    {holiday && <><span aria-hidden="true">*</span><span className="sr-only"> festivo</span></>}
                    {outside && <span className="sr-only"> fuera del semestre</span>}
                  </td>
                );
              })}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

interface Props {
  state: AppState;
  semester: SemesterId;
  onSemester: (s: SemesterId) => void;
  onUpdateConfig: (patch: Partial<FacultyConfig>) => void;
  onUpdateDates: () => void;
  onNewCourse: () => void;
  notify: (message: string) => void;
}

export function CalendarView({ state, semester, onSemester, onUpdateConfig, onUpdateDates, onNewCourse, notify }: Props) {
  const cal = useMemo(() => semesterCalendar(state, semester), [state, semester]);
  const base = baseYearOf(state.config.academicYear);
  const holidays = (state.config.nonTeachingPeriods ?? []).filter((p) => p.semesterId === semester);
  const [from, setFrom] = useState(cal ? toIso(cal.start) : '');
  const [to, setTo] = useState(cal ? toIso(cal.end) : '');
  const [label, setLabel] = useState('');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const [error, setError] = useState('');
  const outdated = useMemo(() => outdatedDates(state), [state]);
  const total = useMemo(() => dateTexts(state).length, [state]);
  const notes = useMemo(() => datedNotes(state), [state]);
  const problems = useMemo(() => {
    const out: string[] = [];
    for (const s of ['S1', 'S2'] as const) for (const course of state.courses) {
      try { buildIcsCalendarContent(state, s, { type: 'course', id: course.id }); }
      catch (e) {
        const message = e instanceof Error ? e.message : String(e);
        const id = /Sesión sin fecha en intervalo lectivo: (\S+)/.exec(message)?.[1];
        const session = state.sessions.find((x) => x.id === id);
        const subject = state.subjects.find((x) => x.id === session?.subjectId)?.name;
        out.push(`${course.fullTitle} (${s === 'S1' ? '1.er' : '2.º'} semestre): ${session ? `${subject ?? 'una clase'} del ${session.day.toLowerCase()} no tiene ningún día lectivo en sus semanas.` : message}`);
      }
    }
    return out;
  }, [state]);

  const labels = new Map<number, string>();
  for (const p of holidays) {
    const a = fromIso(p.startDate), b = fromIso(p.endDate);
    if (a && b) for (let t = a.getTime(); t <= b.getTime(); t += DAY) labels.set(t, p.label);
  }
  const months: { year: number; month: number }[] = [];
  if (cal) for (let d = new Date(Date.UTC(cal.start.getUTCFullYear(), cal.start.getUTCMonth(), 1)); d <= cal.end; d = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1))) {
    months.push({ year: d.getUTCFullYear(), month: d.getUTCMonth() });
  }

  const saveRange = () => {
    const result = semesterRangeText(state.config.academicYear, semester, from, to);
    if ('error' in result) return setError(result.error);
    setError('');
    const semesters = state.config.semesters;
    onUpdateConfig({ semesters: { ...semesters, [semester]: { ...semesters[semester], dateRange: result.text } } });
    notify('Fechas del semestre guardadas.');
  };
  const addHoliday = () => {
    const last = end || start;
    if (!label.trim() || !fromIso(start) || !fromIso(last) || last < start) return setError('Indique el nombre y las fechas del festivo.');
    if (!cal || fromIso(last)!.getTime() < cal.week1Monday.getTime() || fromIso(start)! > cal.end) return setError('El festivo queda fuera de este semestre.');
    setError('');
    onUpdateConfig({
      nonTeachingPeriods: [...(state.config.nonTeachingPeriods ?? []), { id: `ntp-${crypto.randomUUID()}`, semesterId: semester, label: label.trim(), startDate: start, endDate: last }]
        .sort((a, b) => a.startDate.localeCompare(b.startDate)),
    });
    setLabel(''); setStart(''); setEnd('');
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <section className={card}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-lg font-bold text-slate-900">Curso {state.config.academicYear || 'sin definir'}</h2>
          <div className="flex flex-wrap items-center gap-2">
            <div role="group" aria-label="Semestre" className="inline-flex p-1 bg-slate-100 rounded-lg">
              {(['S1', 'S2'] as const).map((id) => (
                <button key={id} type="button" aria-pressed={semester === id} onClick={() => onSemester(id)}
                  className={`min-h-10 px-3 rounded-md text-sm font-medium ${semester === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>
                  {id === 'S1' ? '1.er semestre' : '2.º semestre'}
                </button>
              ))}
            </div>
            <button type="button" onClick={onNewCourse} className="min-h-10 inline-flex items-center gap-1.5 px-3 text-sm font-semibold border border-slate-300 rounded-lg hover:bg-slate-50">
              <CalendarPlus className="w-4 h-4" aria-hidden="true" /> Preparar un curso nuevo
            </button>
          </div>
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-medium text-slate-700">Inicio<input type="date" className={`${input} block mt-1`} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="text-sm font-medium text-slate-700">Fin<input type="date" className={`${input} block mt-1`} value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <button type="button" onClick={saveRange} className="min-h-10 px-4 text-sm font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E]">Guardar fechas</button>
        </div>
        {!cal && <p className="text-sm text-amber-900">Las fechas de este semestre no se pueden leer. Indíquelas y guárdelas.</p>}
        {cal && !fitsAllWeeks(cal) && <p role="alert" className="text-sm text-red-700">Entre el inicio y el fin no caben las {TEACHING_WEEKS} semanas lectivas: revise las fechas y los festivos.</p>}
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
      </section>

      <section className={card} aria-labelledby="holidays-title">
        <h3 id="holidays-title" className="font-bold text-slate-900">Festivos y días sin clase</h3>
        <p className="text-sm text-slate-600">Cópielos del calendario académico oficial de cada año. Una semana entera sin clase no cuenta como semana lectiva.</p>
        {holidays.length === 0 ? <p className="text-sm text-amber-900">No hay festivos en este semestre.</p> : (
          <ul className="divide-y divide-slate-100">
            {holidays.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span><strong>{p.label}</strong>: {shortDate(p.startDate)}{p.endDate !== p.startDate && ` a ${shortDate(p.endDate)}`}</span>
                <button type="button" aria-label={`Quitar ${p.label}`} className="min-h-9 min-w-9 inline-flex items-center justify-center text-slate-600 hover:text-red-700"
                  onClick={() => onUpdateConfig({ nonTeachingPeriods: (state.config.nonTeachingPeriods ?? []).filter((x) => x.id !== p.id) })}>
                  <Trash2 className="w-4 h-4" aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <div className="flex flex-wrap items-end gap-3">
          <label className="text-sm font-medium text-slate-700">Nombre<input className={`${input} block mt-1`} value={label} onChange={(e) => setLabel(e.target.value)} /></label>
          <label className="text-sm font-medium text-slate-700">Desde<input type="date" className={`${input} block mt-1`} value={start} onChange={(e) => setStart(e.target.value)} /></label>
          <label className="text-sm font-medium text-slate-700">Hasta (opcional)<input type="date" className={`${input} block mt-1`} value={end} onChange={(e) => setEnd(e.target.value)} /></label>
          <button type="button" onClick={addHoliday} className="min-h-10 px-4 text-sm font-semibold border border-slate-300 rounded-lg hover:bg-slate-50">Añadir festivo</button>
        </div>
      </section>

      <section className={card} aria-labelledby="sync-title">
        <h3 id="sync-title" className="font-bold text-slate-900">Fechas de los periodos</h3>
        {outdated.length === 0 ? (
          <p className="text-sm text-emerald-800">{base === null ? 'No se pueden comprobar.' : `Las ${total} fechas de periodos coinciden con el calendario o no se pueden comprobar.`}</p>
        ) : (
          <>
            <p className="text-sm text-amber-900">{outdated.length} de {total} no coinciden con el calendario.</p>
            <details className="text-sm">
              <summary className="cursor-pointer min-h-6 font-semibold">Ver los cambios antes de aplicarlos</summary>
              <ul className="mt-2 space-y-1">
                {outdated.map((o) => (
                  <li key={`${o.courseId}${o.semester}${o.periodId}`}>
                    <strong>{state.courses.find((c) => c.id === o.courseId)?.fullTitle}</strong> (semanas {o.weeks[0]}-{o.weeks[1]}): {o.text} → {o.next}
                  </li>
                ))}
              </ul>
            </details>
            <button type="button" onClick={() => { onUpdateDates(); notify('Fechas de periodos actualizadas. Puede deshacerlo.'); }}
              className="min-h-10 inline-flex items-center gap-1.5 px-4 text-sm font-semibold text-white bg-[#005A8C] rounded-lg hover:bg-[#00466E]">
              <RefreshCw className="w-4 h-4" aria-hidden="true" /> Actualizar fechas
            </button>
          </>
        )}
        {problems.length > 0 && (
          <div role="alert" className="text-sm text-red-700">
            <p className="font-semibold">La exportación a calendario fallará en estos casos:</p>
            <ul className="list-disc pl-5">{problems.map((p) => <li key={p}>{p}</li>)}</ul>
          </div>
        )}
        {notes.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer min-h-6 font-semibold">{notes.length} notas con fechas que hay que revisar a mano en «Titulaciones y cursos»</summary>
            <ul className="mt-2 space-y-2">{notes.map((n) => <li key={n.text}><strong>{n.where}</strong>: {n.text}</li>)}</ul>
          </details>
        )}
      </section>

      {cal && (
        <section className={card} aria-labelledby="months-title">
          <h3 id="months-title" className="font-bold text-slate-900">Vista por meses</h3>
          <p className="text-sm text-slate-600">«Sem.» es la semana lectiva. El asterisco marca un festivo; la cursiva, un día fuera del semestre.</p>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {months.map((m) => <div key={`${m.year}-${m.month}`}><Month {...m} cal={cal} labels={labels} /></div>)}
          </div>
          <p className="text-sm text-slate-600">Para llevarlo a Google Calendar u Outlook, descargue el archivo .ics en «Excel y respaldo».</p>
        </section>
      )}
    </div>
  );
}
