import { spawn } from 'node:child_process';

const STAY_MS = 600_000;
const generationsLeft = Number(process.argv[2]);

process.stdout.write(`${process.pid}\n`);
if (generationsLeft > 1) {
  spawn(process.execPath, [import.meta.filename, String(generationsLeft - 1)], {
    stdio: ['ignore', 'inherit', 'ignore'],
    windowsHide: true,
  });
}
setTimeout(() => process.exit(0), STAY_MS);
