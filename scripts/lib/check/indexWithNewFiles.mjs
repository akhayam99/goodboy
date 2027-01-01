import { copyFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gitOut } from './gitOut.mjs';

export const indexWithNewFiles = ({ root, path }) => {
  copyFileSync(resolve(root, gitOut({ root, args: ['rev-parse', '--git-path', 'index'] })), path);
  gitOut({ root, args: ['add', '--intent-to-add', '.'], env: { GIT_INDEX_FILE: path } });
  return path;
};
