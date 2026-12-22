import { describe, expect, it } from 'vitest';
import type { CatalogModel, ProviderId } from '@goodboy/types';
import { MODEL_CATALOGS } from '../catalogs';
import { latestInGroup } from '../latestInGroup';
import { defaultHiddenModels } from './defaultHiddenModels';
import { newestModelKeys } from './newestModelKeys';

const LEAD_PROVIDERS: ReadonlyArray<ProviderId> = [
  'anthropic',
  'codex',
  'cursor',
  'gemini',
  'copilot',
];

describe('newestModelKeys', () => {
  it('turns on only the newest version of each line and variant on the five Lead providers', () => {
    const newest = LEAD_PROVIDERS.map((provider) => newestModelKeys({ provider }).length);
    const total = LEAD_PROVIDERS.map((provider) => MODEL_CATALOGS[provider].length);
    expect(newest).toEqual([4, 4, 21, 4, 12]);
    expect(total).toEqual([15, 12, 34, 7, 19]);
    const on = newest.reduce((sum, count) => sum + count, 0);
    const all = total.reduce((sum, count) => sum + count, 0);
    expect([on, all - on]).toEqual([45, 42]);
  });

  it('names Fable 5.2, Opus 5.6, Sonnet 5.6 and Haiku 5.5 on Claude, and no older version', () => {
    expect([...newestModelKeys({ provider: 'anthropic' })].sort()).toEqual([
      'fable-5.2',
      'haiku-5.5',
      'opus-5.6',
      'sonnet-5.6',
    ]);
  });

  it('keeps each variant of a line as its own newest model', () => {
    expect([...newestModelKeys({ provider: 'codex' })].sort()).toEqual([
      'gpt-6-luna',
      'gpt-6.1-terra',
      'gpt-6.2-sol',
      'gpt-6.3-astra',
    ]);
  });

  it('never turns on a legacy model, and the newest has the highest order of its line', () => {
    for (const provider of LEAD_PROVIDERS) {
      for (const key of newestModelKeys({ provider })) {
        const catalog: ReadonlyArray<CatalogModel> = MODEL_CATALOGS[provider];
        const model = catalog.find((candidate) => candidate.key === key);
        expect(model?.legacy, `${provider}:${key}`).not.toBe(true);
        const line = latestInGroup({
          provider,
          group: model?.presentation.group ?? '',
          checkpoint: model?.presentation.checkpoint,
        });
        expect(line[0]?.key, `${provider}:${key}`).toBe(key);
      }
    }
  });
});

describe('defaultHiddenModels', () => {
  it('hides every older version and keeps the newest of each line visible', () => {
    const hidden = defaultHiddenModels();
    expect(hidden.anthropic).toContain('opus-5');
    expect(hidden.anthropic).toContain('sonnet-4.6');
    expect(hidden.anthropic).toContain('opus-5.5');
    expect(hidden.anthropic).not.toContain('opus-5.6');
    expect(hidden.anthropic).not.toContain('fable-5.2');
    expect(hidden.codex).toContain('gpt-6.1-sol');
    expect(hidden.codex).not.toContain('gpt-6.2-sol');
  });

  it('hides exactly the models that are not the newest of their line', () => {
    const hidden = defaultHiddenModels();
    for (const provider of LEAD_PROVIDERS) {
      const newest = newestModelKeys({ provider });
      const keys = MODEL_CATALOGS[provider].map((model) => model.key);
      expect(hidden[provider] ?? [], provider).toEqual(keys.filter((key) => !newest.includes(key)));
    }
  });
});
