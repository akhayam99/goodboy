import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { copyIndex } from './copyIndex.mjs';
import { envThatCounts } from './envThatCounts.mjs';
import { gitOut } from './gitOut.mjs';
import { unseenByGit } from './unseenByGit.mjs';

const INSTALLED = ['node_modules', 'website/node_modules'].flatMap((folder) => [
  `${folder}/.modules.yaml`,
  `${folder}/.pnpm/lock.yaml`,
]);
const INSTALL_TIME = /^.*\bprunedAt\b.*$/m;

const treeOf = ({ root }) => {
  const scratch = mkdtempSync(join(tmpdir(), 'goodboy-tree-'));
  const objects = join(scratch, 'objects');
  const index = join(scratch, 'index');
  const env = {
    GIT_INDEX_FILE: index,
    GIT_OBJECT_DIRECTORY: objects,
    GIT_ALTERNATE_OBJECT_DIRECTORIES: resolve(
      root,
      gitOut({ root, args: ['rev-parse', '--git-path', 'objects'] }),
    ),
  };
  try {
    mkdirSync(objects);
    copyIndex({ root, path: index });
    gitOut({ root, args: ['add', '-A'], env });
    return gitOut({ root, args: ['write-tree', '--missing-ok'], env });
  } finally {
    rmSync(scratch, { recursive: true, force: true });
  }
};

const textOf = ({ path }) => (existsSync(path) ? readFileSync(path, 'utf8') : 'missing');

export const contentKeyOf = ({ root, env = process.env, now = new Date() }) =>
  createHash('sha256')
    .update(
      JSON.stringify([
        treeOf({ root }),
        [process.version, process.platform, process.arch],
        now.toDateString(),
        envThatCounts({ env }),
        INSTALLED.map((path) => textOf({ path: join(root, path) }).replace(INSTALL_TIME, '')),
        unseenByGit({ root }).map((path) => [path, textOf({ path: join(root, path) })]),
      ]),
    )
    .digest('hex');
