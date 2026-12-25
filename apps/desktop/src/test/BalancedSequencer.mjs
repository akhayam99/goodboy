import { readFileSync } from 'node:fs';
import { relative, sep } from 'node:path';
import { BaseSequencer } from 'vitest/node';
import { shardsByDuration } from '../../../../scripts/lib/shardsByDuration.mjs';

const SECONDS = JSON.parse(readFileSync(new URL('./slow-tests.json', import.meta.url), 'utf8'));

export class BalancedSequencer extends BaseSequencer {
  pathOf(file) {
    return relative(this.ctx.config.root, file.moduleId).split(sep).join('/');
  }

  async shard(files) {
    const { index, count } = this.ctx.config.shard;
    const paths = files.map((file) => this.pathOf(file));
    const chosen = new Set(shardsByDuration({ paths, seconds: SECONDS, count })[index - 1]);
    return files.filter((file) => chosen.has(this.pathOf(file)));
  }

  async sort(files) {
    const sorted = await super.sort(files);
    if (this.ctx.config.shard === undefined) {
      return sorted;
    }
    return sorted.sort(
      (left, right) => (SECONDS[this.pathOf(right)] ?? 0) - (SECONDS[this.pathOf(left)] ?? 0),
    );
  }
}
