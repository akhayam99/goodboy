import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { gitOut } from './gitOut.mjs';

const INSTALLED = ['node_modules/.modules.yaml', 'node_modules/.pnpm/lock.yaml'];

const treeOf = ({ root }) => {
  const scratch = mkdtempSync(join(tmpdir(), 'goodboy-tree-'));
  const objects = join(scratch, 'objects');
  const index = join(scratch, 'index');
  const gitPath = ({ name }) =>
    resolve(root, gitOut({ root, args: ['rev-parse', '--git-path', name] }));
  const env = {
    GIT_INDEX_FILE: index,
    GIT_OBJECT_DIRECTORY: objects,
    GIT_ALTERNATE_OBJECT_DIRECTORIES: gitPath({ name: 'objects' }),
  };
  try {
    mkdirSync(objects);
    if (existsSync(gitPath({ name: 'index' }))) {
      copyFileSync(gitPath({ name: 'index' }), index);
    }
    gitOut({ root, args: ['add', '-A'], env });
    return gitOut({ root, args: ['write-tree', '--missing-ok'], env });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
};

export const contentKeyOf = ({ root }) => {
  const hash = createHash('sha256').update(treeOf({ root })).update(process.version);
  for (const path of INSTALLED.map((name) => join(root, name))) {
    hash.update(existsSync(path) ? readFileSync(path) : 'missing');
  }
  return hash.digest('hex');
};
