// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { railSubtitles } from './railSubtitles';

const NOW_MS = Date.parse('2026-09-30T10:00:00Z');

const baseState = {
  updaterStatus: 'idle',
  storageFolders: [],
  terminalTabs: {},
  settings: {},
  storageStats: null,
} as const;

describe('railSubtitles', () => {
  it('flags an available update on General', () => {
    const subtitles = railSubtitles({
      nowMs: NOW_MS,
      state: { ...baseState, updaterStatus: 'available' },
    });

    expect(subtitles.updatesText).toBe('Update available');
    expect(subtitles.updatesTone).toBe('info');
  });

  it('reports no rows needing attention when nothing does', () => {
    const subtitles = railSubtitles({ state: baseState, nowMs: NOW_MS });

    expect(subtitles).toEqual({
      updatesText: undefined,
      updatesTone: undefined,
      storageText: undefined,
      storageTone: undefined,
    });
  });
});
