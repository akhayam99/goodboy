// @vitest-environment node
import { readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..', '..', '..', '..');

const ROOTS = ['apps/desktop/src', 'packages/core/src'] as const;

const PRESET_READERS: ReadonlyArray<string> = [
  'apps/desktop/src/store/runtime/auto/admission/readAdmissionSnapshot.ts',
  'packages/core/src/auto/index.ts',
  'packages/core/src/auto/leadEval/leadEvalAdmissionOf.ts',
  'packages/core/src/auto/levelGate.ts',
  'packages/core/src/auto/permissions.ts',
];

const NON_GATE_AREAS: ReadonlyArray<string> = [
  'apps/desktop/src/store/runtime/auto/childRouting/',
  'apps/desktop/src/store/slices/workflowRouting/',
  'packages/core/src/providers/',
  'packages/core/src/auto/jobs.ts',
  'packages/core/src/auto/roles.ts',
  'packages/core/src/auto/roleCapabilities.ts',
  'packages/core/src/auto/roleToolFlags.ts',
  'packages/core/src/auto/kickoff.ts',
  'packages/core/src/auto/slotRungs.ts',
];

const READS_LEVEL = /\bAutoLevel\b|readAutoLevel|levelGateOf|LEAD_PERMISSION_PRESETS|\bautoLevel\b/;

type WalkParams = { readonly dir: string };

const sourcesIn = ({ dir }: WalkParams): ReadonlyArray<string> =>
  readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((entry) => {
    const path = `${dir}/${entry.name}`;
    if (entry.isDirectory()) {
      return entry.name === 'node_modules' ? [] : sourcesIn({ dir: path });
    }
    const isSource = /\.tsx?$/.test(entry.name) && !/\.(test|spec)\.tsx?$/.test(entry.name);
    return isSource ? [path] : [];
  });

const SOURCES = ROOTS.flatMap((dir) => sourcesIn({ dir }));

const textOf = (path: string): string => readFileSync(join(ROOT, path), 'utf8');

describe('the level decides only how much is asked', () => {
  it('reads the preset table in the gate, its rows and two seeds', () => {
    const readers = SOURCES.filter((path) => textOf(path).includes('LEAD_PERMISSION_PRESETS'));
    expect([...readers].sort()).toEqual(PRESET_READERS);
  });

  it('keeps the level out of model choice, provider, tier and writing', () => {
    const offenders = SOURCES.filter(
      (path) =>
        NON_GATE_AREAS.some((area) => path.startsWith(area)) && READS_LEVEL.test(textOf(path)),
    );
    expect(offenders).toEqual([]);
  });

  it('compares an initiative level only where the pull request row is built and in the eval oracle', () => {
    const offenders = SOURCES.filter((path) => {
      const text = textOf(path);
      return text.includes('AutoLevel') && /\blevel\s*(?:>=|<=|>|<)\s*\w/.test(text);
    });
    expect(offenders).toEqual([
      'packages/core/src/auto/leadEval/leadEvalLevelProbe.ts',
      'packages/core/src/auto/pullRequestReach.ts',
    ]);
  });
});
