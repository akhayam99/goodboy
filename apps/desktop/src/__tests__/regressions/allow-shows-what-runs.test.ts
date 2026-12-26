// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = fileURLToPath(new URL('../..', import.meta.url));

const ALLOWS = /\b(?:allowAndContinue|allowWithRule)\(|\busePermissionAsk\(\{/;

const READS_WHOLE: Readonly<Record<string, string>> = {
  'features/permissions/hooks/usePermissionAsk/index.ts': 'isWhole',
  'features/permissions/components/PermissionRequestCard/index.tsx': '<CommandToAllow',
  'features/session/components/SessionOverviewPane/NeedsYouPermission/index.tsx': '<CommandToAllow',
  'features/commands/map/leadAllow.ts': 'isAskReadWhole',
  'features/companion/actions/answerPermission.ts': 'isShownWholeOnPhone',
};

const DELIVERS_A_GIVEN_ANSWER: ReadonlySet<string> = new Set([
  'features/companion/actions/redeliverPermission.ts',
  'store/slices/permissions/index.ts',
]);

const filesThatAllow = (): ReadonlyArray<string> =>
  readdirSync(SRC, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
    .map((entry) => relative(SRC, join(entry.parentPath, entry.name)))
    .filter((path) => !/\.test\.|testing\/|__tests__|MockScene/.test(path))
    .filter((path) => ALLOWS.test(readFileSync(join(SRC, path), 'utf8')))
    .filter((path) => !DELIVERS_A_GIVEN_ANSWER.has(path));

describe('every place that allows a request', () => {
  it('is in the list of places that hold it until all of it is shown', () => {
    expect([...filesThatAllow()].sort()).toEqual(Object.keys(READS_WHOLE).sort());
  });

  it.each(Object.entries(READS_WHOLE))('%s asks %s', (path, gate) => {
    expect(readFileSync(join(SRC, path), 'utf8')).toContain(gate);
  });
});
