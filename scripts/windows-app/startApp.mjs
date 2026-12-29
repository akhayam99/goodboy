import { spawn } from 'node:child_process';
import { createServer } from 'node:net';
import { basename } from 'node:path';
import { connectPage } from './connectPage.mjs';
import { debugPortFor } from './debugPortFor.mjs';

const START_MS = 60_000;

const freePort = () =>
  new Promise((done, fail) => {
    const server = createServer();
    server.once('error', fail);
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address();
      server.close(() => done(port));
    });
  });

export const startApp = async ({ app, pageData }) => {
  const port = await freePort();
  const debugPort = debugPortFor({ exe: basename(app), port });
  const child = spawn(app, [], {
    env: { ...process.env, WEBVIEW2_USER_DATA_FOLDER: pageData },
    stdio: 'ignore',
  });
  const ended = new Promise((done, fail) => {
    child.once('exit', (code) => fail(new Error(`the app ended on its own: code ${code}`)));
    child.once('error', fail);
  });
  const page = await Promise.race([connectPage({ port, timeoutMs: START_MS }), ended]).finally(
    debugPort.close,
  );
  ended.catch(() => undefined);
  return { id: child.pid, page, kill: () => child.kill('SIGKILL') };
};
