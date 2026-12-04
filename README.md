# SignalLab — Interactive Digital Filter Design & Analysis

SignalLab is a browser-based Applied Mathematics project that demonstrates a first-order digital IIR low-pass filter using a smart-greenhouse temperature-monitoring example. It combines a signal simulator, mathematical derivation workspace, response visualisations, stability analysis and local experiment management.

**Live Web Application:** [https://waveanalyzer.netlify.app/](https://waveanalyzer.netlify.app/)

## Features

- Load illustrative greenhouse, stable, isolated-spike or rapidly varying sample sequences.
- Enter a custom sequence (2–500 finite numeric samples).
- Adjust the filter coefficient `alpha` and immediately recalculate the output.
- Compare original and filtered sequences in an interactive chart.
- Inspect the recurrence equation, Z-transform derivation and transfer function.
- Visualise the impulse response, step response and frequency magnitude response.
- Inspect the real-axis pole relative to the unit circle.
- Review basic descriptive signal statistics.
- Save experiments in browser local storage, restore them later, and compare two saved configurations side-by-side.
- Export filtered readings as CSV and experiment configuration as JSON.
- Run automated tests for the mathematical engine.

## Technology

- React 18 + TypeScript
- Vite
- Recharts for interactive plots
- KaTeX for mathematical notation
- Vitest for mathematical unit tests
- Lucide React icons

## Requirements

- Node.js 20.19+ or 22.12+ recommended for Vite 6.
- npm 10+ recommended.
- A modern browser.

## Run locally

1. Extract the project ZIP.
2. Open a terminal in the `signallab` folder.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Start the development server:

   ```bash
   npm run dev
   ```

5. Open the local URL printed by Vite (normally `http://localhost:5173`).

## Validate the project

Run mathematical tests:

```bash
npm test
```

Create a production build:

```bash
npm run build
```

Preview the production build:

```bash
npm run preview
```

## Mathematical model

The selected first-order causal IIR low-pass filter is defined by

```text
y[n] = alpha*x[n] + (1-alpha)*y[n-1]
```

For zero initial conditions, its transfer function is

```text
H(z) = Y(z)/X(z) = alpha / (1 - (1-alpha)z^-1)
```

The impulse response is

```text
h[n] = alpha*(1-alpha)^n*u[n]
```

The unit-step response is

```text
s[n] = [1 - (1-alpha)^(n+1)]*u[n]
```

The frequency response is evaluated at `z = exp(j*omega)`. The pole is `z = 1-alpha`. For the supported setting `0 < alpha <= 1`, the pole lies in `[0, 1)` and the causal filter is BIBO stable.

## Initial-condition convention

Two related but distinct conventions are used deliberately:

1. **Finite sensor record in the simulator:** the first output sample is initialised as `y[0] = x[0]`. This avoids an artificial zero-output transient at the start of a supplied temperature sequence.
2. **Transfer function and standard impulse/step responses:** these are zero-state system characteristics, derived under zero initial conditions. Their formulas are not the same as a finite record initialised from its first measured sample.

Keeping these conventions distinct is mathematically important.

## Understanding the filter coefficient

- A smaller `alpha` gives more weight to the previous output. This generally gives stronger smoothing and a slower response to a sustained change.
- A larger `alpha` gives more weight to the current measurement. This follows changes faster but provides less smoothing.
- `alpha = 1` makes the output equal to the current input (no smoothing).

The simulator constrains `alpha` to `0.05` through `1.00` for practical interactive exploration.

## Project limitations

- The greenhouse temperature sequences are illustrative educational data, not measurements from a physical greenhouse.
- The application is a mathematical simulation and does not connect to physical sensors or operate ventilation/cooling hardware.
- A low-pass filter attenuates rapid changes whether they are noise or genuine events. It cannot independently determine whether a spike is erroneous.
- A filter coefficient appropriate for deployment should be selected and evaluated using real sensor data, sampling intervals and application response requirements.
- The simple signal statistics are descriptive. They are not estimates of noise-removal accuracy unless a known clean reference signal is available.
- Experiments are stored in browser local storage. Clearing site data can remove them; use JSON export to keep a separate copy.

## Suggested project structure

```text
signallab/
├── public/
│   └── datasets/
├── src/
│   ├── components/
│   │   ├── MathFormula.tsx
│   │   ├── PolePlot.tsx
│   │   └── SignalPlot.tsx
│   ├── engine/
│   │   └── filterMath.ts
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
├── tests/
│   └── filterMath.test.ts
├── index.html
├── package.json
├── tsconfig*.json
└── vite.config.ts
```

## License

MIT. See `LICENSE`.
