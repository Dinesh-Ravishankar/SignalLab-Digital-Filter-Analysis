import { useMemo, useState } from 'react';
import type { ReactNode } from 'react';
import {
  Activity, ArrowDownToLine, ArrowRight, BookOpen, Check, ChevronRight,
  CircleAlert, CircleCheck, CircleHelp, ClipboardList, Database,
  Download, FileDown, FlaskConical, Gauge, LayoutDashboard, LineChart as LineChartIcon,
  Menu, Play, Plus, RefreshCw, Save, Settings2, ShieldCheck, Sigma,
  SlidersHorizontal, Trash2, Upload, Waves, X,
} from 'lucide-react';
import { MathFormula } from './components/MathFormula';
import { SignalPlot, FrequencyPlot } from './components/SignalPlot';
import { PolePlot } from './components/PolePlot';
import {
  calculateSignalStats, filterSignal, frequencyResponse, impulseResponse,
  parseSignalInput, stepResponse,
} from './engine/filterMath';
import type { SignalPoint } from './engine/filterMath';

type PageKey = 'overview' | 'simulator' | 'math' | 'responses' | 'experiments';
type PresetKey = 'greenhouse' | 'stable' | 'spike' | 'noisy' | 'custom';

interface SavedExperiment {
  id: string;
  name: string;
  createdAt: string;
  alpha: number;
  values: number[];
}

const PRESETS: Record<Exclude<PresetKey, 'custom'>, { label: string; description: string; values: number[] }> = {
  greenhouse: {
    label: 'Greenhouse sensor',
    description: 'Illustrative temperature readings with a brief spike near sample 4.',
    values: [25.0, 25.8, 24.7, 25.2, 27.0, 25.1, 25.3, 24.9, 25.4, 25.2, 25.0, 25.5],
  },
  stable: {
    label: 'Stable temperature',
    description: 'A mostly steady reading sequence with small measurement variations.',
    values: [24.9, 25.1, 25.0, 25.2, 25.0, 24.9, 25.1, 25.0, 25.2, 25.1, 24.9, 25.0],
  },
  spike: {
    label: 'Single disturbance',
    description: 'A constant baseline with one isolated high sample.',
    values: [25, 25, 25, 25, 28, 25, 25, 25, 25, 25, 25, 25],
  },
  noisy: {
    label: 'Rapid variations',
    description: 'An illustrative sequence with repeated sample-to-sample changes.',
    values: [24.5, 25.8, 24.4, 25.7, 24.6, 25.9, 24.3, 25.6, 24.7, 25.8, 24.5, 25.5],
  },
};

const NAV_ITEMS: { key: PageKey; label: string; icon: typeof LayoutDashboard; group: string }[] = [
  { key: 'overview', label: 'Overview', icon: LayoutDashboard, group: 'Workspace' },
  { key: 'simulator', label: 'Filter simulator', icon: SlidersHorizontal, group: 'Workspace' },
  { key: 'math', label: 'Math workspace', icon: Sigma, group: 'Analysis' },
  { key: 'responses', label: 'Signal responses', icon: Waves, group: 'Analysis' },
  { key: 'experiments', label: 'Experiments', icon: FlaskConical, group: 'Project' },
];

const PAGE_META: Record<PageKey, { title: string; subtitle: string }> = {
  overview: { title: 'Engineering overview', subtitle: 'A practical workspace for digital filter design and signal analysis' },
  simulator: { title: 'Filter simulator', subtitle: 'Load a discrete-time signal, tune the filter and inspect the output' },
  math: { title: 'Mathematical workspace', subtitle: 'Follow the mathematics from the difference equation to the transfer function' },
  responses: { title: 'Signal response analysis', subtitle: 'Explore impulse, step, frequency and pole behaviour' },
  experiments: { title: 'Experiment manager', subtitle: 'Save, restore and export the configurations you have tested' },
};

function readSavedExperiments(): SavedExperiment[] {
  try {
    const raw = localStorage.getItem('signallab-experiments-v1');
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return (parsed as unknown[]).filter((item: unknown): item is SavedExperiment => {
      if (typeof item !== 'object' || item === null) return false;
      const record = item as Record<string, unknown>;
      return typeof record.id === 'string' && typeof record.name === 'string' &&
        typeof record.alpha === 'number' && record.alpha > 0 && record.alpha <= 1 &&
        typeof record.createdAt === 'string' && Array.isArray(record.values) &&
        record.values.every((value: unknown) => typeof value === 'number' && Number.isFinite(value));
    });
  } catch {
    return [];
  }
}

function downloadFile(filename: string, content: string, mimeType: string) {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  anchor.click();
  URL.revokeObjectURL(url);
}

function fmt(value: number, digits = 3) {
  return Number(value.toFixed(digits)).toString();
}

function IconBadge({ children }: { children: ReactNode; tone?: 'blue' | 'mint' | 'violet' | 'amber' }) {
  return <span className="icon-badge">{children}</span>;
}

function MetricCard({ label, value, hint, icon }: { label: string; value: string; hint: string; icon: ReactNode; tone?: 'blue' | 'mint' | 'violet' | 'amber' }) {
  return (
    <div className="metric-card">
      <div className="metric-top"><span>{label}</span><IconBadge>{icon}</IconBadge></div>
      <div className="metric-value">{value}</div>
      <div className="metric-hint">{hint}</div>
    </div>
  );
}


function App() {
  const [page, setPage] = useState<PageKey>('overview');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [preset, setPreset] = useState<PresetKey>('greenhouse');
  const [values, setValues] = useState<number[]>(PRESETS.greenhouse.values);
  const [inputDraft, setInputDraft] = useState(PRESETS.greenhouse.values.join(', '));
  const [alpha, setAlpha] = useState(0.2);
  const [message, setMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [saved, setSaved] = useState<SavedExperiment[]>(readSavedExperiments);
  const [experimentName, setExperimentName] = useState('Greenhouse filter experiment');
  const [frequencyDb, setFrequencyDb] = useState(false);

  const result = useMemo(() => filterSignal(values, alpha), [values, alpha]);
  const outputValues = useMemo(() => result.output.map((point) => point.value), [result]);
  const stats = useMemo(() => calculateSignalStats(values, outputValues), [values, outputValues]);
  const impulses = useMemo(() => impulseResponse(alpha, 26), [alpha]);
  const steps = useMemo(() => stepResponse(alpha, 26), [alpha]);
  const frequencies = useMemo(() => frequencyResponse(alpha, 121), [alpha]);
  const pole = 1 - alpha;
  const stable = Math.abs(pole) < 1;

  const choosePreset = (key: Exclude<PresetKey, 'custom'>) => {
    setPreset(key);
    setValues(PRESETS[key].values);
    setInputDraft(PRESETS[key].values.join(', '));
    setMessage({ type: 'success', text: `${PRESETS[key].label} dataset loaded.` });
  };

  const applyCustomSignal = () => {
    try {
      const parsed = parseSignalInput(inputDraft);
      setValues(parsed);
      setPreset('custom');
      setMessage({ type: 'success', text: `${parsed.length} custom samples applied to the filter.` });
    } catch (error) {
      setMessage({ type: 'error', text: error instanceof Error ? error.message : 'Unable to parse the signal.' });
    }
  };

  const resetSignal = () => {
    choosePreset('greenhouse');
    setAlpha(0.2);
    setMessage({ type: 'success', text: 'Default project settings restored.' });
  };

  const saveExperiment = () => {
    const cleanName = experimentName.trim();
    if (!cleanName) {
      setMessage({ type: 'error', text: 'Enter a name for this experiment before saving.' });
      return;
    }
    const item: SavedExperiment = {
      id: `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`,
      name: cleanName,
      createdAt: new Date().toISOString(),
      alpha,
      values: [...values],
    };
    const next = [item, ...saved].slice(0, 30);
    try {
      localStorage.setItem('signallab-experiments-v1', JSON.stringify(next));
      setSaved(next);
      setMessage({ type: 'success', text: 'Experiment saved in this browser.' });
    } catch {
      setMessage({ type: 'error', text: 'Browser storage is unavailable or full. Export the configuration as JSON instead.' });
    }
  };

  const restoreExperiment = (item: SavedExperiment) => {
    setValues(item.values);
    setInputDraft(item.values.join(', '));
    setAlpha(item.alpha);
    setExperimentName(item.name);
    setPage('simulator');
    setMessage({ type: 'success', text: `Restored “${item.name}”.` });
  };

  const deleteExperiment = (id: string) => {
    const next = saved.filter((item) => item.id !== id);
    try {
      localStorage.setItem('signallab-experiments-v1', JSON.stringify(next));
      setSaved(next);
      setMessage({ type: 'success', text: 'Experiment removed.' });
    } catch {
      setMessage({ type: 'error', text: 'Could not update browser storage. Try again after checking browser storage settings.' });
    }
  };

  const exportCsv = () => {
    const rows = ['sample,input_temperature,filtered_temperature', ...values.map((value, index) => `${index},${value},${outputValues[index]}`)];
    downloadFile('signallab-filter-results.csv', rows.join('\n'), 'text/csv;charset=utf-8');
    setMessage({ type: 'success', text: 'CSV results exported.' });
  };

  const exportJson = () => {
    const payload = {
      application: 'SignalLab',
      exportedAt: new Date().toISOString(),
      filter: { type: 'First-order IIR low-pass', alpha, differenceEquation: 'y[n] = alpha*x[n] + (1-alpha)*y[n-1]', transferFunction: `H(z) = ${alpha}/(1-${1 - alpha}z^-1)`, pole, stable },
      initialisation: 'First output sample is set equal to the first input sample to avoid a startup transient in finite records.',
      input: values,
      output: outputValues,
    };
    downloadFile('signallab-experiment.json', JSON.stringify(payload, null, 2), 'application/json');
    setMessage({ type: 'success', text: 'Experiment configuration exported as JSON.' });
  };

  const navigate = (key: PageKey) => {
    setPage(key);
    setSidebarOpen(false);
    setMessage(null);
  };

  const renderPage = () => {
    switch (page) {
      case 'overview': return <OverviewPage alpha={alpha} stable={stable} pole={pole} stats={stats} onNavigate={navigate} input={result.input} output={result.output} />;
      case 'simulator': return <SimulatorPage alpha={alpha} setAlpha={setAlpha} preset={preset} choosePreset={(key) => key === 'custom' ? setPreset('custom') : choosePreset(key)} inputDraft={inputDraft} setInputDraft={setInputDraft} applyCustomSignal={applyCustomSignal} input={result.input} output={result.output} stats={stats} exportCsv={exportCsv} resetSignal={resetSignal} />;
      case 'math': return <MathPage alpha={alpha} pole={pole} stable={stable} />;
      case 'responses': return <ResponsesPage alpha={alpha} setAlpha={setAlpha} impulses={impulses} steps={steps} frequencies={frequencies} pole={pole} stable={stable} frequencyDb={frequencyDb} setFrequencyDb={setFrequencyDb} />;
      case 'experiments': return <ExperimentsPage saved={saved} experimentName={experimentName} setExperimentName={setExperimentName} saveExperiment={saveExperiment} restoreExperiment={restoreExperiment} deleteExperiment={deleteExperiment} exportJson={exportJson} />;
    }
  };

  return (
    <div className="app-shell">
      <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
        <div className="brand-lockup">
          <div className="brand-mark"><Activity size={18} strokeWidth={1.75} /></div>
          <div><div className="brand-name">signal<span>lab</span></div><div className="brand-caption">Digital signal workspace</div></div>
          <button className="icon-button sidebar-close" onClick={() => setSidebarOpen(false)} aria-label="Close navigation"><X size={16} strokeWidth={1.5} /></button>
        </div>
        <div className="project-chip"><span className="live-dot" /> Applied mathematics <span className="chip-code">UBA0605</span></div>
        <nav className="nav-list" aria-label="Main navigation">
          {(['Workspace', 'Analysis', 'Project'] as const).map((group) => (
            <div className="nav-group" key={group}>
              <div className="nav-label">{group}</div>
              {NAV_ITEMS.filter((item) => item.group === group).map((item) => {
                const Icon = item.icon;
                return <button key={item.key} onClick={() => navigate(item.key)} className={`nav-item ${page === item.key ? 'active' : ''}`}><Icon size={17} /><span>{item.label}</span>{page === item.key && <ChevronRight size={15} className="nav-chevron" />}</button>;
              })}
            </div>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <div className="sidebar-status"><div className="status-icon"><ShieldCheck size={16} /></div><div><strong>Local processing</strong><span>Signals stay in this browser</span></div><span className="status-check"><Check size={13} /></span></div>
          <div className="sidebar-footer"><span>SignalLab v1.0</span><span>Engineering preview</span></div>
        </div>
      </aside>

      {sidebarOpen && <button className="mobile-scrim" onClick={() => setSidebarOpen(false)} aria-label="Close navigation overlay" />}

      <main className="main-area">
        <header className="topbar">
          <div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setSidebarOpen(true)} aria-label="Open navigation"><Menu size={20} /></button><div className="breadcrumb">SignalLab <span>/</span> <strong>{PAGE_META[page].title}</strong></div></div>
          <div className="topbar-right"><div className="system-pill"><span className="live-dot" /> System ready</div><div className="avatar">SL</div></div>
        </header>

        <div className="page-container">
          <div className="page-title-row"><div><div className="page-kicker">Digital filter design & analysis</div><h1>{PAGE_META[page].title}</h1><p>{PAGE_META[page].subtitle}</p></div><div className="title-actions"><button className="button secondary small" onClick={resetSignal}><RefreshCw size={14} strokeWidth={1.5} /> Reset model</button><button className="button primary small" onClick={exportCsv}><Download size={14} strokeWidth={1.5} /> Export CSV</button></div></div>
          {message && <div className={`toast ${message.type}`}><span>{message.type === 'success' ? <CircleCheck size={16} /> : <CircleAlert size={16} />}</span>{message.text}<button onClick={() => setMessage(null)} aria-label="Dismiss message"><X size={15} /></button></div>}
          {renderPage()}
          <footer className="app-footer"><span>SignalLab · Applied Mathematics mini-project</span><span>First-order IIR low-pass filter <i /> Mathematical simulation, not live sensor hardware</span></footer>
        </div>
      </main>
    </div>
  );
}

function OverviewPage({ alpha, stable, pole, stats, onNavigate, input, output }: {
  alpha: number; stable: boolean; pole: number; stats: ReturnType<typeof calculateSignalStats>;
  onNavigate: (key: PageKey) => void; input: SignalPoint[]; output: SignalPoint[];
}) {
  return (
    <>
      <section className="hero-panel">
        <div className="hero-content"><div className="hero-tag">Interactive DSP laboratory</div><h2>Turn raw signals into<br /><span>meaningful measurements</span></h2><p>Design a digital low-pass filter, inspect its mathematical foundation and understand how it changes a discrete-time signal.</p><div className="hero-actions"><button className="button primary" onClick={() => onNavigate('simulator')}><Play size={15} fill="currentColor" /> Open filter simulator <ArrowRight size={15} /></button><button className="button ghost" onClick={() => onNavigate('math')}><BookOpen size={15} /> Explore the mathematics</button></div><div className="hero-meta"><span><i className="mini-check" /> Browser-based calculations</span><span><i className="mini-check" /> No sensor hardware required</span></div></div>
        <div className="hero-visual"><div className="signal-chain"><div className="visual-node">x[n]</div><ArrowRight size={14} /><div className="visual-node accent">H(z)</div><ArrowRight size={14} /><div className="visual-node">y[n]</div></div><div className="visual-caption">Signal in <ArrowRight size={12} /> Filter <ArrowRight size={12} /> Signal out</div></div>
      </section>

      <div className="section-heading compact"><div><div className="eyebrow">LIVE MODEL SNAPSHOT</div><h2>Current filter configuration</h2></div><div className="live-indicator"><span className="live-dot" /> CALCULATED IN REAL TIME</div></div>
      <div className="metric-grid four">
        <MetricCard label="Filter coefficient" value={alpha.toFixed(2)} hint="α · Current input weight" icon={<Settings2 size={17} />} tone="blue" />
        <MetricCard label="Pole location" value={pole.toFixed(2)} hint="z = 1 − α" icon={<Activity size={17} />} tone="violet" />
        <MetricCard label="Stability status" value={stable ? 'Stable' : 'Unstable'} hint="Causal filter pole test" icon={<ShieldCheck size={17} />} tone="mint" />
        <MetricCard label="Signal samples" value={String(stats.samples)} hint="Current input sequence" icon={<Database size={17} />} tone="amber" />
      </div>

      <div className="content-grid overview-grid">
        <section className="panel chart-panel"><div className="panel-heading"><div><div className="eyebrow">SIGNAL COMPARISON</div><h3>Input vs. filtered output</h3><p>Illustrative greenhouse temperature sequence</p></div><span className="panel-label"><span className="live-dot" /> LIVE MODEL</span></div><SignalPlot input={input} output={output} yLabel="Temperature (°C)" height={290} /></section>
        <section className="panel quick-panel"><div className="eyebrow">CORE MATHEMATICAL MODEL</div><h3>First-order IIR filter</h3><p className="muted-copy">The current output combines the new input with the previous filtered output.</p><div className="formula-block"><MathFormula expression="y[n]=\alpha x[n]+(1-\alpha)y[n-1]" /></div><div className="formula-note"><span className="formula-key blue-key" /> Current measurement <strong>20%</strong></div><div className="formula-note"><span className="formula-key mint-key" /> Previous filtered value <strong>80%</strong></div><div className="divider" /><button className="text-link" onClick={() => onNavigate('math')}>View mathematical derivation <ArrowRight size={14} /></button></section>
      </div>

      <section className="section-block"><div className="section-heading compact"><div><div className="eyebrow">EXPLORE THE WORKSPACE</div><h2>From signal input to system verification</h2></div></div><div className="feature-grid">
        <FeatureCard number="01" title="Filter simulator" description="Load a signal, tune α and compare the original and filtered sequences." icon={<SlidersHorizontal size={19} />} onClick={() => onNavigate('simulator')} />
        <FeatureCard number="02" title="Math workspace" description="Follow the difference equation, Z-transform and inverse Z-transform." icon={<Sigma size={19} />} onClick={() => onNavigate('math')} />
        <FeatureCard number="03" title="Signal responses" description="Explore impulse, step, frequency and pole behaviour interactively." icon={<Waves size={19} />} onClick={() => onNavigate('responses')} />
        <FeatureCard number="04" title="Experiment manager" description="Save configurations and export your mathematical experiments." icon={<FlaskConical size={19} />} onClick={() => onNavigate('experiments')} />
      </div></section>
    </>
  );
}

function FeatureCard({ number, title, description, icon, onClick }: { number: string; title: string; description: string; icon: ReactNode; onClick: () => void }) {
  return <button className="feature-card" onClick={onClick}><div className="feature-card-top"><span>{number}</span><IconBadge>{icon}</IconBadge></div><h3>{title}</h3><p>{description}</p><span className="feature-link">Open workspace <ArrowRight size={14} /></span></button>;
}

function SimulatorPage({ alpha, setAlpha, preset, choosePreset, inputDraft, setInputDraft, applyCustomSignal, input, output, stats, exportCsv, resetSignal }: {
  alpha: number; setAlpha: (value: number) => void; preset: PresetKey; choosePreset: (key: PresetKey) => void;
  inputDraft: string; setInputDraft: (value: string) => void; applyCustomSignal: () => void;
  input: SignalPoint[]; output: SignalPoint[]; stats: ReturnType<typeof calculateSignalStats>;
  exportCsv: () => void; resetSignal: () => void;
}) {
  return (
    <>
      <div className="content-grid simulator-grid">
        <section className="panel control-panel"><div className="panel-heading"><div><div className="eyebrow">CONFIGURATION</div><h3>Signal & filter controls</h3><p>Configure the sample sequence and filter response.</p></div><IconBadge tone="violet"><SlidersHorizontal size={17} /></IconBadge></div>
          <label className="field-label" htmlFor="preset-select">Input dataset</label><select id="preset-select" className="select-control" value={preset} onChange={(event) => choosePreset(event.target.value as PresetKey)}>{Object.entries(PRESETS).map(([key, item]) => <option value={key} key={key}>{item.label}</option>)}<option value="custom">Custom input</option></select><p className="field-help">{preset === 'custom' ? 'Using the custom sequence entered below.' : PRESETS[preset].description}</p>
          <label className="field-label" htmlFor="signal-input">Signal samples <span>comma or space separated</span></label><textarea id="signal-input" className="signal-textarea" value={inputDraft} onChange={(event) => setInputDraft(event.target.value)} rows={4} spellCheck={false} /><div className="field-row"><span className="field-help">2–500 finite numeric values</span><button className="button secondary small" onClick={applyCustomSignal}><Upload size={13} /> Apply samples</button></div>
          <div className="divider" />
          <div className="slider-heading"><label className="field-label" htmlFor="alpha-slider">Filter coefficient (α)</label><strong className="slider-value">{alpha.toFixed(2)}</strong></div><input id="alpha-slider" className="range-control" type="range" min="0.05" max="1" step="0.01" value={alpha} onChange={(event) => setAlpha(Number(event.target.value))} /><div className="range-labels"><span>0.05 · More smoothing</span><span>1.00 · No smoothing</span></div><div className="alpha-explainer"><div className="alpha-bar"><span style={{ width: `${alpha * 100}%` }} /></div><p>Current input contributes <strong>{Math.round(alpha * 100)}%</strong>; previous filtered output contributes <strong>{Math.round((1 - alpha) * 100)}%</strong>.</p></div>
          <div className="divider" /><div className="control-actions"><button className="button secondary" onClick={resetSignal}><RefreshCw size={14} /> Reset defaults</button><button className="button primary" onClick={exportCsv}><FileDown size={14} /> Export CSV</button></div>
        </section>

        <section className="panel result-panel"><div className="panel-heading"><div><div className="eyebrow">FILTER OUTPUT</div><h3>Signal comparison</h3><p>Changes update as soon as the coefficient is adjusted.</p></div><span className="status-tag success"><span className="status-dot" /> Computed</span></div><SignalPlot input={input} output={output} yLabel="Temperature (°C)" height={340} /><div className="chart-legend-note"><span><i className="legend-dot slate" /> Original sensor readings</span><span><i className="legend-dot mint" /> Filtered output</span></div>
          <div className="result-summary"><div><span>Initialisation</span><strong>y[0] = x[0]</strong></div><div><span>Samples processed</span><strong>{stats.samples}</strong></div><div><span>Current pole</span><strong>{(1 - alpha).toFixed(2)}</strong></div></div>
        </section>
      </div>

      <div className="section-heading compact"><div><div className="eyebrow">NUMERICAL SUMMARY</div><h2>What changed after filtering?</h2><p>These values describe the supplied sequence; they are not claims about actual sensor accuracy.</p></div></div>
      <div className="metric-grid four stats-grid">
        <MetricCard label="Input range" value={`${fmt(stats.inputRange, 3)}°C`} hint="Maximum minus minimum input" icon={<Activity size={17} />} />
        <MetricCard label="Output range" value={`${fmt(stats.filteredRange, 3)}°C`} hint="Maximum minus minimum output" icon={<Waves size={17} />} tone="mint" />
        <MetricCard label="Input mean step change" value={`${fmt(stats.inputMeanStepChange, 3)}°C`} hint="Average absolute sample change" icon={<LineChartIcon size={17} />} tone="amber" />
        <MetricCard label="Output mean step change" value={`${fmt(stats.filteredMeanStepChange, 3)}°C`} hint="Average absolute filtered change" icon={<Gauge size={17} />} tone="violet" />
      </div>
      <section className="panel table-panel"><div className="panel-heading"><div><div className="eyebrow">SAMPLE-BY-SAMPLE RESULTS</div><h3>Filtered temperature table</h3></div><span className="panel-label">{stats.samples} rows</span></div><div className="table-scroll"><table><thead><tr><th>Sample n</th><th>Input x[n] (°C)</th><th>Filtered y[n] (°C)</th><th>Change from input</th></tr></thead><tbody>{input.map((point, index) => <tr key={point.sample}><td>{point.sample.toString().padStart(2, '0')}</td><td>{point.value.toFixed(4)}</td><td className="mint-text">{output[index].value.toFixed(4)}</td><td>{(output[index].value - point.value).toFixed(4)}</td></tr>)}</tbody></table></div><div className="table-footnote">The first output sample is initialised to the first input sample to avoid a startup transient in this finite sensor record.</div></section>
    </>
  );
}

function MathPage({ alpha, pole, stable }: { alpha: number; pole: number; stable: boolean }) {
  const r = 1 - alpha;
  return (
    <>
      <section className="math-intro"><div className="math-intro-icon"><Sigma size={26} /></div><div><div className="eyebrow">MATHEMATICAL DERIVATION</div><h2>From a recurrence rule to a transfer function</h2><p>The same filter can be described in the time domain and the Z-domain. Each step below builds on the previous one.</p></div><div className="math-alpha">α = <strong>{alpha.toFixed(2)}</strong></div></section>
      <div className="math-steps">
        <MathStep number="01" title="Define the difference equation" tag="TIME DOMAIN" description="The current filtered output is a weighted combination of the current sensor input and the previous filtered output." formula="y[n]=\alpha x[n]+(1-\alpha)y[n-1]" note={`For the current setting, y[n] = ${alpha.toFixed(2)}x[n] + ${r.toFixed(2)}y[n−1].`} />
        <MathStep number="02" title="Take the Z-transform" tag="ZERO INITIAL CONDITIONS" description="Apply the linearity and time-shift properties. Under zero initial conditions, a one-sample delay contributes a factor of z⁻¹." formula="Y(z)=\alpha X(z)+(1-\alpha)z^{-1}Y(z)" note="The shift term z⁻¹ represents the previous output sample in the Z-domain." />
        <MathStep number="03" title="Collect the output terms" tag="ALGEBRA" description="Move the delayed-output term to the left and factor out Y(z)." formula="Y(z)\left[1-(1-\alpha)z^{-1}\right]=\alpha X(z)" note="This separates the input signal from the system behaviour." />
        <MathStep number="04" title="Obtain the transfer function" tag="SYSTEM MODEL" description="Divide by X(z) and the bracketed expression. The transfer function is the zero-state ratio of output to input." formula="H(z)=\frac{Y(z)}{X(z)}=\frac{\alpha}{1-(1-\alpha)z^{-1}}" note={`With α = ${alpha.toFixed(2)}, H(z) = ${alpha.toFixed(2)} / (1 − ${r.toFixed(2)}z⁻¹).`} highlight />
        <MathStep number="05" title="Apply the inverse Z-transform" tag="TIME-DOMAIN RESPONSE" description="Use the standard causal transform pair to obtain the impulse response of the filter." formula="\frac{1}{1-az^{-1}}\longleftrightarrow a^n u[n]" note="Here a = 1 − α. Multiplying by α gives the impulse response." resultFormula="h[n]=\alpha(1-\alpha)^n u[n]" />
      </div>
      <div className="content-grid two-col math-bottom-grid"><section className="panel"><div className="eyebrow">CURRENT SYSTEM PARAMETERS</div><h3>Derived filter model</h3><div className="formula-block large"><MathFormula expression={`H(z)=\\frac{${alpha.toFixed(2)}}{1-${r.toFixed(2)}z^{-1}}`} /></div><div className="param-list"><div><span>Numerator coefficient</span><strong>{alpha.toFixed(2)}</strong></div><div><span>Denominator delay coefficient</span><strong>{r.toFixed(2)}</strong></div><div><span>Pole location</span><strong>z = {pole.toFixed(2)}</strong></div><div><span>Stability</span><strong className={stable ? 'mint-text' : 'coral-text'}>{stable ? 'Stable' : 'Unstable'}</strong></div></div></section><section className="panel concept-note"><IconBadge tone="amber"><CircleHelp size={18} /></IconBadge><h3>Important modelling note</h3><p>The transfer function and impulse/step responses describe the system under zero initial conditions. The simulator initialises the first output sample as y[0] = x[0] so a finite temperature record does not begin with an artificial zero-output transient.</p><p>These are two different initial-condition conventions used for two different purposes. Keeping them separate makes the numerical demonstration consistent with the system analysis.</p></section></div>
    </>
  );
}

function MathStep({ number, title, tag, description, formula, note, highlight = false, resultFormula }: { number: string; title: string; tag: string; description: string; formula: string; note: string; highlight?: boolean; resultFormula?: string }) {
  return <section className={`math-step ${highlight ? 'highlight' : ''}`}><div className="step-number">{number}</div><div className="step-main"><div className="math-step-top"><div><div className="eyebrow">{tag}</div><h3>{title}</h3></div><ChevronRight size={17} /></div><p>{description}</p><div className="math-step-formula"><MathFormula expression={formula} /></div>{resultFormula && <div className="derived-result"><span>RESULT</span><MathFormula expression={resultFormula} /></div>}<div className="step-note"><CircleHelp size={14} /> {note}</div></div></section>;
}

function ResponsesPage({ alpha, setAlpha, impulses, steps, frequencies, pole, stable, frequencyDb, setFrequencyDb }: {
  alpha: number; setAlpha: (value: number) => void; impulses: SignalPoint[]; steps: SignalPoint[];
  frequencies: ReturnType<typeof frequencyResponse>; pole: number; stable: boolean;
  frequencyDb: boolean; setFrequencyDb: (value: boolean) => void;
}) {
  return (
    <>
      <section className="response-control panel"><div><div className="eyebrow">MODEL PARAMETER</div><h3>Explore how α changes system behaviour</h3><p>Adjust the same coefficient used by the filter simulator.</p></div><div className="response-slider"><strong>α = {alpha.toFixed(2)}</strong><input className="range-control" type="range" min="0.05" max="1" step="0.01" value={alpha} onChange={(event) => setAlpha(Number(event.target.value))} /></div></section>
      <div className="content-grid two-col response-grid"><section className="panel"><div className="panel-heading"><div><div className="eyebrow">TIME-DOMAIN ANALYSIS</div><h3>Impulse response</h3><p>Response to a unit impulse δ[n].</p></div><IconBadge tone="blue"><Activity size={17} /></IconBadge></div><SignalPlot output={impulses} yLabel="h[n]" height={270} showLegend={false} /><div className="formula-block compact-formula"><MathFormula expression={`h[n]=${alpha.toFixed(2)}(${(1 - alpha).toFixed(2)})^n u[n]`} /></div><p className="plot-explanation">The response decays according to the pole magnitude. A smaller α places the pole closer to 1 and creates a longer decay.</p></section>
        <section className="panel"><div className="panel-heading"><div><div className="eyebrow">TIME-DOMAIN ANALYSIS</div><h3>Step response</h3><p>Response to a unit-step input u[n].</p></div><IconBadge tone="mint"><Waves size={17} /></IconBadge></div><SignalPlot output={steps} yLabel="s[n]" height={270} showLegend={false} /><div className="formula-block compact-formula"><MathFormula expression={`s[n]=\\left[1-(${(1 - alpha).toFixed(2)})^{n+1}\\right]u[n]`} /></div><p className="plot-explanation">The response approaches 1. A smaller α gives stronger smoothing but a slower response to a sustained change.</p></section></div>
      <div className="content-grid two-col response-grid"><section className="panel"><div className="panel-heading"><div><div className="eyebrow">FREQUENCY-DOMAIN ANALYSIS</div><h3>Frequency response</h3><p>Magnitude of H(eʲω) from DC to Nyquist.</p></div><div className="segmented-control"><button className={!frequencyDb ? 'selected' : ''} onClick={() => setFrequencyDb(false)}>Linear</button><button className={frequencyDb ? 'selected' : ''} onClick={() => setFrequencyDb(true)}>dB</button></div></div><FrequencyPlot data={frequencies} decibels={frequencyDb} /><div className="response-facts"><div><span>DC gain</span><strong>{frequencies[0].magnitude.toFixed(3)}</strong></div><div><span>Nyquist gain</span><strong>{frequencies[frequencies.length - 1].magnitude.toFixed(3)}</strong></div></div></section>
        <section className="panel"><div className="panel-heading"><div><div className="eyebrow">Z-PLANE ANALYSIS</div><h3>Pole location</h3><p>Visual check of the causal filter's pole.</p></div><IconBadge tone={stable ? 'mint' : 'amber'}><ShieldCheck size={17} /></IconBadge></div><PolePlot pole={pole} /><div className={`stability-result ${stable ? 'stable' : 'unstable'}`}><span>{stable ? <Check size={16} /> : <CircleAlert size={16} />}</span><div><strong>{stable ? 'Stable system' : 'Stability condition not met'}</strong><small>Pole z = {pole.toFixed(3)} · |z| {stable ? '< 1' : '≥ 1'}</small></div></div><p className="plot-explanation">For this causal first-order filter, BIBO stability requires the pole to lie strictly inside the unit circle.</p></section></div>
      <div className="info-banner"><CircleHelp size={17} /><p><strong>Interpretation:</strong> Low-frequency components are passed more strongly than high-frequency components. The filter smooths rapid variations, but it also delays genuine changes in the underlying temperature.</p></div>
    </>
  );
}

function ExperimentsPage({ saved, experimentName, setExperimentName, saveExperiment, restoreExperiment, deleteExperiment, exportJson }: {
  saved: SavedExperiment[]; experimentName: string; setExperimentName: (name: string) => void;
  saveExperiment: () => void; restoreExperiment: (item: SavedExperiment) => void;
  deleteExperiment: (id: string) => void; exportJson: () => void;
}) {
  const [compareAId, setCompareAId] = useState<string>(saved[0]?.id ?? '');
  const [compareBId, setCompareBId] = useState<string>(saved[1]?.id ?? '');

  const expA = saved.find((item) => item.id === compareAId) ?? saved[0];
  const expB = saved.find((item) => item.id === compareBId) ?? saved[1];

  const statsA = useMemo(() => {
    if (!expA) return null;
    const res = filterSignal(expA.values, expA.alpha);
    return {
      pole: res.pole,
      stats: calculateSignalStats(expA.values, res.output.map((p) => p.value)),
    };
  }, [expA]);

  const statsB = useMemo(() => {
    if (!expB) return null;
    const res = filterSignal(expB.values, expB.alpha);
    return {
      pole: res.pole,
      stats: calculateSignalStats(expB.values, res.output.map((p) => p.value)),
    };
  }, [expB]);

  return (
    <>
      <section className="experiment-hero"><div><div className="eyebrow">REPRODUCIBLE EXPERIMENTS</div><h2>Keep a record of your filter studies.</h2><p>Save the input sequence and coefficient together so you can restore a configuration and reproduce its output.</p></div><div className="experiment-hero-icon"><ClipboardList size={38} /></div></section>
      <div className="content-grid experiment-grid"><section className="panel save-panel"><div className="panel-heading"><div><div className="eyebrow">SAVE CURRENT CONFIGURATION</div><h3>New experiment</h3><p>Saved locally in this browser.</p></div><IconBadge tone="mint"><Save size={17} /></IconBadge></div><label className="field-label" htmlFor="experiment-name">Experiment name</label><input id="experiment-name" className="text-control" value={experimentName} onChange={(event) => setExperimentName(event.target.value)} placeholder="e.g. Greenhouse alpha 0.20" /><button className="button primary full-width" onClick={saveExperiment}><Plus size={15} /> Save current experiment</button><div className="divider" /><div className="export-options"><div><strong>Export current configuration</strong><span>Download filter settings and signal arrays as JSON.</span></div><button className="button secondary small" onClick={exportJson}><ArrowDownToLine size={14} /> Export JSON</button></div></section>
        <section className="panel saved-list-panel"><div className="panel-heading"><div><div className="eyebrow">LOCAL LIBRARY</div><h3>Saved experiments</h3><p>{saved.length} of 30 available slots used</p></div><span className="panel-label"><Database size={13} /> Browser storage</span></div>{saved.length === 0 ? <div className="empty-state"><div className="empty-icon"><FlaskConical size={24} /></div><h3>No saved experiments yet</h3><p>Save your current filter configuration to make it available here.</p></div> : <div className="saved-list">{saved.map((item) => <div className="saved-item" key={item.id}><div className="saved-item-icon"><Activity size={17} /></div><div className="saved-item-main"><strong>{item.name}</strong><span>{new Date(item.createdAt).toLocaleString()} · α {item.alpha.toFixed(2)} · {item.values.length} samples</span></div><button className="button secondary tiny" onClick={() => restoreExperiment(item)}>Restore</button><button className="icon-button delete-button" onClick={() => deleteExperiment(item.id)} aria-label={`Delete ${item.name}`}><Trash2 size={16} /></button></div>)}</div>}</section></div>
      {saved.length >= 2 && expA && expB && statsA && statsB && (
        <section className="panel table-panel" style={{ marginTop: 16 }}>
          <div className="panel-heading">
            <div><div className="eyebrow">Experiment comparison</div><h3>Compare saved configurations</h3><p>Side-by-side numerical comparison of two saved filter runs</p></div>
          </div>
          <div className="content-grid two-col" style={{ marginBottom: 16 }}>
            <div>
              <label className="field-label" htmlFor="compare-a" style={{ marginTop: 0 }}>Experiment A</label>
              <select id="compare-a" className="select-control" value={expA.id} onChange={(e) => setCompareAId(e.target.value)}>
                {saved.map((item) => <option key={item.id} value={item.id}>{item.name} (α {item.alpha.toFixed(2)})</option>)}
              </select>
            </div>
            <div>
              <label className="field-label" htmlFor="compare-b" style={{ marginTop: 0 }}>Experiment B</label>
              <select id="compare-b" className="select-control" value={expB.id} onChange={(e) => setCompareBId(e.target.value)}>
                {saved.map((item) => <option key={item.id} value={item.id}>{item.name} (α {item.alpha.toFixed(2)})</option>)}
              </select>
            </div>
          </div>
          <div className="table-scroll">
            <table>
              <thead><tr><th>Metric</th><th>{expA.name}</th><th>{expB.name}</th></tr></thead>
              <tbody>
                <tr><td>Filter coefficient (α)</td><td>{expA.alpha.toFixed(2)}</td><td>{expB.alpha.toFixed(2)}</td></tr>
                <tr><td>Pole location (z = 1 − α)</td><td>{statsA.pole.toFixed(2)}</td><td>{statsB.pole.toFixed(2)}</td></tr>
                <tr><td>Samples</td><td>{statsA.stats.samples}</td><td>{statsB.stats.samples}</td></tr>
                <tr><td>Input range (°C)</td><td>{fmt(statsA.stats.inputRange, 3)}</td><td>{fmt(statsB.stats.inputRange, 3)}</td></tr>
                <tr><td>Filtered range (°C)</td><td className="mint-text">{fmt(statsA.stats.filteredRange, 3)}</td><td className="mint-text">{fmt(statsB.stats.filteredRange, 3)}</td></tr>
                <tr><td>Input mean step change (°C)</td><td>{fmt(statsA.stats.inputMeanStepChange, 3)}</td><td>{fmt(statsB.stats.inputMeanStepChange, 3)}</td></tr>
                <tr><td>Filtered mean step change (°C)</td><td className="mint-text">{fmt(statsA.stats.filteredMeanStepChange, 3)}</td><td className="mint-text">{fmt(statsB.stats.filteredMeanStepChange, 3)}</td></tr>
              </tbody>
            </table>
          </div>
        </section>
      )}
      <div className="info-banner"><ShieldCheck size={17} /><p><strong>Privacy note:</strong> Experiments are stored in local browser storage. They are not uploaded to a server. Clearing browser site data may remove saved experiments; export JSON to keep a separate copy.</p></div>
    </>
  );
}

export default App;
