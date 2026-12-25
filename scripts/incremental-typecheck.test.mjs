import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  statSync,
  symlinkSync,
  utimesSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { after, beforeEach, describe, it } from 'node:test';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TSC = join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc');
const LABEL = 'packages/shared/src/label.ts';
const EXTRA = 'apps/shell/src/extra.ts';

const TREE = {
  'tsconfig.base.json': readFileSync(join(ROOT, 'tsconfig.base.json'), 'utf8'),
  'packages/shared/package.json': JSON.stringify({
    name: '@acme/shared',
    exports: { '.': './src/label.ts' },
  }),
  [LABEL]: "export const label = (): string => 'Harborline';\n",
  'apps/shell/tsconfig.json': JSON.stringify({
    extends: '../../tsconfig.base.json',
    compilerOptions: { noEmit: true, types: [] },
    include: ['src'],
  }),
  [EXTRA]: 'export const extra = 1;\n',
  'apps/shell/src/main.ts':
    "import { label } from '@acme/shared';\nimport { extra } from './extra';\nexport const size: number = label().length + extra;\n",
};

const folders = [];

const makeTree = () => {
  const root = mkdtempSync(join(tmpdir(), 'incremental-typecheck-'));
  folders.push(root);
  for (const [path, text] of Object.entries(TREE)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  mkdirSync(join(root, 'apps/shell/node_modules/@acme'), { recursive: true });
  symlinkSync(join(root, 'packages/shared'), join(root, 'apps/shell/node_modules/@acme/shared'));
  return root;
};

const typecheck = ({ root }) => {
  const run = spawnSync(process.execPath, [TSC, '--noEmit', '-p', 'apps/shell'], {
    cwd: root,
    encoding: 'utf8',
  });
  return { isGreen: run.status === 0, output: run.stdout };
};

const infoPath = ({ root }) => join(root, 'apps/shell/tsconfig.tsbuildinfo');

after(() => {
  for (const folder of folders) {
    rmSync(folder, { recursive: true, force: true });
  }
});

describe('the incremental typecheck never replays an old green', () => {
  let root = '';

  beforeEach(() => {
    root = makeTree();
    assert.equal(typecheck({ root }).isGreen, true);
    assert.equal(existsSync(infoPath({ root })), true);
  });

  it('goes red on a type error in a dependency package, and green once it is fixed', () => {
    writeFileSync(join(root, LABEL), 'export const label = (): number => 7;\n');
    assert.match(typecheck({ root }).output, /main\.ts.*error TS2339/);
    assert.equal(typecheck({ root }).isGreen, false);
    writeFileSync(join(root, LABEL), TREE[LABEL]);
    assert.equal(typecheck({ root }).isGreen, true);
  });

  it('goes red when an imported file is deleted', () => {
    rmSync(join(root, EXTRA));
    assert.match(typecheck({ root }).output, /main\.ts.*error TS2307/);
  });

  it('goes red when a branch change swaps a file and keeps its size and time', () => {
    const { atime, mtime, size } = statSync(join(root, EXTRA));
    writeFileSync(join(root, EXTRA), 'export const extra ="";\n');
    utimesSync(join(root, EXTRA), atime, mtime);
    assert.equal(statSync(join(root, EXTRA)).size, size);
    assert.match(typecheck({ root }).output, /main\.ts.*error TS2322/);
  });

  it('goes red when the compiler options get stricter', () => {
    writeFileSync(join(root, EXTRA), 'export const extra = 1;\nconst spare = 2;\n');
    assert.equal(typecheck({ root }).isGreen, true);
    const config = JSON.parse(TREE['apps/shell/tsconfig.json']);
    config.compilerOptions.noUnusedLocals = true;
    writeFileSync(join(root, 'apps/shell/tsconfig.json'), JSON.stringify(config));
    assert.match(typecheck({ root }).output, /extra\.ts.*error TS6133/);
  });

  it('goes red behind a build info file that was cut short', () => {
    const text = readFileSync(infoPath({ root }), 'utf8');
    writeFileSync(infoPath({ root }), text.slice(0, text.length / 2));
    writeFileSync(join(root, LABEL), 'export const label = (): number => 7;\n');
    assert.equal(typecheck({ root }).isGreen, false);
  });
});

describe('the build info files', () => {
  it('stay out of git', () => {
    assert.match(readFileSync(join(ROOT, '.gitignore'), 'utf8'), /^\*\.tsbuildinfo$/m);
  });

  it('are written by every package that shares the base config', () => {
    assert.equal(JSON.parse(TREE['tsconfig.base.json']).compilerOptions.incremental, true);
  });
});
