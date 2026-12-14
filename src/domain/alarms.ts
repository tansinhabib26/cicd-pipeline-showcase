/**
 * Alarm rules for rack inlet air, based on ASHRAE TC 9.9 guidance for class A1
 * equipment: a recommended range the hall should run in, and a wider allowable
 * range the equipment tolerates for short periods.
 *
 * This module has no dependencies, so the dashboard can use the same rules in
 * the browser (demo mode) as the API does on the server.
 */

export type Severity = 'ok' | 'warning' | 'critical';

export interface Reading {
  rackId: string;
  /** Inlet air temperature in °C. */
  tempC: number;
  /** Relative humidity in %. */
  humidity: number;
  /** ISO 8601 time the sensor took the reading. */
  at: string;
}

export interface Alarm {
  rackId: string;
  severity: Exclude<Severity, 'ok'>;
  code: 'TEMP_HIGH' | 'TEMP_LOW' | 'DEW_POINT_HIGH' | 'DEW_POINT_LOW' | 'RH_HIGH';
  message: string;
  value: number;
  at: string;
}

export const LIMITS = {
  temp: { recommended: [18, 27], allowable: [15, 32] },
  dewPoint: { recommended: [-9, 15], allowable: [-12, 17] },
  maxHumidity: { recommended: 60, allowable: 80 },
} as const;

/** Dew point in °C from temperature and relative humidity (Magnus formula). */
export function dewPoint(tempC: number, humidity: number): number {
  const a = 17.62;
  const b = 243.12;
  const g = Math.log(Math.max(humidity, 0.1) / 100) + (a * tempC) / (b + tempC);
  return Math.round(((b * g) / (a - g)) * 10) / 10;
}

function band(
  value: number,
  [rLow, rHigh]: readonly [number, number],
  [aLow, aHigh]: readonly [number, number],
): { severity: Severity; side: 'low' | 'high' | null } {
  if (value < aLow) return { severity: 'critical', side: 'low' };
  if (value > aHigh) return { severity: 'critical', side: 'high' };
  if (value < rLow) return { severity: 'warning', side: 'low' };
  if (value > rHigh) return { severity: 'warning', side: 'high' };
  return { severity: 'ok', side: null };
}

/** Every alarm a single reading raises. An empty list means the rack is healthy. */
export function evaluate(r: Reading): Alarm[] {
  const alarms: Alarm[] = [];
  const add = (severity: Severity, code: Alarm['code'], message: string, value: number) => {
    if (severity !== 'ok') alarms.push({ rackId: r.rackId, severity, code, message, value, at: r.at });
  };

  const t = band(r.tempC, LIMITS.temp.recommended, LIMITS.temp.allowable);
  if (t.side)
    add(
      t.severity,
      t.side === 'high' ? 'TEMP_HIGH' : 'TEMP_LOW',
      `Inlet ${r.tempC} °C is ${t.side === 'high' ? 'above' : 'below'} the ${t.severity === 'critical' ? 'allowable' : 'recommended'} range`,
      r.tempC,
    );

  const dp = dewPoint(r.tempC, r.humidity);
  const d = band(dp, LIMITS.dewPoint.recommended, LIMITS.dewPoint.allowable);
  if (d.side)
    add(
      d.severity,
      d.side === 'high' ? 'DEW_POINT_HIGH' : 'DEW_POINT_LOW',
      `Dew point ${dp} °C is ${d.side === 'high' ? 'too high (condensation risk)' : 'too low (static risk)'}`,
      dp,
    );

  if (r.humidity > LIMITS.maxHumidity.allowable)
    add('critical', 'RH_HIGH', `Humidity ${r.humidity} % is above ${LIMITS.maxHumidity.allowable} %`, r.humidity);
  else if (r.humidity > LIMITS.maxHumidity.recommended)
    add('warning', 'RH_HIGH', `Humidity ${r.humidity} % is above ${LIMITS.maxHumidity.recommended} %`, r.humidity);

  return alarms;
}

/** The worst severity in a list of alarms. */
export function worst(alarms: readonly Alarm[]): Severity {
  if (alarms.some((a) => a.severity === 'critical')) return 'critical';
  if (alarms.length) return 'warning';
  return 'ok';
}
