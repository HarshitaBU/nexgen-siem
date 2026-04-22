import { riskColor, riskLabel } from '../lib/utils';

export default function RiskMeter({ score = 0, size = 'md' }) {
  const color = riskColor(score);
  const label = riskLabel(score);
  const isLarge = size === 'lg';

  // SVG arc parameters
  const r = isLarge ? 50 : 38;
  const cx = isLarge ? 64 : 44;
  const cy = isLarge ? 64 : 44;
  const stroke = isLarge ? 10 : 8;
  const circumference = 2 * Math.PI * r;
  const dash = (score / 100) * circumference;

  return (
    <div className="flex flex-col items-center justify-center">
      <div className="relative flex items-center justify-center">
        <svg
          width={cx * 2}
          height={cy * 2}
          className="transform rotate-[-90deg]">
          {/* Background Track */}
          <circle
            cx={cx} cy={cy} r={r}
            fill="none"
            stroke="rgba(255,255,255,0.03)"
            strokeWidth={stroke}
          />
          {/* Progress Fill */}
          <circle
            cx={cx} cy={cy} r={r}
            fill="none"
            stroke={color}
            strokeWidth={stroke}
            strokeDasharray={`${dash} ${circumference}`}
            strokeLinecap="round"
            style={{ 
              transition: 'stroke-dasharray 1s cubic-bezier(0.4, 0, 0.2, 1), stroke 0.5s ease', 
              filter: `drop-shadow(0 0 8px ${color}50)` 
            }}
          />
        </svg>
        
        {/* Central Content */}
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <div className="flex flex-col items-center">
            <span className="font-black leading-none tracking-tighter" style={{
              fontSize: isLarge ? '32px' : '24px',
              color: color,
              textShadow: `0 0 10px ${color}30`
            }}>
              {Math.round(score)}
            </span>
            <span className="text-[8px] font-black uppercase tracking-[0.2em] opacity-30 mt-1" style={{ color: 'var(--text-primary)' }}>
              Index
            </span>
          </div>
        </div>
      </div>

      {/* Label Badge */}
      <div className="mt-4 px-3 py-1 rounded-full font-black text-[9px] tracking-[0.2em] uppercase border transition-all duration-500"
        style={{ 
          background: `${color}10`, 
          color: color, 
          borderColor: `${color}20`,
          boxShadow: `0 0 15px ${color}10`
        }}>
        {label}
      </div>
    </div>
  );
}
