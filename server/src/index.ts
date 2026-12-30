import { createApp } from './app.js';
import { getJwtSecret } from './security.js';

const port = Number(process.env.PORT) || 3000;
const host = process.env.HOST || '0.0.0.0';

const { app, store } = createApp();
getJwtSecret(); // initialize (and warn about missing JWT_SECRET) at startup

const server = app.listen(port, host, () => {
  console.log(`[a2k] A2K Diamond Shop server listening on http://${host}:${port}`);
  console.log(`[a2k] user store: ${store.file}`);
});

const shutdown = (signal: string) => {
  console.log(`[a2k] ${signal} received, shutting down.`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 5000).unref();
};

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));
