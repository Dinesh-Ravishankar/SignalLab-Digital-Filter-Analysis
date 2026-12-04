interface PolePlotProps {
  pole: number;
}

export function PolePlot({ pole }: PolePlotProps) {
  const cx = 190;
  const cy = 150;
  const radius = 108;
  const px = cx + pole * radius;
  const py = cy;
  return (
    <div className="pole-plot-wrap">
      <svg viewBox="0 0 380 300" role="img" aria-label={`Z plane unit circle with pole at ${pole.toFixed(3)}`} className="pole-svg">
        <defs>
          <pattern id="pole-grid" width="27" height="27" patternUnits="userSpaceOnUse"><path d="M 27 0 L 0 0 0 27" fill="none" stroke="#26334a" strokeWidth="1" /></pattern>
        </defs>
        <rect x="25" y="15" width="330" height="260" rx="12" fill="url(#pole-grid)" />
        <line x1="35" y1={cy} x2="345" y2={cy} stroke="#8191aa" strokeWidth="1.4" />
        <line x1={cx} y1="25" x2={cx} y2="265" stroke="#8191aa" strokeWidth="1.4" />
        <circle cx={cx} cy={cy} r={radius} fill="rgba(70,215,178,0.04)" stroke="#46d7b2" strokeWidth="2" strokeDasharray="6 4" />
        <line x1={cx} y1={cy} x2={px} y2={py} stroke="#ff8f77" strokeWidth="2" />
        <path d={`M ${px} ${py - 7} L ${px + 7} ${py} L ${px} ${py + 7} L ${px - 7} ${py} Z`} fill="#ff8f77" stroke="#fff0ea" strokeWidth="1.2" />
        <text x={cx + radius + 7} y={cy + 16} fill="#9aa9bf" fontSize="11">1</text>
        <text x={cx - radius - 15} y={cy + 16} fill="#9aa9bf" fontSize="11">−1</text>
        <text x={cx + 8} y="32" fill="#9aa9bf" fontSize="11">Im(z)</text>
        <text x="316" y={cy - 10} fill="#9aa9bf" fontSize="11">Re(z)</text>
        <text x={Math.max(35, Math.min(px - 22, 308))} y={py - 15} fill="#ffb09d" fontSize="12" fontWeight="700">× {pole.toFixed(2)}</text>
        <text x="190" y="292" textAnchor="middle" fill="#8292aa" fontSize="11">Unit circle and real-axis pole location</text>
      </svg>
      <div className="pole-legend"><span><i className="legend-dot mint" /> Unit circle (|z| = 1)</span><span><i className="legend-dot coral" /> Filter pole</span></div>
    </div>
  );
}
