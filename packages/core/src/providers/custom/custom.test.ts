import { afterEach, describe, expect, it } from 'vitest';
import type { CustomProvider, CustomProviderId, IsoDateTime } from '@goodboy/types';
import { isAutoOwnProvider } from '../../auto/providers';
import { MODEL_CATALOGS } from '../catalogs';
import { costCoverage } from '../cost-coverage';
import { getProviderModelPrice } from '../model-price';
import { resolveModelArgs } from '../resolveModelArgs';
import { runAuxOneShot } from '../aux-spawn';
import { checkCustomBaseUrl } from './customBaseUrl';
import { setCustomProviders } from './customCatalog';
import { customProviderMark } from './customProviderMark';
import { customRunOf } from './customRun';

const gateway: CustomProvider = {
  id: 'prov-harborline' as CustomProviderId,
  name: 'Harborline gateway',
  baseUrl: 'https://llm.harborline.dev/v1',
  createdAt: '2026-12-05T09:00:00.000Z' as IsoDateTime,
  models: [
    {
      id: 'harbor-large',
      label: 'harbor-large',
      isEnabled: true,
      inputPerMtok: 3,
      outputPerMtok: 15,
    },
    {
      id: 'harbor-coder',
      label: 'Coder',
      isEnabled: true,
      inputPerMtok: null,
      outputPerMtok: null,
    },
    {
      id: 'harbor-embed',
      label: 'harbor-embed',
      isEnabled: false,
      inputPerMtok: null,
      outputPerMtok: null,
    },
  ],
};

afterEach(() => {
  setCustomProviders({ providers: [] });
});

describe('the custom catalog', () => {
  it('lists the ticked models only, read from the one catalog function', () => {
    expect(MODEL_CATALOGS.custom).toEqual([]);

    setCustomProviders({ providers: [gateway] });

    expect(MODEL_CATALOGS.custom.map((model) => model.key)).toEqual([
      'prov-harborline/harbor-large',
      'prov-harborline/harbor-coder',
    ]);
    expect(MODEL_CATALOGS.custom[0]?.presentation.group).toBe('Harborline gateway');
  });

  it('runs a model through opencode with the provider slug and no effort flag', () => {
    setCustomProviders({ providers: [gateway] });

    const resolved = resolveModelArgs({
      provider: 'custom',
      selection: { key: 'prov-harborline/harbor-large' },
    });

    expect(resolved.args).toEqual(['-m', 'custom-prov-harborline/harbor-large']);
  });

  it('says price unknown for a model without a price and measured for one with', () => {
    setCustomProviders({ providers: [gateway] });

    expect(
      getProviderModelPrice({ provider: 'custom', model: 'prov-harborline/harbor-large' }),
    ).toEqual({
      inputPerMtok: 3,
      outputPerMtok: 15,
    });
    expect(
      getProviderModelPrice({ provider: 'custom', model: 'prov-harborline/harbor-coder' }),
    ).toBeNull();
    expect(costCoverage({ provider: 'custom', model: 'custom-prov-harborline/harbor-large' })).toBe(
      'measured',
    );
    expect(costCoverage({ provider: 'custom', model: 'custom-prov-harborline/harbor-coder' })).toBe(
      'unpriced',
    );
  });

  it('is never picked by Auto', () => {
    setCustomProviders({ providers: [gateway] });

    expect(isAutoOwnProvider({ provider: 'custom' })).toBe(false);
  });
});

describe('customRunOf', () => {
  it('gives a side job the same endpoint a turn gets, by key or by cli id', () => {
    setCustomProviders({ providers: [gateway] });

    const byKey = customRunOf({ model: 'prov-harborline/harbor-large' });
    const byCliId = customRunOf({ model: 'custom-prov-harborline/harbor-large' });

    expect(byKey).toEqual(byCliId);
    expect(byKey?.baseUrl).toBe('https://llm.harborline.dev/v1');
    expect(byKey?.models.map((model) => model.id)).toEqual(['harbor-large', 'harbor-coder']);
    expect(customRunOf({ model: 'prov-northwind/anything' })).toBeNull();
  });

  it('sends the endpoint with a custom side job and with no other provider', async () => {
    setCustomProviders({ providers: [gateway] });
    const seen: Array<Record<string, unknown>> = [];
    const invokeFn = async <T>(_command: string, args?: Record<string, unknown>): Promise<T> => {
      seen.push((args?.['args'] as Record<string, unknown>) ?? {});
      return { stdout: '', stderr: '', exitCode: 0 } as T;
    };
    const base = { binary: 'opencode', userMessage: 'hi', systemPrompt: 'you summarize', invokeFn };

    await runAuxOneShot({ ...base, providerId: 'custom', model: 'prov-harborline/harbor-large' });
    await runAuxOneShot({ ...base, providerId: 'opencode', model: 'opencode/big-pickle' });

    expect(seen[0]?.['customRun']).toMatchObject({ providerId: 'prov-harborline' });
    expect(seen[0]?.['model']).toBe('custom-prov-harborline/harbor-large');
    expect(seen[1]).not.toHaveProperty('customRun');
  });
});

describe('checkCustomBaseUrl', () => {
  it('keeps https and local http, trims a trailing slash and refuses the rest', () => {
    expect(checkCustomBaseUrl({ value: 'https://llm.harborline.dev/v1/' })).toEqual({
      kind: 'ok',
      url: 'https://llm.harborline.dev/v1',
      host: 'llm.harborline.dev',
    });
    expect(checkCustomBaseUrl({ value: 'http://localhost:11434/v1' }).kind).toBe('ok');
    expect(checkCustomBaseUrl({ value: 'http://127.0.0.1:8080' }).kind).toBe('ok');
    for (const value of [
      '',
      'not a url',
      'http://llm.harborline.dev/v1',
      'https://user:pw@llm.harborline.dev',
      'https://llm.harborline.dev/v1?key=abc',
    ]) {
      expect(checkCustomBaseUrl({ value }).kind, value).toBe('invalid');
    }
  });
});

describe('customProviderMark', () => {
  it('is the first letter of the name, uppercased', () => {
    expect(customProviderMark({ name: '  harborline gateway' })).toBe('H');
    expect(customProviderMark({ name: '' })).toBe('?');
  });
});
