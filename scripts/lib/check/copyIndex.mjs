import { copyFileSync, existsSync, statSync, utimesSync } from 'node:fs';
import { resolve } from 'node:path';
import { gitOut } from './gitOut.mjs';

export const copyIndex = ({ root, path }) => {
  const own = resolve(root, gitOut({ root, args: ['rev-parse', '--git-path', 'index'] }));
  if (!existsSync(own)) {
    return;
  }
  const writtenAt = Math.floor(statSync(own).mtimeMs / 1000);
  copyFileSync(own, path);
  utimesSync(path, writtenAt, writtenAt);
};
