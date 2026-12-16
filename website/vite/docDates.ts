import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import type { Plugin } from 'vite';

type Params = {
  readonly root: string;
};

const ID = 'virtual:doc-dates';
const RESOLVED_ID = `\0${ID}`;
const DOCS = 'docs/features';
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const AREA = /^docs\/features\/([a-z0-9-]+)\.md$/;

const readDates = ({ root }: Params): Record<string, string> => {
  const repo = resolve(root, '..');
  const log = (() => {
    try {
      return execFileSync('git', ['log', '--format=%cs', '--name-only', '--', DOCS], {
        cwd: repo,
        encoding: 'utf8',
        maxBuffer: 64 * 1024 * 1024,
      });
    } catch {
      return '';
    }
  })();
  const dates: Record<string, string> = {};
  let current = '';
  log.split('\n').forEach((line) => {
    if (DATE.test(line)) {
      current = line;
      return;
    }
    const area = line.match(AREA)?.[1];
    if (area === undefined || current === '' || dates[area] !== undefined) {
      return;
    }
    dates[area] = current;
  });
  return dates;
};

export const docDates = ({ root }: Params): Plugin => ({
  name: 'goodboy-doc-dates',
  resolveId: (id) => (id === ID ? RESOLVED_ID : null),
  load: (id) =>
    id === RESOLVED_ID ? `export const DOC_DATES = ${JSON.stringify(readDates({ root }))};` : null,
});
