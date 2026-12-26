import { describe, expect, it } from 'vitest';
import { defaultHiddenModels, MODEL_CATALOGS } from '@goodboy/core/providers';
import { weightViewOf } from './weightViewOf';

describe('weightViewOf', () => {
  it('puts every model of the catalog in one place only', () => {
    const view = weightViewOf({
      providers: ['anthropic', 'codex'],
      hidden: defaultHiddenModels(),
      weights: null,
    });
    const shown = [...view.columns.flatMap((column) => column.rows), ...view.off, ...view.olderOff];

    expect(shown).toHaveLength(MODEL_CATALOGS.anthropic.length + MODEL_CATALOGS.codex.length);
    expect(new Set(shown.map((row) => `${row.provider}:${row.key}`)).size).toBe(shown.length);
  });

  it('shows an older version you turned on in its column, with the newest ones', () => {
    const view = weightViewOf({
      providers: ['anthropic'],
      hidden: { anthropic: [] },
      weights: null,
    });

    expect(view.off).toEqual([]);
    expect(view.olderOff).toEqual([]);
    expect(view.columns[0]?.rows.some((row) => row.isOlder)).toBe(true);
  });

  it('marks a model you moved and puts it in the column you chose', () => {
    const view = weightViewOf({
      providers: ['anthropic'],
      hidden: defaultHiddenModels(),
      weights: { 'anthropic:opus-5.6': 'light' },
    });

    const light = view.columns.find((column) => column.weight === 'light');
    expect(light?.rows.find((row) => row.key === 'opus-5.6')?.isMoved).toBe(true);
  });
});
