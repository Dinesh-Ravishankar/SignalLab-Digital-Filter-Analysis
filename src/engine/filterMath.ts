export interface SignalPoint {
  sample: number;
  value: number;
}

export interface FilterResult {
  input: SignalPoint[];
  output: SignalPoint[];
  alpha: number;
  pole: number;
}

export interface FrequencyPoint {
  frequency: number;
  magnitude: number;
  magnitudeDb: number;
  phase: number;
}

/**
 * First-order causal IIR low-pass filter:
 * y[n] = alpha*x[n] + (1-alpha)*y[n-1]
 *
 * The default initialisation y[0] = x[0] avoids an artificial start-up
 * transient for finite sensor records. Transfer-function responses below
 * are zero-state responses and are computed independently.
 */
export function filterSignal(values: number[], alpha: number): FilterResult {
  validateSignal(values);
  validateAlpha(alpha);

  const output: SignalPoint[] = [];
  let previousOutput = values[0];

  values.forEach((value, index) => {
    const filtered = index === 0
      ? value
      : alpha * value + (1 - alpha) * previousOutput;
    output.push({ sample: index, value: filtered });
    previousOutput = filtered;
  });

  return {
    input: values.map((value, sample) => ({ sample, value })),
    output,
    alpha,
    pole: 1 - alpha,
  };
}

export function impulseResponse(alpha: number, length = 30): SignalPoint[] {
  validateAlpha(alpha);
  validateLength(length);
  const pole = 1 - alpha;
  return Array.from({ length }, (_, n) => ({
    sample: n,
    value: alpha * Math.pow(pole, n),
  }));
}

export function stepResponse(alpha: number, length = 30): SignalPoint[] {
  validateAlpha(alpha);
  validateLength(length);
  const pole = 1 - alpha;
  return Array.from({ length }, (_, n) => ({
    sample: n,
    value: 1 - Math.pow(pole, n + 1),
  }));
}

/** Frequency response of H(z)=alpha/[1-(1-alpha)z^-1]. */
export function frequencyResponse(alpha: number, points = 101): FrequencyPoint[] {
  validateAlpha(alpha);
  if (!Number.isInteger(points) || points < 2 || points > 4097) {
    throw new RangeError('Frequency response requires between 2 and 4097 points.');
  }

  const pole = 1 - alpha;
  return Array.from({ length: points }, (_, index) => {
    const omega = (Math.PI * index) / (points - 1);
    const real = 1 - pole * Math.cos(omega);
    const imaginary = pole * Math.sin(omega);
    const denominatorMagnitude = Math.hypot(real, imaginary);
    const magnitude = alpha / denominatorMagnitude;
    return {
      frequency: index / (2 * (points - 1)),
      magnitude,
      magnitudeDb: 20 * Math.log10(Math.max(magnitude, 1e-12)),
      phase: -Math.atan2(imaginary, real),
    };
  });
}

export function transferFunctionDescription(alpha: number): string {
  validateAlpha(alpha);
  const pole = 1 - alpha;
  return `H(z) = ${formatNumber(alpha)} / (1 - ${formatNumber(pole)} z⁻¹)`;
}

export function calculateSignalStats(values: number[], filtered: number[]) {
  validateSignal(values);
  if (filtered.length !== values.length) {
    throw new RangeError('Input and filtered arrays must have the same length.');
  }
  const mean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const filteredMean = filtered.reduce((sum, value) => sum + value, 0) / filtered.length;
  const range = (items: number[]) => Math.max(...items) - Math.min(...items);
  const meanAbsoluteChange = (items: number[]) => {
    if (items.length < 2) return 0;
    return items.slice(1).reduce((sum, value, index) => sum + Math.abs(value - items[index]), 0) / (items.length - 1);
  };
  return {
    samples: values.length,
    mean,
    filteredMean,
    inputRange: range(values),
    filteredRange: range(filtered),
    inputMeanStepChange: meanAbsoluteChange(values),
    filteredMeanStepChange: meanAbsoluteChange(filtered),
  };
}

export function parseSignalInput(text: string): number[] {
  const tokens = text
    .split(/[\s,;]+/)
    .map((token) => token.trim())
    .filter(Boolean);
  if (tokens.length < 2) {
    throw new Error('Enter at least two numeric samples.');
  }
  if (tokens.length > 500) {
    throw new Error('A maximum of 500 samples is supported.');
  }
  const values = tokens.map(Number);
  if (values.some((value) => !Number.isFinite(value))) {
    throw new Error('Every sample must be a finite number. Check the input for invalid values.');
  }
  return values;
}

export function validateAlpha(alpha: number): void {
  if (!Number.isFinite(alpha) || alpha <= 0 || alpha > 1) {
    throw new RangeError('Alpha must be greater than 0 and less than or equal to 1.');
  }
}

function validateSignal(values: number[]): void {
  if (!Array.isArray(values) || values.length < 2) {
    throw new RangeError('A signal must contain at least two samples.');
  }
  if (values.length > 500) {
    throw new RangeError('A maximum of 500 samples is supported.');
  }
  if (values.some((value) => !Number.isFinite(value))) {
    throw new TypeError('Signal samples must all be finite numbers.');
  }
}

function validateLength(length: number): void {
  if (!Number.isInteger(length) || length < 1 || length > 500) {
    throw new RangeError('Response length must be an integer between 1 and 500.');
  }
}

function formatNumber(value: number): string {
  return Number(value.toPrecision(6)).toString();
}
