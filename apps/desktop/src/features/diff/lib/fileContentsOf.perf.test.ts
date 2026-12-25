// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { LARGE_PATCH } from '../../../app/components/MockScene/scenes/brand/largeDiffPatch';
import { fileContentsOf } from './fileContentsOf';
import { patchSectionsOf } from './patchSectionsOf';

const FRAME_MS = 16;
const FILES = 300;
const LINES_PER_FILE = 60;

const grownPatch = (): string =>
  [...patchSectionsOf({ patch: LARGE_PATCH }).values()]
    .slice(0, FILES)
    .map(
      (section) =>
        `${section}${Array.from({ length: LINES_PER_FILE }, (_, line) => `+const total${line} = amount.minor;\n`).join('')}`,
    )
    .join('');

const readAll = (patch: string): number => {
  const contentOf = fileContentsOf({ patch });
  return [...patchSectionsOf({ patch }).keys()].filter((path) => contentOf({ path }) !== null)
    .length;
};

describe('the content of a 300-file change', () => {
  it('is read inside one frame', () => {
    const patch = grownPatch();
    expect(readAll(patch)).toBe(FILES);
    const best = Math.min(
      ...Array.from({ length: 5 }, () => {
        const start = performance.now();
        readAll(patch);
        return performance.now() - start;
      }),
    );
    expect(best).toBeLessThan(FRAME_MS);
  });
});
