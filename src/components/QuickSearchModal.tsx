import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BookOpen,
  Building2,
  CornerDownLeft,
  GraduationCap,
  Search,
  User,
  X,
} from 'lucide-react';
import { AppState, ROOM_TYPE_LABELS, SemesterId } from '../types/schedule';
import { Dialog } from './Dialog';

export type QuickSearchSelection =
  | { type: 'course'; degreeId: string; courseId: string }
  | { type: 'room'; roomId: string }
  | { type: 'professor'; professorId: string }
  | {
      type: 'subject';
      degreeId: string;
      courseId: string;
      semesterId: SemesterId;
      subjectId: string;
    };

interface QuickSearchModalProps {
  state: AppState;
  onSelect: (selection: QuickSearchSelection) => void;
  onClose: () => void;
}

interface SearchHit {
  id: string;
  category: 'Cursos y grupos' | 'Aulas' | 'Profesorado' | 'Asignaturas';
  title: string;
  subtitle: string;
  selection: QuickSearchSelection;
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

export const QuickSearchModal: React.FC<QuickSearchModalProps> = ({
  state,
  onSelect,
  onClose,
}) => {
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const degreeMap = useMemo(
    () => new Map(state.degrees.map((d) => [d.id, d])),
    [state.degrees]
  );
  const courseMap = useMemo(
    () => new Map(state.courses.map((c) => [c.id, c])),
    [state.courses]
  );
  const profMap = useMemo(
    () => new Map(state.professors.map((p) => [p.id, p])),
    [state.professors]
  );

  const results = useMemo<SearchHit[]>(() => {
    const q = normalize(query);
    const hits: SearchHit[] = [];

    // 1. Courses
    for (const c of state.courses) {
      const deg = degreeMap.get(c.degreeId);
      const hay = normalize(`${c.fullTitle} ${c.label} ${c.subtitle ?? ''} ${deg?.shortName ?? ''}`);
      if (!q || hay.includes(q)) {
        hits.push({
          id: `c-${c.id}`,
          category: 'Cursos y grupos',
          title: c.fullTitle,
          subtitle: `${deg?.shortName ?? ''} · ${c.enrolledStudents !== undefined && c.enrolledStudents > 0 ? `${c.enrolledStudents} estudiantes` : 'Matrícula sin datos'}`,
          selection: { type: 'course', degreeId: c.degreeId, courseId: c.id },
        });
      }
      if (!q && hits.length >= 6) break;
    }

    // 2. Rooms
    let roomCount = 0;
    for (const r of state.rooms) {
      const hay = normalize(`${r.name} ${r.shortName} ${r.building} ${ROOM_TYPE_LABELS[r.type]}`);
      if (!q || hay.includes(q)) {
        hits.push({
          id: `r-${r.id}`,
          category: 'Aulas',
          title: r.name,
          subtitle: `${r.building} · ${ROOM_TYPE_LABELS[r.type]} · ${r.capacity} plazas`,
          selection: { type: 'room', roomId: r.id },
        });
        roomCount++;
        if (!q && roomCount >= 5) break;
      }
    }

    // 3. Professors
    let profCount = 0;
    for (const p of state.professors) {
      const hay = normalize(`${p.name} ${p.department}`);
      if (!q || hay.includes(q)) {
        hits.push({
          id: `p-${p.id}`,
          category: 'Profesorado',
          title: p.name,
          subtitle: `${p.department} · máx. ${p.maxWeeklyHours} h/sem`,
          selection: { type: 'professor', professorId: p.id },
        });
        profCount++;
        if (!q && profCount >= 5) break;
      }
    }

    // 4. Subjects (only when searching or top sample)
    let subCount = 0;
    for (const s of state.subjects) {
      const crs = courseMap.get(s.courseId);
      const prof = profMap.get(s.professorId);
      const hay = normalize(`${s.code ?? ''} ${s.name} ${crs?.fullTitle ?? ''} ${prof?.name ?? ''}`);
      if (q ? hay.includes(q) : subCount < 4) {
        hits.push({
          id: `s-${s.id}`,
          category: 'Asignaturas',
          title: s.code ? `${s.code} · ${s.name}` : s.name,
          subtitle: `${crs?.fullTitle ?? ''} · ${s.semesterId === 'S1' ? '1.er semestre' : '2.º semestre'}${prof ? ` · ${prof.name}` : ''}`,
          selection: {
            type: 'subject',
            degreeId: s.degreeId,
            courseId: s.courseId,
            semesterId: s.semesterId,
            subjectId: s.id,
          },
        });
        subCount++;
        if (subCount >= 18) break;
      }
    }

    return hits.slice(0, 32);
  }, [query, state.courses, state.rooms, state.professors, state.subjects, degreeMap, courseMap, profMap]);

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      onClose();
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((prev) => (results.length > 0 ? (prev + 1) % results.length : 0));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((prev) =>
        results.length > 0 ? (prev - 1 + results.length) % results.length : 0
      );
    } else if (e.key === 'Enter' && results[activeIndex]) {
      e.preventDefault();
      onSelect(results[activeIndex].selection);
      onClose();
    }
  };

  const renderIcon = (cat: SearchHit['category']) => {
    switch (cat) {
      case 'Cursos y grupos':
        return <GraduationCap className="w-4 h-4 text-[#005A8C] shrink-0" />;
      case 'Aulas':
        return <Building2 className="w-4 h-4 text-slate-600 shrink-0" />;
      case 'Profesorado':
        return <User className="w-4 h-4 text-slate-600 shrink-0" />;
      case 'Asignaturas':
        return <BookOpen className="w-4 h-4 text-slate-600 shrink-0" />;
    }
  };

  return (
    <Dialog
      onClose={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center bg-slate-900/40 backdrop-blur-[1px] pt-16 sm:pt-24 px-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden flex flex-col max-h-[75vh]"
        role="dialog"
        aria-modal="true"
        aria-label="Buscador global rápido"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={handleKeyDown}
      >
        <div className="px-4 py-3 border-b border-slate-200 flex items-center gap-3">
          <Search className="w-4 h-4 text-slate-500 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar grupo (2.º A, Doble Grado), código (46300), aula (A27), docente o asignatura..."
            className="flex-1 text-sm text-slate-900 placeholder:text-slate-500 focus:outline-none bg-transparent"
          />
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 text-slate-500 hover:text-slate-700 rounded-md hover:bg-slate-100"
            aria-label="Cerrar buscador"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
          {results.length === 0 ? (
            <div className="px-6 py-10 text-center text-sm text-slate-500">
              No hay coincidencias para &ldquo;{query}&rdquo;. Prueba con el código de un aula, un
              apellido o una palabra de la asignatura.
            </div>
          ) : (
            results.map((hit, idx) => {
              const isSelected = idx === activeIndex;
              const showCatHeader = idx === 0 || results[idx - 1].category !== hit.category;
              return (
                <React.Fragment key={hit.id}>
                  {showCatHeader && (
                    <div className="px-4 py-1.5 bg-slate-50 text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                      {hit.category}
                    </div>
                  )}
                  <button
                    type="button"
                    onMouseEnter={() => setActiveIndex(idx)}
                    onClick={() => {
                      onSelect(hit.selection);
                      onClose();
                    }}
                    className={`w-full px-4 py-2.5 text-left flex items-center justify-between gap-3 transition-colors ${
                      isSelected ? 'bg-[#005A8C]/8' : 'hover:bg-slate-50'
                    }`}
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      {renderIcon(hit.category)}
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {hit.title}
                        </div>
                        <div className="text-[11px] text-slate-600 truncate">{hit.subtitle}</div>
                      </div>
                    </div>
                    {isSelected && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono text-[#005A8C] shrink-0">
                        Ir
                        <CornerDownLeft className="w-3 h-3" />
                      </span>
                    )}
                  </button>
                </React.Fragment>
              );
            })
          )}
        </div>

        <div className="px-4 py-2.5 border-t border-slate-200 bg-slate-50 flex items-center justify-between text-[11px] text-slate-500">
          <span>Usa ↑ ↓ para navegar · Enter para abrir · Esc para cerrar</span>
          <span className="font-mono tabular-nums">{results.length} resultados</span>
        </div>
      </div>
    </Dialog>
  );
};
