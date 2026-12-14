import { createApp } from './app.js';

const port = Number(process.env.PORT ?? 8080);
const { app, setReady } = createApp();

const server = app.listen(port, () => {
  console.log(JSON.stringify({ level: 'info', msg: 'listening', port, version: process.env.APP_VERSION ?? 'dev' }));
});

// Graceful shutdown: stop taking traffic, finish open requests, then exit.
for (const signal of ['SIGTERM', 'SIGINT'] as const) {
  process.on(signal, () => {
    setReady(false);
    console.log(JSON.stringify({ level: 'info', msg: 'shutting down', signal }));
    server.close(() => process.exit(0));
    setTimeout(() => process.exit(1), 10_000).unref();
  });
}
