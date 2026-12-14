import { describe, expect, it } from 'vitest';
import { Store } from '../src/store.js';

describe('Store', () => {
  it('keeps a bounded history per rack', () => {
    const store = new Store(3);
    for (let i = 0; i < 5; i++) store.add({ rackId: 'A01', tempC: 20 + i, humidity: 40, at: new Date(i * 1000).toISOString() });
    const rack = store.get('A01');
    expect(rack?.history.map((h) => h.tempC)).toEqual([22, 23, 24]);
    expect(store.counters.readings).toBe(5);
  });

  it('clears everything', () => {
    const store = new Store();
    store.add({ rackId: 'A01', tempC: 40, humidity: 20, at: new Date().toISOString() });
    expect(store.alarms()).toHaveLength(1);
    store.clear();
    expect(store.list()).toEqual([]);
  });
});
