import assert from 'node:assert/strict';
import { test } from 'node:test';
import { shardsByDuration } from './shardsByDuration.mjs';

const PATHS = Array.from({ length: 40 }, (_, index) => `src/ledger-core/row${index}.test.ts`);

test('puts every file in exactly one shard', () => {
  const shards = shardsByDuration({ paths: PATHS, seconds: { [PATHS[3]]: 90 }, count: 6 });
  assert.equal(shards.length, 6);
  assert.deepEqual(shards.flat().sort(), [...PATHS].sort());
});

test('keeps two slow files apart and fills the other shard first', () => {
  const shards = shardsByDuration({
    paths: PATHS,
    seconds: { [PATHS[0]]: 200, [PATHS[1]]: 200 },
    count: 3,
  });
  assert.deepEqual(
    shards.map((paths) => paths.length),
    [1, 1, 38],
  );
});

test('gives the same shards whatever order the files arrive in', () => {
  const seconds = { [PATHS[7]]: 20 };
  assert.deepEqual(
    shardsByDuration({ paths: [...PATHS].reverse(), seconds, count: 4 }),
    shardsByDuration({ paths: PATHS, seconds, count: 4 }),
  );
});

test('fills every shard when there are as many files as shards', () => {
  const shards = shardsByDuration({ paths: PATHS.slice(0, 6), seconds: {}, count: 6 });
  assert.ok(shards.every((paths) => paths.length === 1));
});
