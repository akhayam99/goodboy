import { copyIndex } from './copyIndex.mjs';
import { gitOut } from './gitOut.mjs';

export const indexWithNewFiles = ({ root, path }) => {
  copyIndex({ root, path });
  gitOut({ root, args: ['add', '--intent-to-add', '.'], env: { GIT_INDEX_FILE: path } });
  return path;
};
