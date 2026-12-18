import { useState } from 'react';
import { CycleId, RADAR_AXES } from '../data/curriculumData';

interface VerticalBarItem {
  label: string;
  value: number;
  highlight?: boolean;
  detail: string;
}

export function VerticalBarChart({
  data,
  maxValue = 5,
  yLabel,
}: {
  data: VerticalBarItem[];
  maxValue?: number;
  yLabel: string;
}) {
  const [activeIndex, setActiveIndex] = useState<number>(4);
  const width = 520;
  const height = 244;
  const padLeft = 42;
  const padRight = 16;
  const padTop = 22;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;
  const step = plotW / data.length;
  const barW = Math.min(44, step * 0.56);
  const ticks = [0, 1, 2, 3, 4, 5];

  const activeItem = data[activeIndex] ?? data[0];

  return (
    <div className="space-y-3">
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${width} ${height}`}
          className="w-full h-auto max-h-[260px]"
          role="img"
          aria-label={yLabel}
        >
          {ticks.map((t) => {
            const y = padTop + plotH - (t / maxValue) * plotH;
            return (
              <g key={t}>
                <line
                  x1={padLeft}
                  y1={y}
                  x2={width - padRight}
                  y2={y}
                  stroke="#E2E8F0"
                  strokeWidth={1}
                />
                <text
                  x={padLeft - 8}
                  y={y + 4}
                  textAnchor="end"
                  className="fill-[#64748B] text-[11px] font-mono tabular-nums"
                >
                  {t}
                </text>
              </g>
            );
          })}

          {data.map((d, i) => {
            const x = padLeft + i * step + (step - barW) / 2;
            const barH = (d.value / maxValue) * plotH;
            const y = padTop + plotH - barH;
            const isSelected = activeIndex === i;
            const fill = d.highlight
              ? isSelected
                ? '#991B1B'
                : '#B91C1C'
              : isSelected
                ? '#164435'
                : '#1F5C48';

            return (
              <g
                key={d.label}
                role="button"
                tabIndex={0}
                aria-label={`${d.label}: ${d.detail}`}
                className="cursor-pointer focus:outline-none"
                onMouseEnter={() => setActiveIndex(i)}
                onFocus={() => setActiveIndex(i)}
                onClick={() => setActiveIndex(i)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setActiveIndex(i);
                  }
                }}
              >
                <rect
                  x={x}
                  y={y}
                  width={barW}
                  height={barH}
                  rx={4}
                  fill={fill}
                  opacity={isSelected ? 1 : 0.84}
                  className="transition-opacity duration-150"
                />
                <text
                  x={x + barW / 2}
                  y={y - 7}
                  textAnchor="middle"
                  className="fill-[#0F172A] text-[11px] font-mono font-semibold tabular-nums"
                >
                  {d.value.toFixed(1).replace('.', ',')}
                </text>
                <text
                  x={x + barW / 2}
                  y={height - 14}
                  textAnchor="middle"
                  className={`text-[11px] ${
                    isSelected ? 'fill-[#0F172A] font-semibold' : 'fill-[#475569]'
                  }`}
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E2E8F0] text-xs text-[#475569]">
        <span className="font-medium text-[#0F172A]">{activeItem.label}</span>
        <span>{activeItem.detail}</span>
      </div>
    </div>
  );
}

interface HorizontalBarItem {
  label: string;
  value: number;
  tone: 'laurisilva' | 'atlantic' | 'alert';
  note: string;
}

export function HorizontalBarChart({
  data,
  maxValue,
  formatValue,
  thresholdValue,
  thresholdLabel,
}: {
  data: HorizontalBarItem[];
  maxValue: number;
  formatValue: (v: number) => string;
  thresholdValue?: number;
  thresholdLabel?: string;
}) {
  const [selected, setSelected] = useState<number>(0);

  const colorMap = {
    laurisilva: '#1F5C48',
    atlantic: '#1E5B88',
    alert: '#B45309',
  };

  const thresholdPct =
    thresholdValue !== undefined ? Math.min(100, (thresholdValue / maxValue) * 100) : null;

  return (
    <div className="space-y-3.5">
      <div className="space-y-3">
        {data.map((item, idx) => {
          const pct = Math.min(100, (item.value / maxValue) * 100);
          const isSelected = selected === idx;
          return (
            <button
              key={item.label}
              type="button"
              onClick={() => setSelected(idx)}
              onMouseEnter={() => setSelected(idx)}
              className={`w-full text-left block p-2 -mx-2 rounded-lg transition-colors duration-150 cursor-pointer ${
                isSelected ? 'bg-[#F1F5F9]' : 'hover:bg-[#F8FAFC]'
              }`}
            >
              <div className="flex items-baseline justify-between gap-3 text-xs mb-1.5">
                <span className="font-medium text-[#0F172A]">{item.label}</span>
                <span className="font-mono font-semibold tabular-nums text-[#0F172A] shrink-0">
                  {formatValue(item.value)}
                </span>
              </div>
              <div className="relative w-full h-2.5 bg-[#E2E8F0] rounded-sm overflow-hidden">
                <div
                  className="h-full rounded-sm transition-all duration-200"
                  style={{ width: `${pct}%`, backgroundColor: colorMap[item.tone] }}
                />
                {thresholdPct !== null && (
                  <div
                    aria-hidden="true"
                    className="absolute top-0 bottom-0 w-px bg-[#0F172A]/60"
                    style={{ left: `${thresholdPct}%` }}
                  />
                )}
              </div>
            </button>
          );
        })}
      </div>

      {thresholdLabel && (
        <p className="text-[11px] font-mono text-[#64748B]">
          Línea vertical de referencia: {thresholdLabel}
        </p>
      )}

      {data[selected] && (
        <div className="pt-2 border-t border-[#E2E8F0] flex flex-wrap items-center justify-between gap-2 text-xs text-[#475569]">
          <span className="font-medium text-[#0F172A]">Detalle seleccionado</span>
          <span>{data[selected].note}</span>
        </div>
      )}
    </div>
  );
}

const RADAR_AXIS_LINES: Array<[string, string?]> = [
  ['Perspectiva', 'cognitiva'],
  ['Empatía afectiva', 'y ecofilia'],
  ['Contexto sin', 'presentismo'],
  ['Complejidad', 'narrativa'],
  ['Agencia cívica', 'y ecosocial'],
];

export function CycleRadarChart({
  activeCycle,
  scoresByCycle,
  onSelectCycle,
}: {
  activeCycle: CycleId;
  scoresByCycle: Record<CycleId, number[]>;
  onSelectCycle: (cycle: CycleId) => void;
}) {
  const cx = 230;
  const cy = 165;
  const radius = 96;
  const axesCount = RADAR_AXES.length;
  const levels = [25, 50, 75, 100];

  const getPoint = (axisIndex: number, value: number) => {
    const angle = (Math.PI * 2 * axisIndex) / axesCount - Math.PI / 2;
    const r = (value / 100) * radius;
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
    };
  };

  const toPolygon = (values: number[]) =>
    values
      .map((v, i) => {
        const pt = getPoint(i, v);
        return `${pt.x.toFixed(1)},${pt.y.toFixed(1)}`;
      })
      .join(' ');

  const cycleStyles: Record<
    CycleId,
    { label: string; stroke: string; fill: string }
  > = {
    c1: { label: '1.er Ciclo (6–8)', stroke: '#1F5C48', fill: 'rgba(31, 92, 72, 0.22)' },
    c2: { label: '2.º Ciclo (8–10)', stroke: '#1E5B88', fill: 'rgba(30, 91, 136, 0.22)' },
    c3: { label: '3.er Ciclo (10–12)', stroke: '#B45309', fill: 'rgba(180, 83, 9, 0.20)' },
  };

  return (
    <div className="space-y-4">
      <svg
        viewBox="0 0 460 325"
        className="w-full h-auto max-h-[300px] mx-auto"
        role="img"
        aria-label="Perfil evolutivo y curricular orientativo comparativo por ciclos de Educación Primaria"
      >
        {levels.map((lvl) => {
          const pts = RADAR_AXES.map((_, i) => {
            const p = getPoint(i, lvl);
            return `${p.x.toFixed(1)},${p.y.toFixed(1)}`;
          }).join(' ');
          return (
            <polygon
              key={lvl}
              points={pts}
              fill="none"
              stroke="#E2E8F0"
              strokeWidth={1}
            />
          );
        })}

        {RADAR_AXES.map((axis, i) => {
          const outer = getPoint(i, 100);
          const lbl = getPoint(i, 126);
          const [line1, line2] = RADAR_AXIS_LINES[i] ?? [axis];
          const anchor =
            Math.abs(lbl.x - cx) < 18
              ? 'middle'
              : lbl.x > cx
                ? 'start'
                : 'end';
          const yOffset = i === 0 ? -8 : 0;
          return (
            <g key={axis}>
              <line
                x1={cx}
                y1={cy}
                x2={outer.x}
                y2={outer.y}
                stroke="#E2E8F0"
                strokeWidth={1}
              />
              <text
                x={lbl.x}
                y={lbl.y + yOffset}
                textAnchor={anchor}
                dominantBaseline="middle"
                className="fill-[#334155] text-[11px] font-medium"
              >
                <tspan x={lbl.x} dy={line2 ? '-0.4em' : '0'}>
                  {line1}
                </tspan>
                {line2 && (
                  <tspan x={lbl.x} dy="1.25em">
                    {line2}
                  </tspan>
                )}
              </text>
            </g>
          );
        })}

        {(['c1', 'c2', 'c3'] as CycleId[]).map((cid) => {
          const isActive = cid === activeCycle;
          const style = cycleStyles[cid];
          return (
            <polygon
              key={cid}
              points={toPolygon(scoresByCycle[cid])}
              fill={isActive ? style.fill : 'transparent'}
              stroke={style.stroke}
              strokeWidth={isActive ? 2.5 : 1.2}
              strokeOpacity={isActive ? 1 : 0.35}
              className="transition-all duration-200 cursor-pointer"
              onClick={() => onSelectCycle(cid)}
            />
          );
        })}

        {scoresByCycle[activeCycle].map((val, i) => {
          const pt = getPoint(i, val);
          return (
            <circle
              key={i}
              cx={pt.x}
              cy={pt.y}
              r={4}
              fill={cycleStyles[activeCycle].stroke}
              stroke="#FFFFFF"
              strokeWidth={1.5}
            />
          );
        })}
      </svg>

      <div className="flex flex-wrap items-center justify-center gap-3 pt-2 border-t border-[#E2E8F0]">
        {(['c1', 'c2', 'c3'] as CycleId[]).map((cid) => {
          const isActive = cid === activeCycle;
          return (
            <button
              key={cid}
              type="button"
              onClick={() => onSelectCycle(cid)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isActive
                  ? 'bg-[#0F172A] text-white'
                  : 'bg-[#F1F5F9] text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {cycleStyles[cid].label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
