import React, { useId, useState } from 'react';
import { motion } from 'motion/react';

export const StaggerList: React.FC<{
  children: React.ReactNode;
  className?: string;
}> = ({ children, className = '' }) => (
  <motion.div
    initial="visible"
    animate="visible"
    variants={{
      visible: {
        transition: {
          staggerChildren: 0.035,
        },
      },
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const StaggerItem: React.FC<{
  children: React.ReactNode;
  className?: string;
  index?: number;
}> = ({ children, className = '', index = 0 }) => (
  <motion.div
    initial={{ opacity: 0.92, y: 8 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{
      duration: 0.26,
      delay: Math.min(index * 0.03, 0.22),
      ease: [0.22, 1, 0.36, 1],
    }}
    className={className}
  >
    {children}
  </motion.div>
);

export const AnimatedGoldCard: React.FC<{
  subtitle?: string;
  holderLabel?: string;
  compact?: boolean;
}> = ({ subtitle = 'FinTrack', holderLabel = 'PRIVATE LEDGER', compact = false }) => {
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, gx: 50, gy: 50 });

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    setTilt({
      rx: (0.5 - py) * 14,
      ry: (px - 0.5) * 18,
      gx: Math.round(px * 100),
      gy: Math.round(py * 100),
    });
  };

  return (
    <div style={{ perspective: '900px' }} className="w-full max-w-[320px] mx-auto">
      <motion.div
        onPointerMove={handleMove}
        onPointerLeave={() => setTilt({ rx: 0, ry: 0, gx: 50, gy: 50 })}
        animate={{ rotateX: tilt.rx, rotateY: tilt.ry }}
        whileTap={{ scale: 0.98 }}
        transition={{ type: 'spring', stiffness: 280, damping: 24, mass: 0.6 }}
        className={`ft-gold-card relative overflow-hidden rounded-2xl ${
          compact ? 'aspect-[1.68/1] p-4' : 'aspect-[1.62/1] p-5'
        } flex flex-col justify-between select-none cursor-pointer`}
      >
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 transition-opacity duration-300"
          style={{
            background: `radial-gradient(circle at ${tilt.gx}% ${tilt.gy}%, rgba(255, 255, 255, 0.42), transparent 55%)`,
          }}
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-white/35 to-transparent ft-shimmer-sweep"
        />

        <div className="relative z-10 flex items-center justify-between">
          <div className="w-10 h-7 rounded-lg bg-[#0B1F3B] border border-[#0B1F3B] flex items-center justify-center overflow-hidden">
            <svg viewBox="0 0 36 24" className="w-full h-full" fill="none">
              <path d="M12 0V24M24 0V24M0 8H12M0 16H12M24 8H36M24 16H36" stroke="#C9A24E" strokeWidth="1.3" />
              <rect x="13" y="6" width="10" height="12" rx="2" stroke="#C9A24E" strokeWidth="1.3" />
            </svg>
          </div>
          <svg
            viewBox="0 0 24 24"
            className="w-5 h-5 text-[#0B1F3B]"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
          >
            <path d="M8.5 14.5A4 4 0 0 1 8.5 9.5" />
            <path d="M12 17a7.5 7.5 0 0 1 0-10" />
            <path d="M15.5 19.5a11 11 0 0 1 0-15" />
          </svg>
        </div>

        <div className="relative z-10 flex items-end justify-between gap-2">
          <div>
            <p className="text-[10px] tracking-[0.18em] uppercase text-[#0B1F3B]/75 font-bold">
              {holderLabel}
            </p>
            <p className="text-base sm:text-lg font-display font-extrabold text-[#0B1F3B] tracking-tight mt-0.5">
              {subtitle}
            </p>
          </div>
          <span className="px-2 py-0.5 rounded-lg bg-[#0B1F3B] text-[#C9A24E] text-xs font-bold tracking-tight">
            FINTRACK
          </span>
        </div>
      </motion.div>
    </div>
  );
};

export interface SparklinePoint {
  label: string;
  value: number;
}

export const AnimatedGoldSparkline: React.FC<{
  points: SparklinePoint[];
  height?: number;
  showNodes?: boolean;
  darkSurface?: boolean;
}> = ({ points, height = 84, showNodes = false, darkSurface = true }) => {
  const gradId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const safePoints =
    points.length >= 2
      ? points
      : [
          { label: 'Start', value: points[0]?.value ?? 0 },
          { label: 'Now', value: points[0]?.value ?? 0 },
        ];

  const width = 260;
  const padX = 8;
  const padY = 10;
  const values = safePoints.map((p) => p.value);
  const minVal = Math.min(...values);
  const maxVal = Math.max(...values);
  const span = Math.max(1, maxVal - minVal);

  const coords = safePoints.map((pt, i) => {
    const x = padX + (i / (safePoints.length - 1)) * (width - padX * 2);
    const y = height - padY - ((pt.value - minVal) / span) * (height - padY * 2);
    return { x, y, ...pt };
  });

  const linePath = coords.reduce((acc, pt, i, arr) => {
    if (i === 0) return `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    const prev = arr[i - 1];
    const cx = ((prev.x + pt.x) / 2).toFixed(1);
    return `${acc} C ${cx} ${prev.y.toFixed(1)}, ${cx} ${pt.y.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
  }, '');

  const last = coords[coords.length - 1];
  const first = coords[0];
  const areaPath = `${linePath} L ${last.x.toFixed(1)} ${height} L ${first.x.toFixed(1)} ${height} Z`;

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className="w-full h-full overflow-visible"
      preserveAspectRatio="none"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`spark-fill-${gradId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#C9A24E" stopOpacity={darkSurface ? 0.34 : 0.25} />
          <stop offset="100%" stopColor="#C9A24E" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={`spark-line-${gradId}`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={darkSurface ? '#64748B' : '#0B1F3B'} />
          <stop offset="55%" stopColor="#C9A24E" />
          <stop offset="100%" stopColor="#F3D68C" />
        </linearGradient>
      </defs>

      <motion.path
        d={areaPath}
        fill={`url(#spark-fill-${gradId})`}
        initial={{ opacity: 0.35 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.65, ease: 'easeOut' }}
      />
      <motion.path
        d={linePath}
        fill="none"
        stroke={`url(#spark-line-${gradId})`}
        strokeWidth="2.8"
        strokeLinecap="round"
        initial={{ pathLength: 0.15 }}
        animate={{ pathLength: 1 }}
        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
      />

      {showNodes &&
        coords.map((c, idx) => (
          <motion.circle
            key={`${c.label}-${idx}`}
            cx={c.x}
            cy={c.y}
            r={idx === coords.length - 1 ? 4.5 : 3.2}
            fill={darkSurface ? '#C9A24E' : '#0B1F3B'}
            stroke={darkSurface ? '#0B1F3B' : '#C9A24E'}
            strokeWidth="2"
            initial={{ scale: 0.7 }}
            animate={{ scale: 1 }}
            transition={{ delay: 0.15 + idx * 0.06, type: 'spring', stiffness: 360, damping: 24 }}
          />
        ))}

      {!showNodes && (
        <g>
          <circle cx={last.x} cy={last.y} r="7" fill="#C9A24E" fillOpacity="0.28" />
          <circle cx={last.x} cy={last.y} r="3.8" fill="#C9A24E" stroke="#0B1F3B" strokeWidth="1.6" />
        </g>
      )}
    </svg>
  );
};
