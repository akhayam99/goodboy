import { describe, expect, it } from 'vitest';
import { capCues } from './capCues';
import type { DemoCue } from './directorTypes';

const cueAt = ({ atMs }: { readonly atMs: number }): DemoCue => ({ atMs, apply: () => undefined });

describe('capCues', () => {
  it('leaves a short timeline alone', () => {
    const cues = [cueAt({ atMs: 0 }), cueAt({ atMs: 2500 })];

    expect(capCues({ cues })).toBe(cues);
  });

  it('squeezes a long timeline to the cap and keeps the order', () => {
    const cues = [cueAt({ atMs: 400 }), cueAt({ atMs: 5000 }), cueAt({ atMs: 12000 })];

    const capped = capCues({ cues });

    expect(capped.map((cue) => cue.atMs)).toEqual([100, 1250, 3000]);
  });
});
