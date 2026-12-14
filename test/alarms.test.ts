import { describe, expect, it } from 'vitest';
import { dewPoint, evaluate, worst, type Reading } from '../src/domain/alarms.js';

const reading = (tempC: number, humidity = 45): Reading => ({ rackId: 'A01', tempC, humidity, at: '2026-12-14T09:00:00.000Z' });
const codes = (r: Reading) => evaluate(r).map((a) => `${a.code}:${a.severity}`);

describe('dewPoint', () => {
  it.each([
    [20, 50, 9.3],
    [25, 60, 16.7],
    [30, 100, 30],
  ])('%s °C at %s %% RH is about %s °C', (t, rh, expected) => {
    expect(dewPoint(t, rh)).toBeCloseTo(expected, 0);
  });
});

describe('evaluate', () => {
  it('raises nothing inside the recommended range', () => {
    expect(evaluate(reading(22))).toEqual([]);
  });

  it.each([
    [18, []],
    [27, []],
    [27.1, ['TEMP_HIGH:warning']],
    [32, ['TEMP_HIGH:warning']],
    [32.1, ['TEMP_HIGH:critical']],
    [17.9, ['TEMP_LOW:warning']],
    [14.9, ['TEMP_LOW:critical']],
  ])('inlet %s °C gives %j', (t, expected) => {
    expect(codes(reading(t, 40)).filter((c) => c.startsWith('TEMP'))).toEqual(expected);
  });

  it('warns on humidity above 60 % and is critical above 80 %', () => {
    expect(codes(reading(20, 65))).toContain('RH_HIGH:warning');
    expect(codes(reading(20, 85))).toContain('RH_HIGH:critical');
  });

  it('flags condensation risk when the dew point is too high', () => {
    expect(codes(reading(26, 70))).toContain('DEW_POINT_HIGH:critical');
  });

  it('flags static risk when the air is very dry', () => {
    expect(codes(reading(18, 5))).toContain('DEW_POINT_LOW:critical');
  });

  it('copies rack and time onto every alarm', () => {
    const [alarm] = evaluate(reading(35));
    expect(alarm).toMatchObject({ rackId: 'A01', at: '2026-12-14T09:00:00.000Z', value: 35 });
  });
});

describe('worst', () => {
  it('picks the most severe alarm', () => {
    expect(worst([])).toBe('ok');
    expect(worst(evaluate(reading(28)))).toBe('warning');
    expect(worst([...evaluate(reading(28)), ...evaluate(reading(40))])).toBe('critical');
  });
});
