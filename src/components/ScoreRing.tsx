import type { ScoreLabel } from '../types/audit.ts';

interface ScoreRingProps {
  score: number;
  title: string;
  label: ScoreLabel;
  subtitle?: string;
  size?: number;
  strokeWidth?: number;
}

export function ScoreRing({
  score,
  title,
  label,
  subtitle,
  size = 112,
  strokeWidth = 9,
}: ScoreRingProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  const colorClass =
    clamped >= 75
      ? { stroke: '#14B8A6', text: 'text-[#2DD4BF]' }
      : clamped >= 50
        ? { stroke: '#F59E0B', text: 'text-amber-400' }
        : { stroke: '#EF4444', text: 'text-red-400' };

  return (
    <div className="bg-[#0E2238] border border-white/10 rounded-xl p-5 flex flex-col items-center text-center hover:border-white/20 transition-colors">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg className="-rotate-90" width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#1B3450"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={colorClass.stroke}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-all duration-500 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-2xl font-bold text-white tabular-nums leading-none">
            {clamped}
          </span>
          <span className="text-[11px] text-slate-400 tabular-nums mt-0.5">/ 100</span>
        </div>
      </div>

      <h3 className="font-display text-sm font-semibold text-white mt-3">{title}</h3>
      <p className={`text-xs font-medium mt-0.5 ${colorClass.text}`}>{label}</p>
      {subtitle && <p className="text-[11px] text-slate-400 mt-1 tabular-nums">{subtitle}</p>}
    </div>
  );
}
