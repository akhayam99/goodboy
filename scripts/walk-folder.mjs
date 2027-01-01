import { execFileSync, spawnSync } from 'node:child_process';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const WALK = 'src/store/store.sqlite-folder-walk.live.test.ts';
const MUCH_OUTPUT = 256 * 1024 * 1024;

const builtTestBinary = () => {
  const lines = execFileSync(
    'cargo',
    ['test', '--locked', '--lib', '--no-run', '--message-format=json'],
    {
      cwd: resolve(ROOT, 'apps/desktop/src-tauri'),
      encoding: 'utf8',
      maxBuffer: MUCH_OUTPUT,
      stdio: ['ignore', 'pipe', 'inherit'],
    },
  ).split('\n');
  const built = lines
    .filter((line) => line.startsWith('{'))
    .map((line) => JSON.parse(line))
    .filter(({ executable }) => typeof executable === 'string')
    .at(-1);
  if (built === undefined) {
    throw new Error('cargo built no test binary');
  }
  return built.executable;
};

const { status } = spawnSync(
  'pnpm',
  ['--filter', '@goodboy/desktop', 'exec', 'vitest', 'run', '--project', 'unit', WALK],
  {
    cwd: ROOT,
    stdio: 'inherit',
    env: { ...process.env, GOODBOY_FOLDER_WALK_BIN: builtTestBinary() },
  },
);
process.exit(status ?? 1);
