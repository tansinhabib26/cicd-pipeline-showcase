import type { Store } from './store.js';

/** Prometheus text format, so the app can be scraped like real infrastructure. */
export function metrics(store: Store, version: string): string {
  const lines = [
    '# HELP rackwatch_info Build information.',
    '# TYPE rackwatch_info gauge',
    `rackwatch_info{version="${version}"} 1`,
    '# HELP rackwatch_readings_total Readings accepted.',
    '# TYPE rackwatch_readings_total counter',
    `rackwatch_readings_total ${store.counters.readings}`,
    '# HELP rackwatch_readings_rejected_total Readings rejected as invalid.',
    '# TYPE rackwatch_readings_rejected_total counter',
    `rackwatch_readings_rejected_total ${store.counters.rejected}`,
    '# HELP rackwatch_inlet_temperature_celsius Latest inlet temperature per rack.',
    '# TYPE rackwatch_inlet_temperature_celsius gauge',
    ...store.list().map((r) => `rackwatch_inlet_temperature_celsius{rack="${r.rackId}"} ${r.latest.tempC}`),
    '# HELP rackwatch_active_alarms Active alarms by severity.',
    '# TYPE rackwatch_active_alarms gauge',
    ...(['warning', 'critical'] as const).map(
      (s) => `rackwatch_active_alarms{severity="${s}"} ${store.alarms().filter((a) => a.severity === s).length}`,
    ),
  ];
  return lines.join('\n') + '\n';
}
