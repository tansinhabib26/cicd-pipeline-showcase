import { describe, expect, it } from 'vitest';
import { parseReading } from '../src/domain/validate.js';

describe('parseReading', () => {
  it('accepts a valid reading and normalises the time', () => {
    const r = parseReading({ rackId: 'B04', tempC: 24.5, humidity: 40, at: '2026-12-14T09:00:00+02:00' });
    expect(r).toEqual({ ok: true, reading: { rackId: 'B04', tempC: 24.5, humidity: 40, at: '2026-12-14T07:00:00.000Z' } });
  });

  it('fills in the time when it is missing', () => {
    const r = parseReading({ rackId: 'B04', tempC: 24.5, humidity: 40 });
    expect(r.ok && Date.parse(r.reading.at)).toBeGreaterThan(0);
  });

  it.each([
    [null, 3],
    ['text', 3],
    [{ rackId: 'rack-1', tempC: 20, humidity: 40 }, 1],
    [{ rackId: 'A01', tempC: '20', humidity: 40 }, 1],
    [{ rackId: 'A01', tempC: 200, humidity: 40 }, 1],
    [{ rackId: 'A01', tempC: 20, humidity: 140 }, 1],
    [{ rackId: 'A01', tempC: Number.NaN, humidity: 40 }, 1],
    [{ rackId: 'A01', tempC: 20, humidity: 40, at: 'yesterday' }, 1],
  ])('rejects %j with %i error(s)', (body, n) => {
    const r = parseReading(body);
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.errors).toHaveLength(n);
  });
});
