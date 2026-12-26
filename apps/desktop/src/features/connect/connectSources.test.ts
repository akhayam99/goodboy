import { describe, expect, it } from 'vitest';
import type { ConnectSource } from './connectSource';
import { CONNECT_SOURCES } from './connectSources';
import { TOKEN_SHAPES } from './tokenShapes';

const SOURCES: ReadonlyArray<readonly [string, ConnectSource]> = Object.entries(CONNECT_SOURCES);

describe('CONNECT_SOURCES', () => {
  it.each(SOURCES)('names the official page of every right of %s', (_tool, source) => {
    for (const url of [source.pageSourceUrl, source.read.sourceUrl, source.write?.sourceUrl]) {
      expect(url ?? 'https://').toMatch(/^https:\W/);
    }
    expect(source.read.rights.every((right) => right.id !== '' && right.why !== '')).toBe(true);
  });

  it('names the official page of every token shape a tool here gives out', () => {
    const own = ['github', 'gitlab', 'linear', 'sentry', 'slack'];
    expect(
      TOKEN_SHAPES.filter(
        (shape) => own.includes(shape.owner) && shape.sourceUrl?.startsWith('https://') !== true,
      ),
    ).toEqual([]);
  });
});
