import { existsSync, readFileSync } from 'node:fs';
import { cp } from 'node:fs/promises';
import { join } from 'node:path';
import { check } from './check.mjs';
import { factsOf } from './factsOf.mjs';

const FAKE_AGENT = join(
  import.meta.dirname,
  '../../apps/desktop/src-tauri/tests/fixtures/fake-cli/windows',
);
const ADD_TO_PATH = `& {
  $old = [Environment]::GetEnvironmentVariable('Path', 'User')
  [Environment]::SetEnvironmentVariable('Path', "$env:NPM_FOLDER;$old", 'User')
}`;

const ASK_IT = `& {
  $env:Path = [Environment]::GetEnvironmentVariable('Path', 'User') + ';' + $env:Path
  (Get-Command claude.cmd).Source
  claude.cmd --version
}`;

export const stageAgent = async ({ root }) => {
  const folder = join(root, 'npm di città');
  await cp(FAKE_AGENT, folder, { recursive: true });
  factsOf({ script: ADD_TO_PATH, env: { NPM_FOLDER: folder } });
  const [found, version] = factsOf({ script: ASK_IT });
  check({
    isTrue: found === join(folder, 'claude.cmd') && version?.includes('Claude Code') === true,
    problem: `the agent of the test is ${found}, and says ${version}`,
  });
  const notes = join(folder, 'claude', 'calls.jsonl');
  return {
    folder,
    calls: () =>
      existsSync(notes)
        ? readFileSync(notes, 'utf8')
            .trim()
            .split('\n')
            .map((line) => JSON.parse(line))
        : [],
  };
};
