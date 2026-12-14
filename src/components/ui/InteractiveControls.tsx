import React, { useId, useRef, useState } from 'react';
import { motion } from 'motion/react';
import { Minus, Plus } from 'lucide-react';

export interface RadialDialProps {
  value: number;
  min?: number;
  max?: number;
  step?: number;
  size?: number;
  strokeWidth?: number;
  label: string;
  displayValue: string;
  sublabel?: string;
  accentColor?: string;
  trackColor?: string;
  onChange?: (next: number) => void;
  arcDegrees?: number;
  ticks?: number;
}

export const RadialDial: React.FC<RadialDialProps> = ({
  value,
  min = 0,
  max = 100,
  step = 1,
  size = 152,
  strokeWidth = 11,
  label,
  displayValue,
  sublabel,
  accentColor = '#C9A24E',
  onChange,
  arcDegrees = 260,
  ticks = 20,
}) => {
  const svgRef = useRef<SVGSVGElement | null>(null);
  const rawId = useId();
  const gradId = `dial-grad-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [isDragging, setIsDragging] = useState(false);

  const safeRange = Math.max(0.0001, max - min);
  const clamped = Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
  const ratio = (clamped - min) / safeRange;

  const center = size / 2;
  const radius = center - strokeWidth - 10;
  const startAngleDeg = 90 + (360 - arcDegrees) / 2;
  const endAngleDeg = startAngleDeg + arcDegrees;
  const activeAngleDeg = startAngleDeg + arcDegrees * ratio;

  const polarToCartesian = (deg: number, r = radius) => {
    const rad = (deg * Math.PI) / 180;
    return {
      x: center + r * Math.cos(rad),
      y: center + r * Math.sin(rad),
    };
  };

  const describeArc = (startDeg: number, endDeg: number, r = radius) => {
    const clampedEnd = Math.abs(endDeg - startDeg) >= 359.9 ? startDeg + 359.9 : endDeg;
    const start = polarToCartesian(startDeg, r);
    const end = polarToCartesian(clampedEnd, r);
    const largeArcFlag = clampedEnd - startDeg <= 180 ? '0' : '1';
    return `M ${start.x.toFixed(2)} ${start.y.toFixed(2)} A ${r} ${r} 0 ${largeArcFlag} 1 ${end.x.toFixed(2)} ${end.y.toFixed(2)}`;
  };

  const knobPos = polarToCartesian(activeAngleDeg);

  const updateFromPointer = (clientX: number, clientY: number) => {
    if (!onChange || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    let angleDeg = (Math.atan2(clientY - cy, clientX - cx) * 180) / Math.PI;
    if (angleDeg < 0) angleDeg += 360;

    let rel = (angleDeg - startAngleDeg + 360) % 360;
    if (rel > arcDegrees) {
      const distToEnd = rel - arcDegrees;
      const distToStart = 360 - rel;
      rel = distToEnd < distToStart ? arcDegrees : 0;
    }
    const rawVal = min + (rel / arcDegrees) * safeRange;
    const snapped = Math.round(rawVal / step) * step;
    const next = Math.min(max, Math.max(min, Number(snapped.toFixed(4))));
    onChange(next);
  };

  const tickElements = Array.from({ length: ticks + 1 }, (_, i) => {
    const tRatio = i / ticks;
    const deg = startAngleDeg + arcDegrees * tRatio;
    const p1 = polarToCartesian(deg, radius - strokeWidth * 0.85);
    const p2 = polarToCartesian(deg, radius - strokeWidth * 0.85 - (i % 5 === 0 ? 5.5 : 2.8));
    const isLit = tRatio <= ratio + 0.001;
    return (
      <line
        key={i}
        x1={p1.x}
        y1={p1.y}
        x2={p2.x}
        y2={p2.y}
        stroke={isLit ? accentColor : 'currentColor'}
        strokeOpacity={isLit ? 1 : 0.3}
        strokeWidth={i % 5 === 0 ? 2 : 1.2}
        strokeLinecap="round"
      />
    );
  });

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (!onChange) return;
    if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
      e.preventDefault();
      onChange(Math.min(max, Number((clamped + step).toFixed(4))));
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
      e.preventDefault();
      onChange(Math.max(min, Number((clamped - step).toFixed(4))));
    }
  };

  const secondaryStop =
    accentColor === '#15803D' || accentColor === '#16A34A' || accentColor === '#4ADE80'
      ? '#4ADE80'
      : accentColor === '#DC2626' || accentColor === '#FB7185'
      ? '#F87171'
      : accentColor === '#0B1F3B'
      ? '#254C84'
      : '#DFBE74';

  return (
    <div className="inline-flex flex-col items-center select-none">
      <div
        className={`relative flex items-center justify-center rounded-full ft-well ${
          onChange ? 'cursor-grab active:cursor-grabbing' : ''
        }`}
        style={{ width: size, height: size }}
      >
        <div
          className="absolute rounded-full bg-[#FFFFFF] dark:bg-[#111B2E] border border-[#0B1F3B]/12 dark:border-white/12 shadow-[0_4px_10px_rgba(11,31,59,0.08)] pointer-events-none"
          style={{ width: size * 0.54, height: size * 0.54 }}
        />

        <svg
          ref={svgRef}
          width={size}
          height={size}
          viewBox={`0 0 ${size} ${size}`}
          role={onChange ? 'slider' : 'img'}
          aria-label={label}
          aria-valuemin={onChange ? min : undefined}
          aria-valuemax={onChange ? max : undefined}
          aria-valuenow={onChange ? clamped : undefined}
          tabIndex={onChange ? 0 : undefined}
          onKeyDown={handleKeyDown}
          onPointerDown={(e) => {
            if (!onChange) return;
            e.currentTarget.setPointerCapture(e.pointerId);
            setIsDragging(true);
            updateFromPointer(e.clientX, e.clientY);
          }}
          onPointerMove={(e) => {
            if (!isDragging || !onChange) return;
            updateFromPointer(e.clientX, e.clientY);
          }}
          onPointerUp={() => setIsDragging(false)}
          onPointerCancel={() => setIsDragging(false)}
          className="relative z-10 text-[#6B7280] dark:text-[#64748B] touch-none focus:outline-none focus-visible:ring-2 focus-visible:ring-[#C9A24E] rounded-full"
        >
          <defs>
            <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor={accentColor} />
              <stop offset="100%" stopColor={secondaryStop} />
            </linearGradient>
          </defs>

          {tickElements}

          <path
            d={describeArc(startAngleDeg, endAngleDeg)}
            fill="none"
            stroke="#0B1F3B"
            strokeOpacity={0.12}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
          />

          {ratio > 0.005 && (
            <path
              d={describeArc(startAngleDeg, activeAngleDeg)}
              fill="none"
              stroke={`url(#${gradId})`}
              strokeWidth={strokeWidth}
              strokeLinecap="round"
            />
          )}

          {onChange && (
            <g>
              <circle
                cx={knobPos.x}
                cy={knobPos.y}
                r={strokeWidth * 0.72}
                fill="#C9A24E"
                stroke="#0B1F3B"
                strokeWidth={2}
              />
              <circle cx={knobPos.x} cy={knobPos.y} r={2} fill="#0B1F3B" />
            </g>
          )}
        </svg>

        <div className="absolute inset-0 z-20 flex flex-col items-center justify-center pointer-events-none px-4 text-center">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[#6B7280] dark:text-[#94A3B8]">
            {label}
          </span>
          <span className="text-base sm:text-lg font-extrabold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] leading-tight mt-0.5">
            {displayValue}
          </span>
          {sublabel && (
            <span className="text-[10px] font-semibold text-[#6B7280] dark:text-[#94A3B8] mt-0.5 truncate max-w-[78px]">
              {sublabel}
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

export interface TactileSliderProps {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  formatValue?: (value: number) => string;
  presets?: Array<{ label: string; value: number }>;
  accentColor?: string;
  showSteppers?: boolean;
  helperText?: string;
}

export const TactileSlider: React.FC<TactileSliderProps> = ({
  label,
  value,
  min,
  max,
  step = 1,
  onChange,
  formatValue,
  presets,
  accentColor = '#C9A24E',
  showSteppers = false,
  helperText,
}) => {
  const safeVal = Math.min(max, Math.max(min, Number.isFinite(value) ? value : min));
  const pct = max > min ? ((safeVal - min) / (max - min)) * 100 : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-2">
        <div className="min-w-0">
          <span className="text-xs font-bold text-[#111827] dark:text-[#F8FAFC]">{label}</span>
          {helperText && (
            <span className="block text-xs text-[#6B7280] dark:text-[#94A3B8]">
              {helperText}
            </span>
          )}
        </div>
        <span className="text-xs sm:text-sm font-bold font-mono-numbers text-[#0B1F3B] dark:text-[#D4AF5A] shrink-0">
          {formatValue ? formatValue(safeVal) : safeVal}
        </span>
      </div>

      <div className="flex items-center gap-2.5">
        {showSteppers && (
          <button
            type="button"
            onClick={() => onChange(Math.max(min, Number((safeVal - step).toFixed(4))))}
            aria-label={`Decrease ${label}`}
            className="ft-btn ft-brutal-press w-9 h-9 rounded-xl border border-[#0B1F3B]/15 dark:border-white/12 bg-[#FFFFFF] dark:bg-[#111B2E] text-[#111827] dark:text-[#F8FAFC] flex items-center justify-center shrink-0"
          >
            <Minus className="w-3.5 h-3.5 stroke-[2.2]" />
          </button>
        )}

        <div className="relative flex-1 flex items-center">
          <div className="absolute inset-x-0 h-2.5 rounded-full ft-well overflow-hidden pointer-events-none">
            <div
              className="h-full rounded-full transition-[width] duration-75"
              style={{ width: `${pct}%`, backgroundColor: accentColor }}
            />
          </div>
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={safeVal}
            onChange={(e) => onChange(parseFloat(e.target.value))}
            aria-label={label}
            className="ft-range relative z-10"
          />
        </div>

        {showSteppers && (
          <button
            type="button"
            onClick={() => onChange(Math.min(max, Number((safeVal + step).toFixed(4))))}
            aria-label={`Increase ${label}`}
            className="ft-btn ft-brutal-press w-9 h-9 rounded-xl border border-[#0B1F3B]/15 dark:border-white/12 bg-[#FFFFFF] dark:bg-[#111B2E] text-[#111827] dark:text-[#F8FAFC] flex items-center justify-center shrink-0"
          >
            <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
          </button>
        )}
      </div>

      {presets && presets.length > 0 && (
        <div className="flex flex-wrap gap-1.5 pt-0.5">
          {presets.map((p) => {
            const active = Math.abs(safeVal - p.value) < step / 2;
            return (
              <button
                key={p.label}
                type="button"
                onClick={() => onChange(p.value)}
                className={`ft-btn px-2.5 py-1 rounded-xl text-xs font-semibold font-mono-numbers whitespace-nowrap border ${
                  active
                    ? 'bg-[#0B1F3B] border-[#0B1F3B] text-white dark:bg-[#C9A24E] dark:border-[#C9A24E] dark:text-[#0B1F3B]'
                    : 'bg-[#FFFFFF] dark:bg-[#16233B] border-[#0B1F3B]/12 dark:border-white/12 text-[#4B5563] dark:text-[#CBD5E1] hover:border-[#0B1F3B]'
                }`}
              >
                {p.label}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
};

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
  badge?: string | number;
}

export function SegmentedTabs<T extends string>({
  options,
  value,
  onChange,
  size = 'md',
  fullWidth = false,
}: {
  options: Array<SegmentedOption<T>>;
  value: T;
  onChange: (next: T) => void;
  size?: 'sm' | 'md';
  fullWidth?: boolean;
}) {
  const groupId = useId().replace(/[^a-zA-Z0-9_-]/g, '');

  return (
    <div
      className={`inline-flex items-center p-1 gap-1.5 rounded-2xl ft-well max-w-full overflow-x-auto no-scrollbar ${
        fullWidth ? 'w-full' : ''
      }`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`ft-btn relative ${fullWidth ? 'flex-1' : ''} ${
              size === 'sm' ? 'px-3.5 py-1.5 text-xs min-h-[34px]' : 'px-4 py-1.5 text-xs sm:text-sm min-h-[38px]'
            } rounded-xl font-semibold whitespace-nowrap shrink-0 inline-flex items-center justify-center gap-1.5 ${
              active
                ? 'text-white dark:text-[#0B1F3B]'
                : 'bg-[#FFFFFF]/85 dark:bg-[#111B2E]/80 text-[#4B5563] dark:text-[#CBD5E1] hover:text-[#111827] dark:hover:text-[#F8FAFC] border border-[#0B1F3B]/8 dark:border-white/8'
            }`}
          >
            {active && (
              <motion.span
                layoutId={`seg-indicator-${groupId}`}
                transition={{ type: 'spring', stiffness: 480, damping: 34 }}
                className="absolute inset-0 rounded-xl bg-[#0B1F3B] dark:bg-[#C9A24E] shadow-[0_2px_6px_rgba(11,31,59,0.28)]"
              />
            )}
            <span className="relative z-10">{opt.label}</span>
            {opt.badge !== undefined && (
              <span
                className={`relative z-10 text-xs font-mono-numbers ${
                  active ? 'text-white/80 dark:text-[#0B1F3B]/80' : 'text-[#6B7280] dark:text-[#94A3B8]'
                }`}
              >
                ({opt.badge})
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export const TactileSwitch: React.FC<{
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
}> = ({ checked, onChange, label, description }) => (
  <div className="flex items-center justify-between gap-3">
    {(label || description) && (
      <div className="min-w-0">
        {label && (
          <div className="text-xs sm:text-sm font-semibold text-[#111827] dark:text-[#F8FAFC]">
            {label}
          </div>
        )}
        {description && (
          <div className="text-xs text-[#6B7280] dark:text-[#94A3B8] mt-0.5">{description}</div>
        )}
      </div>
    )}
    <button
      type="button"
      role="switch"
      aria-checked={checked}
      aria-label={label || 'Toggle'}
      onClick={() => onChange(!checked)}
      className={`ft-btn relative inline-flex h-7 w-13 shrink-0 items-center rounded-full border p-0.5 transition-colors ${
        checked
          ? 'bg-[#0B1F3B] dark:bg-[#C9A24E] border-[#0B1F3B] dark:border-[#C9A24E]'
          : 'ft-well border-[#0B1F3B]/15'
      }`}
    >
      <span
        className={`inline-block h-5.5 w-5.5 rounded-full bg-[#FFFFFF] shadow-sm transition-transform ${
          checked ? 'translate-x-6' : 'translate-x-0'
        }`}
      />
    </button>
  </div>
);

export const NumericStepper: React.FC<{
  label: string;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  suffix?: string;
  onChange: (value: number) => void;
}> = ({ label, value, min = 1, max = 31, step = 1, suffix = '', onChange }) => (
  <div className="space-y-1.5">
    <span className="block text-xs font-semibold text-[#4B5563] dark:text-[#94A3B8]">{label}</span>
    <div className="flex items-center justify-between h-11 px-1.5 rounded-2xl ft-well">
      <button
        type="button"
        onClick={() => onChange(Math.max(min, value - step))}
        disabled={value <= min}
        aria-label={`Decrease ${label}`}
        className="ft-btn ft-brutal-press w-8 h-8 rounded-xl bg-[#FFFFFF] dark:bg-[#111B2E] border border-[#0B1F3B]/15 dark:border-white/12 text-[#111827] dark:text-[#F8FAFC] flex items-center justify-center disabled:opacity-35"
      >
        <Minus className="w-3.5 h-3.5 stroke-[2.2]" />
      </button>
      <span className="text-sm font-bold font-mono-numbers text-[#111827] dark:text-[#F8FAFC] px-2">
        {value}
        {suffix}
      </span>
      <button
        type="button"
        onClick={() => onChange(Math.min(max, value + step))}
        disabled={value >= max}
        aria-label={`Increase ${label}`}
        className="ft-btn ft-brutal-press w-8 h-8 rounded-xl bg-[#FFFFFF] dark:bg-[#111B2E] border border-[#0B1F3B]/15 dark:border-white/12 text-[#111827] dark:text-[#F8FAFC] flex items-center justify-center disabled:opacity-35"
      >
        <Plus className="w-3.5 h-3.5 stroke-[2.2]" />
      </button>
    </div>
  </div>
);

export interface CompositionSegment {
  label: string;
  value: number;
  color: string;
}

export const CompositionBar: React.FC<{
  segments: CompositionSegment[];
  heightClass?: string;
}> = ({ segments, heightClass = 'h-2.5' }) => {
  const total = segments.reduce((s, x) => s + Math.max(0, x.value), 0);
  if (total <= 0) {
    return <div className={`w-full ${heightClass} rounded-full ft-well`} />;
  }
  return (
    <div className={`w-full ${heightClass} rounded-full ft-well overflow-hidden flex gap-0.5 p-0.5`}>
      {segments
        .filter((s) => s.value > 0)
        .map((seg) => {
          const pct = (seg.value / total) * 100;
          return (
            <motion.div
              key={seg.label}
              title={`${seg.label}: ${pct.toFixed(1)}%`}
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(3, pct)}%` }}
              transition={{ type: 'spring', stiffness: 280, damping: 26 }}
              className="h-full first:rounded-l-full last:rounded-r-full"
              style={{ backgroundColor: seg.color }}
            />
          );
        })}
    </div>
  );
};
