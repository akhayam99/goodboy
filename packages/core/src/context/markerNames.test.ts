import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { MARKER_NAMES } from './markerNames';

const CORE_SRC = join(__dirname, '..');
const SCANNED_FOLDERS = ['context', 'auto', 'workflows', 'github'];
const NAME_RE = /<<\/?([a-z][a-z-]*)/g;
const ARTIFACT_BODY_NAMES: ReadonlySet<string> = new Set([
  'summary',
  'question',
  'note',
  'step',
  'facts',
  'metrics',
  'timeline',
  'compare',
  'bars',
  'pagebreak',
  'ok',
  'warn',
  'fail',
  'todo',
  'name',
]);

type FolderParams = {
  readonly folder: string;
};

const sourcesOf = ({ folder }: FolderParams): ReadonlyArray<string> =>
  readdirSync(join(CORE_SRC, folder), { withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.ts$/.test(entry.name) && !/\.test\./.test(entry.name))
    .map((entry) => join(CORE_SRC, folder, entry.name));

const namesIn = ({ file }: { readonly file: string }): ReadonlyArray<string> =>
  [...readFileSync(file, 'utf8').matchAll(NAME_RE)].map((match) => match[1] ?? '');

describe('marker names', () => {
  it('lists every name once', () => {
    const all = Object.values(MARKER_NAMES).flat();
    expect(new Set(all).size).toBe(all.length);
  });

  it('knows every marker name the parsers and prompts write', () => {
    const known: ReadonlySet<string> = new Set(Object.values(MARKER_NAMES).flat());
    const unknown = new Set<string>();
    for (const folder of SCANNED_FOLDERS) {
      for (const file of sourcesOf({ folder })) {
        for (const name of namesIn({ file })) {
          if (!known.has(name) && !ARTIFACT_BODY_NAMES.has(name)) {
            unknown.add(`${name} in ${file.slice(CORE_SRC.length + 1)}`);
          }
        }
      }
    }
    expect([...unknown]).toEqual([]);
  });
});
