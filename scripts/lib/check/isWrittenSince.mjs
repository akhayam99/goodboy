import { lstatSync } from 'node:fs';
import { join } from 'node:path';
import { gitOut } from './gitOut.mjs';

export const isWrittenSince = ({ root, time }) =>
  gitOut({ root, args: ['ls-files', '-co', '--exclude-standard', '-z'] })
    .split('\0')
    .some((path) => {
      const found = lstatSync(join(root, path), { throwIfNoEntry: false });
      return path !== '' && found !== undefined && found.ctimeMs >= time;
    });
