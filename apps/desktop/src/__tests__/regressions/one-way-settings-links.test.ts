// @vitest-environment node
import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative } from 'path';
import { describe, expect, it } from 'vitest';

const FEATURES = join(__dirname, '..', '..', 'features');
const WORKFLOWS = join(FEATURES, 'workflows');

const OPENS_SETTINGS = /openSettings\(/;

const WORKFLOW_PANELS_THAT_OPEN_SETTINGS: ReadonlyArray<string> = [];

const listSources = (dir: string, acc: string[] = []): string[] => {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      listSources(full, acc);
    } else if (/\.tsx?$/.test(entry) && !/\.test\.tsx?$/.test(entry)) {
      acc.push(full);
    }
  }
  return acc;
};

const filesMatching = ({ root, pattern }: { readonly root: string; readonly pattern: RegExp }) =>
  listSources(root)
    .filter((file) => pattern.test(readFileSync(file, 'utf8')))
    .map((file) => relative(root, file).split('\\').join('/'))
    .sort();

describe('links between Settings and Workflows go one way', () => {
  it('the Workflows panels that open Settings can only shrink', () => {
    const found = filesMatching({ root: WORKFLOWS, pattern: OPENS_SETTINGS });
    const extra = found.filter((file) => !WORKFLOW_PANELS_THAT_OPEN_SETTINGS.includes(file));
    const gone = WORKFLOW_PANELS_THAT_OPEN_SETTINGS.filter((file) => !found.includes(file));
    expect(
      extra,
      'A Workflows panel must not open Settings. A page links one way, never back.',
    ).toEqual([]);
    expect(gone, 'These no longer open Settings: remove them from the list.').toEqual([]);
  });

  it('matches the way to open Settings, and nothing else', () => {
    expect(OPENS_SETTINGS.test('openSettings({ tab })')).toBe(true);
    expect(OPENS_SETTINGS.test('openSettingsLabel')).toBe(false);
  });
});
