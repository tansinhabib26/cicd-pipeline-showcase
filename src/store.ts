import { evaluate, worst, type Alarm, type Reading, type Severity } from './domain/alarms.js';

export interface RackStatus {
  rackId: string;
  latest: Reading;
  severity: Severity;
  alarms: Alarm[];
  history: Reading[];
}

/** In-memory store: the latest readings per rack and a short history. */
export class Store {
  private racks = new Map<string, RackStatus>();
  readonly counters = { readings: 0, rejected: 0 };

  constructor(private readonly historySize = 60) {}

  add(r: Reading): RackStatus {
    const prev = this.racks.get(r.rackId);
    const history = [...(prev?.history ?? []), r].slice(-this.historySize);
    const alarms = evaluate(r);
    const status: RackStatus = { rackId: r.rackId, latest: r, severity: worst(alarms), alarms, history };
    this.racks.set(r.rackId, status);
    this.counters.readings++;
    return status;
  }

  list(): RackStatus[] {
    return [...this.racks.values()].sort((a, b) => a.rackId.localeCompare(b.rackId));
  }

  get(id: string): RackStatus | undefined {
    return this.racks.get(id);
  }

  alarms(): Alarm[] {
    return this.list().flatMap((r) => r.alarms);
  }

  clear(): void {
    this.racks.clear();
  }
}
