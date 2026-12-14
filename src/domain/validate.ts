import type { Reading } from './alarms.js';

/** Check an untrusted request body. Returns the reading, or a list of problems. */
export function parseReading(body: unknown): { ok: true; reading: Reading } | { ok: false; errors: string[] } {
  const errors: string[] = [];
  const b = (typeof body === 'object' && body !== null ? body : {}) as Record<string, unknown>;

  const rackId = b.rackId;
  if (typeof rackId !== 'string' || !/^[A-Z]\d{2}$/.test(rackId)) errors.push('rackId must look like "A01"');

  const tempC = b.tempC;
  if (typeof tempC !== 'number' || !Number.isFinite(tempC) || tempC < -40 || tempC > 85)
    errors.push('tempC must be a number from -40 to 85');

  const humidity = b.humidity;
  if (typeof humidity !== 'number' || !Number.isFinite(humidity) || humidity < 0 || humidity > 100)
    errors.push('humidity must be a number from 0 to 100');

  let at = new Date().toISOString();
  if (b.at !== undefined) {
    if (typeof b.at !== 'string' || Number.isNaN(Date.parse(b.at))) errors.push('at must be an ISO 8601 time');
    else at = new Date(b.at).toISOString();
  }

  if (errors.length) return { ok: false, errors };
  return { ok: true, reading: { rackId: rackId as string, tempC: tempC as number, humidity: humidity as number, at } };
}
