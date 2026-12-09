import { describe, expect, it } from 'vitest';
import { type CatalogModel, type ProviderId } from '@goodboy/types';
import { WEIGHT_CLASSES } from '@goodboy/types/weights';
import { MODEL_CATALOGS } from '../catalogs';
import { modelWeightId } from './modelWeightId';
import { weightClassOf } from './weightClassOf';
import { WEIGHT_CLASS_BY_COST } from './weightClassByCost';
import { WEIGHT_CLASS_BY_MODEL } from './weightClassByModel';

const STATIC_PROVIDERS: ReadonlyArray<ProviderId> = [
  'anthropic',
  'codex',
  'cursor',
  'gemini',
  'copilot',
  'opencode',
  'openrouter',
  'moonshot',
];

type FindParams = {
  readonly provider: ProviderId;
  readonly key: string;
};

const modelOf = ({ provider, key }: FindParams): CatalogModel => {
  const catalog: ReadonlyArray<CatalogModel> = MODEL_CATALOGS[provider];
  const found = catalog.find((candidate) => candidate.key === key);
  if (found === undefined) {
    throw new Error(`missing ${provider}:${key}`);
  }
  return found;
};

const weightOfKey = ({ provider, key }: FindParams) =>
  weightClassOf({ model: modelOf({ provider, key }) });

describe('weightClassOf', () => {
  it('gives every catalog entry a weight, and fails when an entry has no cost', () => {
    for (const provider of STATIC_PROVIDERS) {
      for (const model of MODEL_CATALOGS[provider]) {
        const id = `${provider}:${model.key}`;
        expect(model.presentation.costTier, id).toBeDefined();
        expect(WEIGHT_CLASSES, id).toContain(weightClassOf({ model }));
      }
    }
  });

  it('reads the weight from the cost level: expensive is heavy, mid standard, cheap light', () => {
    expect(weightOfKey({ provider: 'anthropic', key: 'opus-5.5' })).toBe('heavy');
    expect(weightOfKey({ provider: 'anthropic', key: 'sonnet-5.5' })).toBe('standard');
    expect(weightOfKey({ provider: 'anthropic', key: 'haiku-5.5' })).toBe('light');
  });

  it('weighs each model on its own, so Fable and every Opus are separate heavy entries', () => {
    expect(weightOfKey({ provider: 'anthropic', key: 'fable-5.2' })).toBe('heavy');
    expect(weightOfKey({ provider: 'anthropic', key: 'opus-4.8' })).toBe('heavy');
    expect(weightOfKey({ provider: 'anthropic', key: 'sonnet-4.6' })).toBe('standard');
  });

  it('weighs each variant on its own', () => {
    expect(weightOfKey({ provider: 'codex', key: 'gpt-6.2-astra' })).toBe('heavy');
    expect(weightOfKey({ provider: 'codex', key: 'gpt-6.2-sol' })).toBe('standard');
    expect(weightOfKey({ provider: 'codex', key: 'gpt-6.1-terra' })).toBe('standard');
    expect(weightOfKey({ provider: 'codex', key: 'gpt-6-luna' })).toBe('light');
  });

  it('keeps Neon heavy and Hydrogen light on every host, as the ladder of today does', () => {
    expect(weightOfKey({ provider: 'gemini', key: 'gemini-4-neon' })).toBe('heavy');
    expect(weightOfKey({ provider: 'cursor', key: 'gemini-4-neon' })).toBe('heavy');
    expect(weightOfKey({ provider: 'gemini', key: 'gemini-4-carbon' })).toBe('standard');
    expect(weightOfKey({ provider: 'gemini', key: 'gemini-4-hydrogen' })).toBe('light');
    expect(weightOfKey({ provider: 'cursor', key: 'gemini-4-hydrogen' })).toBe('light');
    expect(weightOfKey({ provider: 'copilot', key: 'gemini-4-hydrogen' })).toBe('light');
  });

  it('keeps Flash light on Cursor and the HighSpeed model at the weight of Pro', () => {
    expect(weightOfKey({ provider: 'cursor', key: 'gemini-3.8-flash' })).toBe('light');
    expect(weightOfKey({ provider: 'moonshot', key: 'kimi-k3.1-pro-highspeed' })).toBe(
      weightOfKey({ provider: 'moonshot', key: 'kimi-k3.1-pro' }),
    );
  });

  it('lists a few exceptions, each on a real entry, with a reason and a real difference', () => {
    const entries = Object.entries(WEIGHT_CLASS_BY_MODEL);
    expect(entries).toHaveLength(10);
    for (const [id, exception] of entries) {
      const provider = STATIC_PROVIDERS.find((candidate) => id.startsWith(`${candidate}:`));
      if (provider === undefined) {
        throw new Error(`unknown provider in ${id}`);
      }
      const model = modelOf({ provider, key: id.slice(provider.length + 1) });
      expect(modelWeightId({ provider: model.provider, key: model.key })).toBe(id);
      expect(exception.reason.length, id).toBeGreaterThan(0);
      expect(weightClassOf({ model }), id).toBe(exception.weight);
      expect(WEIGHT_CLASS_BY_COST[model.presentation.costTier], id).not.toBe(exception.weight);
    }
  });

  it('lets a weight the user moved win over the exception and the cost', () => {
    const opus = modelOf({ provider: 'anthropic', key: 'opus-5.5' });
    expect(weightClassOf({ model: opus, overrides: { 'anthropic:opus-5.5': 'standard' } })).toBe(
      'standard',
    );
    const neon = modelOf({ provider: 'gemini', key: 'gemini-4-neon' });
    expect(weightClassOf({ model: neon, overrides: { 'gemini:gemini-4-neon': 'light' } })).toBe(
      'light',
    );
    expect(weightClassOf({ model: neon, overrides: {} })).toBe('heavy');
  });
});
