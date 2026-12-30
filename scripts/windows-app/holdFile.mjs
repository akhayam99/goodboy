import { spawn } from 'node:child_process';
import { once } from 'node:events';

const HOLD = [
  '-NoProfile',
  '-NonInteractive',
  '-Command',
  `$held = [IO.File]::Open($env:HELD_FILE, 'Open', 'Read', 'None'); 'held'; [Console]::In.ReadLine(); $held.Dispose()`,
];

export const holdFile = async ({ file }) => {
  const holder = spawn('powershell.exe', HOLD, {
    env: { ...process.env, HELD_FILE: file },
    stdio: ['pipe', 'pipe', 'inherit'],
  });
  const gone = once(holder, 'exit');
  const [said] = await Promise.race([once(holder.stdout, 'data'), gone]);
  if (!String(said).includes('held')) {
    throw new Error(`nothing holds ${file}: ${said}`);
  }
  return {
    letGo: async () => {
      holder.stdin.end('\n');
      await gone;
    },
  };
};
