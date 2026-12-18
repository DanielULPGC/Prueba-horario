import { useMemo, useState } from 'react';
import { validateScheduleIndependently } from '../engine/independentValidator';
import { BarChart3, CalendarClock, CalendarPlus, CalendarRange, CalendarDays, ChevronRight, Download, FileSpreadsheet, FileText, History, Sparkles, type LucideIcon, Upload } from 'lucide-react';
import type { AppState, SemesterId } from '../types/schedule';
import { CourseSelect } from './CourseSelect';
import { BrandLogo } from './BrandLogo';
import { courseMoment, nextHoliday, todayUtc } from '../engine/teachingDates';

export type HomeTarget = 'conflicts' | 'data' | 'incidents' | 'reservations' | 'calendar' | 'pdf' | 'versions' | 'indicators' | 'professors' | 'pending';

interface Props {
  state: AppState;
  semester: SemesterId;
  onSemester: (semester: SemesterId) => void;
  errors: number;
  onOpenGroup: (courseId: string) => void;
  onNavigate: (target: HomeTarget) => void;
  onGenerate: () => void;
  onBackup: () => void;
  onNewCourse: () => void;
  pending: number;
}

function Task({ icon: Icon, title, text, onClick }: { icon: LucideIcon; title: string; text: string; onClick: () => void }) {
  return (
    <li>
      <button type="button" onClick={onClick} className="group w-full flex items-center gap-3 px-4 py-3 min-h-16 text-left hover:bg-slate-50">
        <Icon className="w-5 h-5 shrink-0 text-[#005A8C]" aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-semibold text-slate-900">{title}</span>
          <span className="block text-sm text-slate-600">{text}</span>
        </span>
        <ChevronRight className="w-4 h-4 shrink-0 text-slate-500" aria-hidden="true" />
      </button>
    </li>
  );
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <h3 className="px-4 pt-4 pb-2 text-base font-bold text-slate-900">{title}</h3>
      <ul className="divide-y divide-slate-100">{children}</ul>
    </section>
  );
}

export function HomeView({ state, semester, onSemester, errors, onOpenGroup, onNavigate, onGenerate, onBackup, onNewCourse, pending }: Props) {
  const [course, setCourse] = useState('');
  const sessions = state.sessions.filter((s) => s.semesterId === semester);
  const groups = new Set(sessions.map((s) => s.courseId)).size;
  const rooms = new Set(sessions.map((s) => s.roomId)).size;
  // Incidencias del semestre: se avisa aquí antes de exportar o imprimir.
  const findings = useMemo(() => validateScheduleIndependently(state, semester).violations, [state, semester]);
  const term = semester === 'S1' ? '1.er semestre' : '2.º semestre';
  const today = todayUtc();
  const moment = courseMoment(state, today);
  const holiday = nextHoliday(state, today);

  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <section className="bg-white border border-slate-200 border-t-4 border-t-[#005A8C] rounded-xl p-5 sm:p-7 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <BrandLogo className="w-full max-w-sm h-auto mb-4" />
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">Horarios de la facultad</h2>
          </div>
          <div role="group" aria-label="Semestre" className="inline-flex p-1 bg-slate-100 rounded-lg">
            {(['S1', 'S2'] as const).map((id) => (
              <button key={id} type="button" aria-pressed={semester === id} onClick={() => onSemester(id)}
                className={`min-h-10 px-3 rounded-md text-sm font-medium ${semester === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'}`}>
                {id === 'S1' ? '1.er semestre' : '2.º semestre'}
              </button>
            ))}
          </div>
        </div>

        {moment && (
          <p className="rounded-lg bg-slate-50 border border-slate-200 px-4 py-3 text-sm text-slate-800">
            <strong className="text-slate-900">{moment}</strong>
            {holiday && <span className="block text-slate-700">Próximo día sin clase. {holiday}</span>}
          </p>
        )}

        <form className="flex flex-col sm:flex-row sm:items-end gap-3" onSubmit={(e) => { e.preventDefault(); if (course) onOpenGroup(course); }}>
          <CourseSelect id="home-course" label="¿Qué horario quiere ver?" state={state} value={course} onChange={setCourse} placeholder="Elija titulación y grupo" />
          <button type="submit" disabled={!course} className="min-h-11 px-6 rounded-lg bg-[#005A8C] text-white text-sm font-semibold hover:bg-[#00466E] disabled:bg-slate-200 disabled:text-slate-600">
            Ver horario
          </button>
        </form>

        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-700 border-t border-slate-100 pt-4">
          <span>{sessions.length} clases, {groups} grupos y {rooms} aulas en el {term}.</span>
          {errors > 0 ? (
            <button type="button" onClick={() => onNavigate('conflicts')} className="min-h-6 font-semibold text-red-700 underline">
              {errors === 1 ? '1 solapamiento por revisar' : `${errors} solapamientos por revisar`}
            </button>
          ) : <span className="font-semibold text-emerald-800">Sin solapamientos detectados.</span>}
          {pending > 0 && (
            <button type="button" onClick={() => onNavigate('pending')} className="min-h-6 font-semibold text-amber-900 underline">
              {pending === 1 ? '1 paso pendiente del curso' : `${pending} pasos pendientes del curso`}
            </button>
          )}
          <span className="text-slate-600">Borrador de trabajo: no es un horario aprobado.</span>
        </div>
        {findings.length > 0 && (
          <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950">
            <strong>{findings.length === 1 ? 'Hay 1 incidencia en el horario.' : `Hay ${findings.length} incidencias en el horario.`}</strong>{' '}
            <button type="button" onClick={() => onNavigate('conflicts')} className="underline font-semibold min-h-6">Ver incidencias</button>
          </p>
        )}
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <Group title="Cambiar el horario">
          <Task icon={FileSpreadsheet} title="Cambiarlo con Excel" text="Descargar un grupo, editarlo y volver a subirlo." onClick={() => onNavigate('data')} />
          <Task icon={Upload} title="Subir el profesorado" text="El listado oficial (.xls) de cada titulación." onClick={() => onNavigate('professors')} />
          <Task icon={Sparkles} title="Generar una propuesta" text="Se revisa antes de aplicar nada." onClick={onGenerate} />
          <Task icon={CalendarClock} title="Anotar una incidencia" text="Suspensión, cambio de aula o recuperación de una semana." onClick={() => onNavigate('incidents')} />
          <Task icon={CalendarDays} title="Revisar el calendario" text="Fechas del semestre, festivos y semanas lectivas." onClick={() => onNavigate('calendar')} />
          <Task icon={CalendarPlus} title="Reservar un aula" text="El generador respeta lo reservado." onClick={() => onNavigate('reservations')} />
        </Group>
        <Group title="Compartir y conservar">
          <Task icon={FileText} title="Sacar un PDF" text="Por grupo, aula o docente." onClick={() => onNavigate('pdf')} />
          <Task icon={History} title="Guardar una versión" text="Comparar y volver a un horario anterior." onClick={() => onNavigate('versions')} />
          <Task icon={BarChart3} title="Ver indicadores" text="Ocupación y reparto del semestre." onClick={() => onNavigate('indicators')} />
          <Task icon={CalendarRange} title="Preparar un curso nuevo" text="Guarda el actual y cambia año y fechas." onClick={onNewCourse} />
          <Task icon={Download} title="Descargar una copia completa" text="Horario, incidencias, reservas y versiones en un archivo." onClick={onBackup} />
        </Group>
      </div>
    </div>
  );
}
