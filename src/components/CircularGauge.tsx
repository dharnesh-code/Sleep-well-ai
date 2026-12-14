interface CircularGaugeProps {
  value: number; // 0 to 100
  label: string;
  sublabel: string;
  accentColor?: string;
  size?: number;
}

export function CircularGauge({
  value,
  label,
  sublabel,
  accentColor = '#0d9488',
  size = 152,
}: CircularGaugeProps) {
  const clamped = Math.max(0, Math.min(100, value));
  const strokeWidth = 11;
  const radius = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div className="flex flex-col items-center">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke="#e2e8f0"
            strokeWidth={strokeWidth}
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            fill="none"
            stroke={accentColor}
            strokeWidth={strokeWidth}
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
            className="transition-[stroke-dashoffset] duration-700 ease-out"
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="font-mono text-3xl font-semibold text-slate-900 tabular-nums">
            {Math.round(clamped)}
          </span>
          <span className="text-xs font-medium text-slate-500">{sublabel}</span>
        </div>
      </div>
      <p className="mt-2 text-sm font-medium text-slate-700">{label}</p>
    </div>
  );
}
