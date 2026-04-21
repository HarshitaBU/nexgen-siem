import { riskColor, riskLabel } from '../lib/utils';

export default function RiskMeter({ score = 0, size = 'md' }) {
  const color = riskColor(score);
  const label = riskLabel(score);
  const isLarge = size === 'lg';

  // SVG arc parameters
  const r = isLarge ? 52 : 36;
  const cx = isLarge ? 64 : 44;
  const cy = isLarge ? 64 : 44;
  const stroke = isLarge ? 8 : 6;
  const circumference = 2 * Math.PI * r;
  const dash = (score / 100) * circumference;

  return (
    <div className="flex flex-col items-center gap-1">
      <div className="relative">
        <svg
          width={cx * 2}
          height={cy * 2}
          style={{ transform: 'rotate(-90deg)' }}>
          {/* Track */}
          <circle
            cx={cx} cy={cy} r={r}
            fill="none"
            stroke="var(--border)"
            strokeWidth={stroke}
          />
          {/* Fill */}
          <circle
            cx={cx} cy={cy} r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeDasharray={`${dash} ${circumference}`}
            strokeLinecap="round"
            style={{ transition: 'stroke-dasharray 0.8s ease, stroke 0.5s ease', filter: `drop-shadow(0 0 6px ${color}80)` }}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-bold" style={{
            fontSize: isLarge ? '22px' : '16px',
            color: color,
          }}>{Math.round(score)}</span>
          <span className="text-xs font-semibold" style={{ color: 'var(--text-muted)', fontSize: isLarge ? '11px' : '9px' }}>
            /100
          </span>
        </div>
      </div>
      <span className="text-xs font-bold" style={{ color, letterSpacing: '0.05em' }}>{label}</span>
    </div>
  );
}
