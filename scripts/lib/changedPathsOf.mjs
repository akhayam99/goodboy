import { gitOut } from './check/gitOut.mjs';

const splitNul = ({ output }) => output.split('\0').filter((entry) => entry !== '');

export const changedPathsOf = ({ root, base }) => {
  const changed = gitOut({ root, args: ['diff', '--name-only', '-z', '--no-renames', base] });
  const untracked = gitOut({ root, args: ['ls-files', '--others', '--exclude-standard', '-z'] });
  return [...new Set([changed, untracked].flatMap((output) => splitNul({ output })))].sort();
};
