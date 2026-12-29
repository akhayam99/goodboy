import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { factsOf } from './factsOf.mjs';

const FOLDER = 'bin';
const PROGRAM = 'goodboy.exe';
const ANSWER_MS = 30_000;
const PROPERTIES = `(Get-Item -LiteralPath $env:PROGRAM).VersionInfo | ForEach-Object {
  [pscustomobject]@{ name = $_.ProductName; version = $_.ProductVersion }
}`;

export const agentProgramOf = ({ folder }) => {
  const own = join(folder, FOLDER);
  const program = join(own, PROGRAM);
  if (!existsSync(program)) {
    return null;
  }
  const [properties] = factsOf({ script: PROPERTIES, env: { PROGRAM: program } });
  return {
    files: readdirSync(own),
    name: properties.name,
    version: properties.version,
    help: execFileSync(program, ['query', 'linear', '--help'], {
      encoding: 'utf8',
      timeout: ANSWER_MS,
    }),
  };
};
