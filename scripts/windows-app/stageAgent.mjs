import { cpSync, existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { factsOf } from './factsOf.mjs';

const FAKE_AGENT = join(
  import.meta.dirname,
  '../../apps/desktop/src-tauri/tests/fixtures/fake-cli/windows',
);
const ADD_TO_PATH = `& {
  $old = [Environment]::GetEnvironmentVariable('Path', 'User')
  [Environment]::SetEnvironmentVariable('Path', "$env:NPM_FOLDER;$old", 'User')
}`;

export const stageAgent = ({ root }) => {
  const folder = join(root, 'npm di città');
  cpSync(FAKE_AGENT, folder, { recursive: true });
  factsOf({ script: ADD_TO_PATH, env: { NPM_FOLDER: folder } });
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
