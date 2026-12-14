import request from 'supertest';
import { beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

let ctx: ReturnType<typeof createApp>;
beforeEach(() => {
  ctx = createApp({ version: '1.2.3' });
});

const post = (body: object) => request(ctx.app).post('/api/readings').send(body);

describe('health endpoints', () => {
  it('reports health and version', async () => {
    const res = await request(ctx.app).get('/healthz');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok', version: '1.2.3' });
  });

  it('goes not-ready during shutdown', async () => {
    expect((await request(ctx.app).get('/readyz')).status).toBe(200);
    ctx.setReady(false);
    expect((await request(ctx.app).get('/readyz')).status).toBe(503);
  });

  it('sets security headers and hides the framework', async () => {
    const res = await request(ctx.app).get('/healthz');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toContain("default-src 'self'");
    expect(res.headers['x-powered-by']).toBeUndefined();
  });
});

describe('readings and alarms', () => {
  it('stores a reading and returns its alarms', async () => {
    const res = await post({ rackId: 'A01', tempC: 29, humidity: 40 });
    expect(res.status).toBe(201);
    expect(res.body.severity).toBe('warning');
    expect(res.body.alarms[0].code).toBe('TEMP_HIGH');
  });

  it('rejects invalid readings with a list of problems', async () => {
    const res = await post({ rackId: 'x', tempC: 'hot' });
    expect(res.status).toBe(400);
    expect(res.body.errors.length).toBeGreaterThanOrEqual(2);
  });

  it('rejects malformed JSON', async () => {
    const res = await request(ctx.app).post('/api/readings').set('content-type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
  });

  it('lists racks in order and keeps only the latest reading', async () => {
    await post({ rackId: 'B02', tempC: 22, humidity: 40 });
    await post({ rackId: 'A01', tempC: 22, humidity: 40 });
    await post({ rackId: 'A01', tempC: 35, humidity: 40 });
    const res = await request(ctx.app).get('/api/racks');
    expect(res.body.map((r: { rackId: string }) => r.rackId)).toEqual(['A01', 'B02']);
    expect(res.body[0].severity).toBe('critical');
    expect(res.body[0].history).toBeUndefined();
  });

  it('returns one rack with its history, or 404', async () => {
    await post({ rackId: 'A01', tempC: 22, humidity: 40 });
    await post({ rackId: 'A01', tempC: 23, humidity: 40 });
    const res = await request(ctx.app).get('/api/racks/A01');
    expect(res.body.history).toHaveLength(2);
    expect((await request(ctx.app).get('/api/racks/Z99')).status).toBe(404);
  });

  it('lists active alarms across racks', async () => {
    await post({ rackId: 'A01', tempC: 22, humidity: 40 });
    await post({ rackId: 'A02', tempC: 40, humidity: 20 });
    const res = await request(ctx.app).get('/api/alarms');
    expect(res.body).toHaveLength(1);
    expect(res.body[0]).toMatchObject({ rackId: 'A02', severity: 'critical' });
  });
});

describe('metrics', () => {
  it('exposes Prometheus metrics', async () => {
    await post({ rackId: 'A01', tempC: 40, humidity: 20 });
    await post({ rackId: 'bad' });
    const res = await request(ctx.app).get('/metrics');
    expect(res.type).toBe('text/plain');
    expect(res.text).toContain('rackwatch_info{version="1.2.3"} 1');
    expect(res.text).toContain('rackwatch_readings_total 1');
    expect(res.text).toContain('rackwatch_readings_rejected_total 1');
    expect(res.text).toContain('rackwatch_inlet_temperature_celsius{rack="A01"} 40');
    expect(res.text).toContain('rackwatch_active_alarms{severity="critical"} 1');
  });
});

describe('static files', () => {
  it('serves the dashboard and returns JSON 404s', async () => {
    const page = await request(ctx.app).get('/');
    expect(page.status).toBe(200);
    expect(page.text).toContain('RackWatch');
    const missing = await request(ctx.app).get('/nope');
    expect(missing.status).toBe(404);
    expect(missing.body).toEqual({ error: 'not found' });
  });
});
