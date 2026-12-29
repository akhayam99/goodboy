import { execFileSync } from 'node:child_process';

const TIMEOUT_MS = 60_000;

export const factsOf = ({ script, env = {} }) => {
  const text = execFileSync(
    'powershell.exe',
    [
      '-NoProfile',
      '-NonInteractive',
      '-Command',
      `$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [Text.Encoding]::UTF8
$facts = @(${script})
ConvertTo-Json -Compress -Depth 3 -InputObject $facts`,
    ],
    { encoding: 'utf8', env: { ...process.env, ...env }, timeout: TIMEOUT_MS },
  );
  return JSON.parse(text);
};
