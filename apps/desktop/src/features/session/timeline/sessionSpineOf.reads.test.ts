// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { countedReads } from '@goodboy/types/testing';
import { bigSpineEntriesOf, spineOfFixture } from '../testing/spineFixtures';

const MOST_FOR_TWICE_THE_SIZE = 2.3;

type SizeParams = {
  readonly times: number;
};

const readsFor = ({ times }: SizeParams): number => {
  const { value: entries, reads } = countedReads({ value: bigSpineEntriesOf({ times }) });
  expect(spineOfFixture({ entries }).length).toBeGreaterThan(32 * times);
  return reads();
};

describe('sessionSpineOf on a big session', () => {
  it('reads about twice as much for twice the trees and decisions', () => {
    expect(readsFor({ times: 2 }) / readsFor({ times: 1 })).toBeLessThan(MOST_FOR_TWICE_THE_SIZE);
  });
});
