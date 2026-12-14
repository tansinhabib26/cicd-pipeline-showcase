import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseReading } from './domain/validate.js';
import { metrics } from './metrics.js';
import { Store } from './store.js';

const here = path.dirname(fileURLToPath(import.meta.url));

export interface AppOptions {
  store?: Store;
  version?: string;
  /** Folder with the dashboard files. */
  publicDir?: string;
  /** Folder with the compiled domain code the dashboard imports. */
  domainDir?: string;
}

export function createApp(opts: AppOptions = {}) {
  const store = opts.store ?? new Store();
  const version = opts.version ?? process.env.APP_VERSION ?? 'dev';
  const app = express();
  let ready = true;

  app.disable('x-powered-by');
  app.use((_req, res, next) => {
    res.set({
      'X-Content-Type-Options': 'nosniff',
      'X-Frame-Options': 'DENY',
      'Referrer-Policy': 'no-referrer',
      'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:",
    });
    next();
  });
  app.use(express.json({ limit: '10kb' }));

  app.get('/healthz', (_req, res) => {
    res.json({ status: 'ok', version });
  });
  app.get('/readyz', (_req, res) => {
    res.status(ready ? 200 : 503).json({ ready });
  });
  app.get('/metrics', (_req, res) => {
    res.type('text/plain; version=0.0.4').send(metrics(store, version));
  });

  app.get('/api/racks', (_req, res) => {
    res.json(store.list().map(({ history: _h, ...r }) => r));
  });
  app.get('/api/racks/:id', (req, res) => {
    const rack = store.get(req.params.id);
    if (!rack) return void res.status(404).json({ error: 'rack not found' });
    res.json(rack);
  });
  app.get('/api/alarms', (_req, res) => {
    res.json(store.alarms());
  });
  app.post('/api/readings', (req, res) => {
    const parsed = parseReading(req.body);
    if (!parsed.ok) {
      store.counters.rejected++;
      return void res.status(400).json({ errors: parsed.errors });
    }
    const status = store.add(parsed.reading);
    res.status(201).json({ rackId: status.rackId, severity: status.severity, alarms: status.alarms });
  });

  app.use('/lib', express.static(opts.domainDir ?? path.join(here, 'domain')));
  app.use(express.static(opts.publicDir ?? path.join(here, '..', 'public')));

  app.use((_req, res) => {
    res.status(404).json({ error: 'not found' });
  });
  app.use((err: Error & { status?: number }, _req: Request, res: Response, _next: NextFunction) => {
    const status = err.status && err.status < 500 ? err.status : 500;
    res.status(status).json({ error: status === 500 ? 'internal error' : err.message });
  });

  return { app, store, setReady: (v: boolean) => (ready = v) };
}
