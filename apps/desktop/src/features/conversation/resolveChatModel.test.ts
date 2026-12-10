// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { MODEL_CATALOGS } from '@goodboy/core/providers';
import { resolveChatModel } from './resolveChatModel';

describe('resolveChatModel', () => {
  it('turns a claude model key into the cli id and its default effort', () => {
    expect(resolveChatModel({ provider: 'anthropic', modelKey: 'opus-5.5' })).toEqual({
      model: 'claude-opus-5-5',
      effort: 'medium',
    });
  });

  it('reads the codex effort out of the reasoning config', () => {
    expect(resolveChatModel({ provider: 'codex', modelKey: 'gpt-5.6-sol' })).toEqual({
      model: 'gpt-5.6-sol',
      effort: 'low',
    });
  });

  it('refuses a key the catalog does not know', () => {
    expect(() => resolveChatModel({ provider: 'anthropic', modelKey: 'sonnet-0' })).toThrow(
      'unknown model key',
    );
  });

  it('puts the effort of a Cursor chat in the model id, never in a flag', () => {
    expect(resolveChatModel({ provider: 'cursor', modelKey: 'auto' })).toEqual({ model: 'auto' });
    const withEffort = MODEL_CATALOGS.cursor.find(
      (model) =>
        model.provider === 'cursor' && new Set(model.combos.map((combo) => combo.effort)).size > 2,
    );
    if (withEffort?.provider !== 'cursor') {
      throw new Error('no cursor model with an effort axis');
    }
    const low = resolveChatModel({ provider: 'cursor', modelKey: withEffort.key, effort: 'low' });
    const high = resolveChatModel({ provider: 'cursor', modelKey: withEffort.key, effort: 'high' });
    expect(low.model).not.toBe(high.model);
    expect(low.effort).toBe('low');
    expect(high.effort).toBe('high');
  });

  it('says when the Cursor model it picked needs Max Mode', () => {
    const needsMax = MODEL_CATALOGS.cursor.flatMap((model) =>
      model.provider === 'cursor' && model.combos[0]?.maxMode === true ? [model.key] : [],
    );
    expect(needsMax.length).toBeGreaterThan(0);
    for (const modelKey of needsMax) {
      expect(resolveChatModel({ provider: 'cursor', modelKey }).isMaxMode, modelKey).toBe(true);
    }
    expect(resolveChatModel({ provider: 'cursor', modelKey: 'auto' }).isMaxMode).toBeUndefined();
  });

  it('refuses a Cursor key the catalog does not know', () => {
    expect(() => resolveChatModel({ provider: 'cursor', modelKey: 'nope-9' })).toThrow(
      'unknown model key',
    );
  });

  it('only ever hands the CLI a model id the Rust value check accepts', () => {
    const accepted = /^[A-Za-z0-9._:][A-Za-z0-9._:-]*$/;
    for (const model of MODEL_CATALOGS.cursor) {
      if (model.provider !== 'cursor') {
        continue;
      }
      for (const combo of model.combos) {
        expect(combo.slug, model.key).toMatch(accepted);
      }
      expect(resolveChatModel({ provider: 'cursor', modelKey: model.key }).model).toMatch(accepted);
    }
  });
});
