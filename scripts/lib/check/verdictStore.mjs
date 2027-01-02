import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { join, resolve } from 'node:path';
import { gitOut } from './gitOut.mjs';

const KEPT_ENTRIES = 300;

const prune = ({ folder }) => {
  const entries = readdirSync(folder)
    .filter((name) => name.endsWith('.json'))
    .map((name) => ({ name, at: statSync(join(folder, name)).mtimeMs }))
    .sort((left, right) => right.at - left.at);
  for (const { name } of entries.slice(KEPT_ENTRIES)) {
    rmSync(join(folder, name), { force: true });
    rmSync(join(folder, name.replace(/\.json$/, '.log')), { force: true });
  }
};

export const verdictStore = ({ root }) => {
  const common = resolve(root, gitOut({ root, args: ['rev-parse', '--git-common-dir'] }));
  const folder = join(common, 'goodboy-check');
  mkdirSync(folder, { recursive: true });
  const pathOf = ({ key, extension }) => join(folder, `${key}.${extension}`);
  return {
    read: ({ key, logPath }) => {
      const verdictPath = pathOf({ key, extension: 'json' });
      const keptLog = pathOf({ key, extension: 'log' });
      if (!existsSync(verdictPath) || !existsSync(keptLog)) {
        return null;
      }
      copyFileSync(keptLog, logPath);
      return JSON.parse(readFileSync(verdictPath, 'utf8'));
    },
    write: ({ key, logPath, verdict }) => {
      const verdictPath = pathOf({ key, extension: 'json' });
      const draft = `${verdictPath}.${process.pid}`;
      copyFileSync(logPath, pathOf({ key, extension: 'log' }));
      writeFileSync(draft, JSON.stringify(verdict));
      renameSync(draft, verdictPath);
      prune({ folder });
    },
    forget: ({ key }) => rmSync(pathOf({ key, extension: 'json' }), { force: true }),
  };
};
