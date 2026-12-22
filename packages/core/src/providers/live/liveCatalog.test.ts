import { afterEach, describe, expect, it } from 'vitest';
import { orchestratorModelPool } from '../../orchestrator/orchestratorModelPool';
import { candidateInputsOf } from '../candidates/candidateFixtures';
import { catalogDescriptor } from '../catalogDescriptor';
import { catalogModelForId } from '../catalogModelForId';
import { MODEL_CATALOGS } from '../catalogs';
import { getProviderModelPrice } from '../model-price';
import { rankedWeightModels } from '../weights/rankedWeightModels';
import { weightClassOf } from '../weights/weightClassOf';
import { MAX_LIVE_MODELS, setLiveModels } from './liveCatalog';
import { unknownListedIds } from './unknownListedIds';

afterEach(() => {
  setLiveModels({ providerId: 'cursor', ids: [] });
  setLiveModels({ providerId: 'opencode', ids: [] });
});

describe('unknownListedIds', () => {
  it('keeps an id the catalog does not know and drops the ones it does', () => {
    expect(
      unknownListedIds({
        providerId: 'cursor',
        listed: ['auto', 'composer-2.5', 'harborline-fast', 'harborline-fast'],
      }),
    ).toEqual(['harborline-fast', 'harborline-fast']);
  });

  it('still counts an id that already became a runtime row', () => {
    setLiveModels({ providerId: 'cursor', ids: ['harborline-fast'] });
    expect(unknownListedIds({ providerId: 'cursor', listed: ['auto', 'harborline-fast'] })).toEqual(
      ['harborline-fast'],
    );
  });

  it('counts an unknown id of a provider that builds no rows, and returns none for an oversized list', () => {
    expect(
      unknownListedIds({ providerId: 'copilot', listed: ['auto', 'northwind-luna-9'] }),
    ).toEqual(['northwind-luna-9']);
    const many = Array.from({ length: MAX_LIVE_MODELS + 1 }, (_, index) => `acme-model-${index}`);
    expect(unknownListedIds({ providerId: 'cursor', listed: many })).toEqual([]);
  });
});

describe('runtime Cursor rows', () => {
  it('make an unknown listed slug selectable, light and unpriced', () => {
    expect(catalogModelForId({ provider: 'cursor', modelId: 'harborline-fast' })).toBeNull();
    setLiveModels({ providerId: 'cursor', ids: ['harborline-fast'] });
    const row = catalogModelForId({ provider: 'cursor', modelId: 'harborline-fast' });
    expect(row).toMatchObject({
      key: 'harborline-fast',
      label: 'Harborline Fast',
      isRuntime: true,
      combos: [{ slug: 'harborline-fast', effort: null, thinking: false }],
    });
    expect(row === null ? null : weightClassOf({ model: row })).toBe('light');
    expect(getProviderModelPrice({ provider: 'cursor', model: 'harborline-fast' })).toBeNull();
    expect(
      catalogDescriptor({ model: MODEL_CATALOGS.cursor.find((m) => m.isRuntime === true)! })
        .contextWindow,
    ).toBe(128_000);
  });

  it('never enter a weight ranking or the Lead pool', () => {
    setLiveModels({ providerId: 'cursor', ids: ['harborline-fast'] });
    const context = candidateInputsOf({ on: ['cursor'] });
    for (const weight of ['light', 'standard', 'heavy'] as const) {
      const keys = rankedWeightModels({
        provider: 'cursor',
        weight,
        canUseThinker: true,
        context: { ...context, hidden: {} },
      }).map((model) => model.key);
      expect(keys, weight).not.toContain('harborline-fast');
    }
    const pool = orchestratorModelPool({
      availability: {
        connectedProviders: ['cursor'],
        coolingDownProviders: [],
        budgetBlockedProviders: [],
        isSessionBudgetBlocked: false,
        isRunBudgetBlocked: false,
        nowMs: 0,
      },
      hidden: null,
    });
    expect(pool.map((option) => option.model)).not.toContain('harborline-fast');
  });

  it('go away when the list no longer names them', () => {
    setLiveModels({ providerId: 'cursor', ids: ['harborline-fast'] });
    setLiveModels({ providerId: 'cursor', ids: [] });
    expect(MODEL_CATALOGS.cursor.some((model) => model.isRuntime === true)).toBe(false);
  });
});

describe('runtime opencode rows', () => {
  it('are built only for free ids and keep the cli id the list printed', () => {
    setLiveModels({
      providerId: 'opencode',
      ids: ['opencode/acme-flash-free', 'opencode/northwind-pro'],
    });
    const rows = MODEL_CATALOGS.opencode.filter((model) => model.isRuntime === true);
    expect(rows.map((model) => model.key)).toEqual(['acme-flash-free']);
    expect(rows[0]).toMatchObject({
      cliId: 'opencode/acme-flash-free',
      label: 'Acme Flash',
      efforts: [],
    });
    expect(
      catalogModelForId({ provider: 'opencode', modelId: 'opencode/acme-flash-free' })?.key,
    ).toBe('acme-flash-free');
  });
});
