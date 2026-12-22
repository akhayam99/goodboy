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
  it('no longer lists Sonnet 4.5, which Anthropic retired on November 30', () => {
    const keys = MODEL_CATALOGS.anthropic.map((model) => model.key);
    expect(keys).not.toContain('sonnet-4.5');
  });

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

  it('keeps GPT-5.6 Sol selectable but legacy, since Codex took it off its picker', () => {
    const sol = MODEL_CATALOGS.codex.find((model) => model.key === 'gpt-5.6-sol');
    expect(sol?.legacy).toBe(true);
  });

  it('defaults Sonnet 5 and Sonnet 4.6 to high effort, as Claude Code does', () => {
    for (const key of ['sonnet-5', 'sonnet-4.6']) {
      const model = MODEL_CATALOGS.anthropic.find((candidate) => candidate.key === key);
      expect(model?.defaultEffort, key).toBe('high');
    }
  });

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

  it('no longer lists the four Copilot models GitHub retired on December 14 and 18', () => {
    const keys = MODEL_CATALOGS.copilot.map((model) => model.key);
    for (const key of ['fable-5', 'gemini-3.8-flash', 'gemini-4-argon', 'kimi-k3']) {
      expect(keys).not.toContain(key);
    }
  });

  it('keeps Copilot Haiku 4.5 selectable but legacy, since only annual individual plans have it', () => {
    const haiku = MODEL_CATALOGS.copilot.find((model) => model.key === 'haiku-4.5');
    expect(haiku?.legacy).toBe(true);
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

  it('offers the six free opencode models Zen lists, with the three it dropped gone', () => {
    const cliIds = OPENCODE_CATALOG.map((model) => model.cliId);
    expect(cliIds).toEqual(
      expect.arrayContaining([
        'opencode/flint-v1.1-free',
        'opencode/muse-ember-1.1-free',
        'opencode/subq-savant-1.4-free',
      ]),
    );
  });

  it('carries the three free opencode rows read from opencode models --verbose', () => {
    const rowOf = (cliId: string) => OPENCODE_CATALOG.find((model) => model.cliId === cliId);
    expect(rowOf('opencode/hy4-flash-free')).toMatchObject({
      contextWindow: 1_048_576,
      efforts: ['high'],
    });
    expect(rowOf('opencode/iceman-free')).toMatchObject({ contextWindow: 262_144, efforts: [] });
    expect(rowOf('opencode/nemotron-3.5-super-vl-free')).toMatchObject({
      contextWindow: 1_048_576,
      efforts: ['minimal', 'low', 'medium', 'high', 'xhigh'],
    });
  });

  it('marks legacy the Cursor models its vendor page moved to Older models, and no GPT-5.6 row', () => {
    const legacyKeys = MODEL_CATALOGS.cursor
      .filter((model) => model.legacy === true)
      .map((model) => model.key);
    expect(legacyKeys).toEqual(
      expect.arrayContaining([
        'opus-5',
        'opus-4.8',
        'opus-4.7',
        'fable-5',
        'fable-5.1',
        'sonnet-5',
        'sonnet-4.6',
        'kimi-k3',
        'kimi-k2.7-code',
        'glm-5.2',
        'muse-spark-1.3',
      ]),
    );
    for (const key of ['gpt-5.6', 'gpt-5.6-terra', 'gpt-5.6-luna', 'gpt-5.3-codex']) {
      expect(legacyKeys, key).not.toContain(key);
    }
  });

  it('carries Copilot Grok 4.7, read from copilot help config on CLI 1.0.105', () => {
    const grok = MODEL_CATALOGS.copilot.find((model) => model.key === 'grok-4.7');
    expect(grok?.minCliVersion).toBe('1.0.105');
  });

  it('gates Opus 5.6 and Sonnet 5.6 on Claude Code 2.1.354 and keeps Opus 5.5 the turn default', () => {
    for (const key of ['opus-5.6', 'sonnet-5.6']) {
      const model = MODEL_CATALOGS.anthropic.find((candidate) => candidate.key === key);
      expect(model?.minCliVersion, key).toBe('2.1.354');
    }
    const defaults = MODEL_CATALOGS.anthropic.filter((model) => model.defaultTurn === true);
    expect(defaults.map((model) => model.key)).toEqual(['opus-5.5']);
  });

  it('lists Gemini Helium at 512K with an assumed price, and Neon at 512K', () => {
    const helium = MODEL_CATALOGS.gemini.find((model) => model.key === 'gemini-helium');
    const neon = MODEL_CATALOGS.gemini.find((model) => model.key === 'gemini-4-neon');
    expect(helium?.contextWindow).toBe(512_000);
    expect(neon?.contextWindow).toBe(512_000);
    const hydrogen = MODEL_CATALOGS.gemini.find((model) => model.defaultTurn === true);
    expect(hydrogen?.key).toBe('gemini-4-hydrogen');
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
