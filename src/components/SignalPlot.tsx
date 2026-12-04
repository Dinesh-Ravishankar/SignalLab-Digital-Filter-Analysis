import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { SignalPoint } from '../engine/filterMath';

interface SignalPlotProps {
  input?: SignalPoint[];
  output?: SignalPoint[];
  title?: string;
  yLabel?: string;
  height?: number;
  showLegend?: boolean;
}

export function SignalPlot({ input, output, title, yLabel = 'Amplitude', height = 300, showLegend = true }: SignalPlotProps) {
  const data = input?.map((point, index) => ({
    sample: point.sample,
    input: point.value,
    output: output?.[index]?.value,
  })) ?? output?.map((point) => ({ sample: point.sample, response: point.value })) ?? [];

  return (
    <div className="plot-wrap">
      {title && <div className="plot-title">{title}</div>}
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 12, right: 12, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 5" stroke="#26334a" vertical={false} />
          <XAxis dataKey="sample" tick={{ fill: '#8b9bb4', fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#34435b' }} label={{ value: 'Sample index n', position: 'insideBottom', offset: -2, fill: '#8090aa', fontSize: 11 }} />
          <YAxis tick={{ fill: '#8b9bb4', fontSize: 11 }} tickLine={false} axisLine={false} width={54} label={{ value: yLabel, angle: -90, position: 'insideLeft', fill: '#8090aa', fontSize: 11 }} domain={['auto', 'auto']} />
          <Tooltip contentStyle={{ background: '#101a2c', border: '1px solid #2a3a55', borderRadius: 10, color: '#eef4ff' }} labelStyle={{ color: '#a9bad3' }} formatter={(value: unknown) => typeof value === 'number' ? value.toFixed(4) : String(value ?? '—')} />
          {showLegend && (input || output) && <Legend wrapperStyle={{ color: '#aab8ce', fontSize: 12 }} />}
          <ReferenceLine y={0} stroke="#3d4b61" />
          {input && <Line type="monotone" dataKey="input" name="Original signal" stroke="#8b9bb4" strokeWidth={2} dot={{ r: 3, fill: '#8b9bb4' }} activeDot={{ r: 5 }} isAnimationActive={false} />}
          {output && <Line type="monotone" dataKey="output" name="Filtered signal" stroke="#46d7b2" strokeWidth={2.7} dot={{ r: 3, fill: '#46d7b2' }} activeDot={{ r: 5 }} isAnimationActive={false} />}
          {!input && output && <Line type="monotone" dataKey="response" name="Response" stroke="#61a8ff" strokeWidth={2.7} dot={false} isAnimationActive={false} />}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

interface FrequencyPlotProps {
  data: { frequency: number; magnitude: number; magnitudeDb: number }[];
  decibels?: boolean;
}

export function FrequencyPlot({ data, decibels = false }: FrequencyPlotProps) {
  const rows = data.map((point) => ({ frequency: point.frequency, value: decibels ? point.magnitudeDb : point.magnitude }));
  return (
    <div className="plot-wrap">
      <div className="plot-title">{decibels ? 'Magnitude response (dB)' : 'Magnitude response'}</div>
      <ResponsiveContainer width="100%" height={280}>
        <LineChart data={rows} margin={{ top: 12, right: 14, left: -12, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 5" stroke="#26334a" vertical={false} />
          <XAxis dataKey="frequency" type="number" domain={[0, 0.5]} tick={{ fill: '#8b9bb4', fontSize: 11 }} tickLine={false} axisLine={{ stroke: '#34435b' }} tickFormatter={(value: number) => value.toFixed(2)} label={{ value: 'Normalised frequency (cycles/sample)', position: 'insideBottom', offset: -2, fill: '#8090aa', fontSize: 11 }} />
          <YAxis tick={{ fill: '#8b9bb4', fontSize: 11 }} tickLine={false} axisLine={false} width={54} domain={['auto', 'auto']} />
          <Tooltip contentStyle={{ background: '#101a2c', border: '1px solid #2a3a55', borderRadius: 10, color: '#eef4ff' }} formatter={(value: unknown) => typeof value === 'number' ? value.toFixed(4) : String(value ?? '—')} labelFormatter={(value) => `Frequency: ${Number(value).toFixed(3)}`} />
          <Line type="monotone" dataKey="value" name={decibels ? 'Magnitude (dB)' : 'Magnitude'} stroke="#b18aff" strokeWidth={2.7} dot={false} isAnimationActive={false} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
