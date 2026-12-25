const LOAD_SECONDS = 2;
const UNLISTED_SECONDS = 0.6;

export const shardsByDuration = ({ paths, seconds, count }) => {
  const weighed = paths
    .map((path) => ({ path, weight: (seconds[path] ?? UNLISTED_SECONDS) + LOAD_SECONDS }))
    .sort((left, right) => right.weight - left.weight || (left.path < right.path ? -1 : 1));
  const shards = Array.from({ length: count }, () => ({ paths: [], weight: 0 }));
  for (const { path, weight } of weighed) {
    const lightest = shards.reduce((best, shard) => (shard.weight < best.weight ? shard : best));
    lightest.paths.push(path);
    lightest.weight += weight;
  }
  return shards.map((shard) => shard.paths);
};
