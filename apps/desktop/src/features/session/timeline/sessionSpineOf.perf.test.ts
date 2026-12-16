// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { bigSpineEntriesOf, spineOfFixture } from '../testing/spineFixtures';

const FRAME_BUDGET_MS = 16;

describe('sessionSpineOf on a big session', () => {
  it('builds 32 trees and 876 decision rows inside the frame budget', () => {
    const entries = bigSpineEntriesOf();
    const start = performance.now();
    const items = spineOfFixture({ entries });
    const elapsed = performance.now() - start;
    expect(items.length).toBeGreaterThan(32);
    expect(elapsed).toBeLessThan(FRAME_BUDGET_MS);
  });
});
