import { describe, expect, it } from 'vitest';
import {
  calculateSignalStats, filterSignal, frequencyResponse, impulseResponse,
  parseSignalInput, stepResponse, validateAlpha,
} from '../src/engine/filterMath';

describe('first-order IIR low-pass filter', () => {
  it('calculates the greenhouse example with first-sample initialisation', () => {
    const values = [25.0, 25.8, 24.7, 25.2, 27.0, 25.1];
    const result = filterSignal(values, 0.2);
    const actual = result.output.map((point) => point.value);
    expect(actual[0]).toBe(25);
    expect(actual[1]).toBeCloseTo(25.16, 10);
    expect(actual[2]).toBeCloseTo(25.068, 10);
    expect(actual[3]).toBeCloseTo(25.0944, 10);
    expect(actual[4]).toBeCloseTo(25.47552, 10);
    expect(actual[5]).toBeCloseTo(25.400416, 10);
  });

  it('passes a constant signal unchanged', () => {
    const result = filterSignal([18, 18, 18, 18], 0.25);
    expect(result.output.map((point) => point.value)).toEqual([18, 18, 18, 18]);
  });

  it('approaches a step value monotonically for alpha in (0, 1]', () => {
    const response = stepResponse(0.2, 12).map((point) => point.value);
    expect(response[0]).toBeCloseTo(0.2, 10);
    response.slice(1).forEach((value, index) => {
      expect(value).toBeGreaterThan(response[index]);
      expect(value).toBeLessThan(1);
    });
  });

  it('produces a decaying impulse response for alpha 0.2', () => {
    const response = impulseResponse(0.2, 4).map((point) => point.value);
    expect(response[0]).toBeCloseTo(0.2, 10);
    expect(response[1]).toBeCloseTo(0.16, 10);
    expect(response[2]).toBeCloseTo(0.128, 10);
    expect(response[3]).toBeCloseTo(0.1024, 10);
  });

  it('has unity DC gain and alpha/(2-alpha) Nyquist magnitude', () => {
    const response = frequencyResponse(0.2, 101);
    expect(response[0].magnitude).toBeCloseTo(1, 10);
    expect(response.at(-1)?.magnitude).toBeCloseTo(0.2 / 1.8, 10);
  });

  it('places the pole at 1-alpha', () => {
    expect(filterSignal([1, 2], 0.2).pole).toBeCloseTo(0.8, 10);
    expect(filterSignal([1, 2], 1).pole).toBe(0);
  });

  it('verifies step response equals cumulative sum of impulse response', () => {
    const alpha = 0.25;
    const h = impulseResponse(alpha, 15).map((p) => p.value);
    const s = stepResponse(alpha, 15).map((p) => p.value);
    let runningSum = 0;
    h.forEach((val, idx) => {
      runningSum += val;
      expect(s[idx]).toBeCloseTo(runningSum, 10);
    });
    expect(runningSum).toBeCloseTo(1 - Math.pow(1 - alpha, 15), 10);
  });
});

describe('input validation and statistics', () => {
  it('parses comma, semicolon and whitespace separated numbers', () => {
    expect(parseSignalInput('1, 2; 3\n4')).toEqual([1, 2, 3, 4]);
  });

  it('rejects too few, non-finite and excessive samples', () => {
    expect(() => parseSignalInput('4')).toThrow(/at least two/);
    expect(() => parseSignalInput('1, bad, 3')).toThrow(/finite number/);
    expect(() => parseSignalInput(Array.from({ length: 501 }, () => '1').join(', '))).toThrow(/500/);
  });

  it('rejects alpha outside the supported range', () => {
    expect(() => validateAlpha(0)).toThrow();
    expect(() => validateAlpha(1.1)).toThrow();
    expect(() => validateAlpha(Number.NaN)).toThrow();
  });

  it('calculates ranges and average absolute step changes', () => {
    const stats = calculateSignalStats([1, 3, 2], [1, 2, 2]);
    expect(stats.inputRange).toBe(2);
    expect(stats.filteredRange).toBe(1);
    expect(stats.inputMeanStepChange).toBe(1.5);
    expect(stats.filteredMeanStepChange).toBe(0.5);
  });
});
