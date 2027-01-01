import { execFileSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

type GitParams = Readonly<{
  cwd: string;
  args: ReadonlyArray<string>;
}>;

type WriteParams = Readonly<{
  folder: string;
  files: Readonly<Record<string, string>>;
}>;

type FolderParams = Readonly<{ folder: string }>;

type BareParams = Readonly<{ name: string }>;

export type WalkDisk = Readonly<{
  root: string;
  projects: string;
  env: Readonly<Record<string, string>>;
  git: (params: GitParams) => string;
  write: (params: WriteParams) => void;
  filesOf: (params: FolderParams) => Readonly<Record<string, string>>;
  openBare: (params: BareParams) => Readonly<{ path: string; url: string }>;
  close: () => void;
}>;

const HOST = 'https://git.acme.test/';

const gitConfigOf = ({ folder }: FolderParams): string =>
  [
    '[user]',
    '  name = Dana Reyes',
    '  email = dana@acme.dev',
    '[commit]',
    '  gpgsign = false',
    `[url "file://${folder}/"]`,
    `  insteadOf = ${HOST}`,
    '',
  ].join('\n');

export const openWalkDisk = (): WalkDisk => {
  const root = realpathSync(mkdtempSync(join(tmpdir(), 'folder-walk-')));
  const [projects, hosted, temp] = ['projects', 'hosted', 'temp'].map((name) => join(root, name));
  if (projects === undefined || hosted === undefined || temp === undefined) {
    throw new Error('the walk has three folders');
  }
  for (const folder of [projects, hosted, temp]) {
    mkdirSync(folder);
  }
  const config = join(root, 'gitconfig');
  writeFileSync(config, gitConfigOf({ folder: hosted }));
  const env = { GIT_CONFIG_GLOBAL: config, GIT_CONFIG_NOSYSTEM: '1', TMPDIR: temp };
  const git = ({ cwd, args }: GitParams): string =>
    execFileSync('git', [...args], {
      cwd,
      encoding: 'utf8',
      env: { ...process.env, ...env },
      stdio: ['ignore', 'pipe', 'pipe'],
    }).trim();
  return {
    root,
    projects,
    env,
    git,
    write: ({ folder, files }) => {
      for (const [name, text] of Object.entries(files)) {
        const path = join(folder, name);
        mkdirSync(dirname(path), { recursive: true });
        writeFileSync(path, text);
      }
    },
    filesOf: ({ folder }) =>
      Object.fromEntries(
        readdirSync(folder, { recursive: true, withFileTypes: true })
          .filter((entry) => entry.isFile())
          .map((entry) => join(entry.parentPath, entry.name))
          .filter((path) => !path.startsWith(join(folder, '.git', '/')))
          .map((path) => [path.slice(folder.length + 1), readFileSync(path, 'utf8')] as const)
          .sort(([left], [right]) => left.localeCompare(right)),
      ),
    openBare: ({ name }) => {
      const path = join(hosted, `${name}.git`);
      if (!existsSync(path)) {
        git({ cwd: hosted, args: ['init', '--quiet', '--bare', path] });
      }
      return { path, url: `${HOST}${name}.git` };
    },
    close: () => rmSync(root, { recursive: true, force: true }),
  };
};
