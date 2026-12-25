import { describe, expect, it } from 'vitest';
import { MODEL_CATALOGS } from './catalogs';
import { catalogDescriptor } from './catalogDescriptor';
import { getProviderModelPrice } from './model-price';
import { weightClassOf } from './weights/weightClassOf';
import { OPENCODE_CATALOG } from './opencode/catalog';
import { parseLegacyId } from './parseLegacyId';
import { modelHasEffortAxis } from './modelHasEffortAxis';
import { resolveStoredModelSelection } from './resolveStoredModelSelection';

describe('catalog retirements of December 2026', () => {
  it.each(['claude-sonnet-4-5', 'sonnet-4.5'])(
    'moves a saved Sonnet 4.5 pick (%s) to the current Sonnet and reports it as legacy',
    (id) => {
      expect(resolveStoredModelSelection({ provider: 'anthropic', id })).toEqual({
        selection: { key: 'sonnet-5.5' },
        report: { kind: 'legacy', id },
      });
      expect(resolveStoredModelSelection({ provider: 'anthropic', id, effort: 'high' })).toEqual({
        selection: { key: 'sonnet-5.5', effort: 'high' },
        report: { kind: 'legacy', id },
      });
    },
  );

  it('offers no effort axis on the Kimi K2 models, which only switch thinking on or off', () => {
    const k2 = MODEL_CATALOGS.moonshot.filter((model) => model.key.startsWith('kimi-k2'));
    expect(k2.length).toBeGreaterThan(0);
    for (const model of k2) {
      expect(modelHasEffortAxis({ model }), model.key).toBe(false);
    }
  });

  it('drops a saved effort on a Kimi K2 model instead of sending one the provider refuses', () => {
    expect(
      resolveStoredModelSelection({ provider: 'moonshot', id: 'kimi-k2.6', effort: 'high' }),
    ).toEqual({ selection: { key: 'kimi-k2.6' }, report: null });
  });

  it.each([
    { id: 'claude-fable-5', key: 'fable-5.1' },
    { id: 'fable-5', key: 'fable-5.1' },
    { id: 'gemini-3.8-flash', key: 'gemini-4-hydrogen' },
    { id: 'gemini-4-argon', key: 'gemini-4-hydrogen' },
    { id: 'kimi-k3', key: 'auto' },
  ])('moves a saved Copilot $id, retired by GitHub in December, onto $key', ({ id, key }) => {
    const keys = MODEL_CATALOGS.copilot.map((model) => model.key);
    expect(keys).toContain(key);
    expect(resolveStoredModelSelection({ provider: 'copilot', id })).toEqual({
      selection: { key },
      report: { kind: 'legacy', id },
    });
  });

  it.each([
    'opencode/nemotron-3-ultra-free',
    'nemotron-3-ultra',
    'opencode/ling-3.0-flash-fin-free',
    'ling-3.0-flash-fin',
    'opencode/muse-spark-1.3-contributor-free',
    'muse-spark-1.3',
  ])('moves a saved opencode %s, gone from Zen, onto Big Pickle', (id) => {
    expect(parseLegacyId({ provider: 'opencode', id })).toEqual({ key: 'big-pickle' });
    const cliIds = OPENCODE_CATALOG.map((model) => model.cliId);
    expect(cliIds).not.toContain(id);
  });

  it.each(['openrouter/anthropic/claude-sonnet-4.5', 'sonnet-4.5'])(
    'moves a saved OpenRouter %s, retired by Anthropic, onto Sonnet 5.5',
    (id) => {
      expect(resolveStoredModelSelection({ provider: 'openrouter', id })).toEqual({
        selection: { key: 'sonnet-5.5' },
        report: { kind: 'legacy', id },
      });
    },
  );

  it('gates Opus 5.6 and Sonnet 5.6 on Claude Code 2.1.354 and keeps Opus 5.5 the turn default', () => {
    for (const key of ['opus-5.6', 'sonnet-5.6']) {
      const model = MODEL_CATALOGS.anthropic.find((candidate) => candidate.key === key);
      expect(model?.minCliVersion, key).toBe('2.1.354');
    }
    const defaults = MODEL_CATALOGS.anthropic.filter((model) => model.defaultTurn === true);
    expect(defaults.map((model) => model.key)).toEqual(['opus-5.5']);
  });

  it('prices and weighs the 5.6 pair like the 5.5 pair, one notch above it', () => {
    expect(getProviderModelPrice({ provider: 'anthropic', model: 'opus-5.6' })).toEqual(
      getProviderModelPrice({ provider: 'anthropic', model: 'opus-5.5' }),
    );
    expect(getProviderModelPrice({ provider: 'anthropic', model: 'sonnet-5.6' })).toEqual(
      getProviderModelPrice({ provider: 'anthropic', model: 'sonnet-5.5' }),
    );
    const find = (provider: 'anthropic' | 'gemini', key: string) => {
      const model = MODEL_CATALOGS[provider].find((candidate) => candidate.key === key);
      if (model == null) {
        throw new Error(`missing ${key}`);
      }
      return model;
    };
    const weights = ['opus-5.5', 'opus-5.6', 'sonnet-5.5', 'sonnet-5.6'].map(
      (key) => catalogDescriptor({ model: find('anthropic', key) }).weight,
    );
    expect(weights).toEqual([88, 89, 17, 18]);
    expect(weightClassOf({ model: find('anthropic', 'opus-5.6') })).toBe('heavy');
    expect(weightClassOf({ model: find('anthropic', 'sonnet-5.6') })).toBe('standard');
    expect(weightClassOf({ model: find('gemini', 'gemini-helium') })).toBe('light');
  });
});
