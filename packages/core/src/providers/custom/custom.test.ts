import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  brandId,
  type CustomProvider,
  type CustomProviderId,
  type IsoDateTime,
} from '@goodboy/types';
import { modelFamily } from '../candidates/modelFamily';
import { MODEL_CATALOGS } from '../catalogs';
import { costCoverage } from '../cost-coverage';
import { getProviderModelPrice } from '../model-price';
import { modelAxes } from '../modelAxes';
import { resolveModelArgs } from '../resolveModelArgs';
import { defaultHiddenModels } from '../weights/defaultHiddenModels';
import { weightClassOf } from '../weights/weightClassOf';
import { checkCustomBaseUrl } from './customBaseUrl';
import { setCustomModelsKeptOff, setCustomProviders } from './customCatalog';
import { customProviderMark } from './customProviderMark';
import { customRunOf } from './customRun';
import { modelsOffByOldRule } from './modelsOffByOldRule';

const gateway: CustomProvider = {
  id: brandId<CustomProviderId>({ value: 'prov-harborline' }),
  name: 'Harborline gateway',
  baseUrl: 'https://llm.harborline.dev/v1',
  createdAt: brandId<IsoDateTime>({ value: '2026-12-05T09:00:00.000Z' }),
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

type NamedParams = {
  readonly slug: string;
  readonly name: string;
  readonly models: ReadonlyArray<readonly [id: string, label: string]>;
};

const providerNamed = ({ slug, name, models }: NamedParams): CustomProvider => ({
  ...gateway,
  id: brandId<CustomProviderId>({ value: slug }),
  name,
  models: models.map(([id, label]) => ({
    id,
    label,
    isEnabled: true,
    inputPerMtok: null,
    outputPerMtok: null,
  })),
});

const pickerRows = () => {
  const model = MODEL_CATALOGS.custom[0];
  if (model === undefined) {
    return [];
  }
  return modelAxes({ model, selection: { key: model.key } }).model.options.map(
    ({ label, detail }) => (detail === undefined ? label : `${label} | ${detail}`),
  );
};

afterEach(() => {
  setCustomModelsKeptOff({ keys: [] });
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
    expect(MODEL_CATALOGS.custom.map((model) => model.presentation.group)).toEqual([
      'harbor-large',
      'Coder',
    ]);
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
});

describe('the picker rows of an added provider', () => {
  it('has one row for each of five models, in the order of the provider', () => {
    setCustomProviders({
      providers: [
        providerNamed({
          slug: 'prov-harborline',
          name: 'Harborline gateway',
          models: ['five', 'four', 'three', 'two', 'one'].map((id) => [id, id]),
        }),
      ],
    });

    expect(pickerRows()).toEqual(['five', 'four', 'three', 'two', 'one']);
  });

  it('shows no mark that turns the text, in a name or in an id that stands in for one', () => {
    setCustomProviders({
      providers: [
        providerNamed({
          slug: 'prov-harborline',
          name: 'Harborline gateway',
          models: [
            ['harbor-large', '\u202eharbor\u2069-large'],
            ['relay-\u200f9b', 'relay'],
            ['relay-\u061c14b', 'relay'],
          ],
        }),
      ],
    });

    expect(pickerRows()).toEqual(['harbor-large', 'relay-9b', 'relay-14b']);
  });

  it('never leaves a row empty when a name or an id holds only such marks', () => {
    setCustomProviders({
      providers: [
        providerNamed({
          slug: 'prov-harborline',
          name: 'Harborline gateway',
          models: [
            ['harbor-large', '\u202e'],
            ['\u2066', '\u2066'],
          ],
        }),
      ],
    });

    expect(pickerRows()).toEqual(['harbor-large', 'Unnamed model']);
  });

  it('names the provider beside the model once there are two, even with equal names', () => {
    setCustomProviders({
      providers: [
        providerNamed({ slug: 'prov-a', name: 'Harborline', models: [['relay', 'relay']] }),
        providerNamed({ slug: 'prov-b', name: 'Harborline', models: [['relay', 'relay']] }),
      ],
    });

    expect(pickerRows()).toEqual(['relay | Harborline', 'relay | Harborline 2']);
    const groups = MODEL_CATALOGS.custom.map((model) => model.presentation.group);
    expect(new Set(groups).size).toBe(2);
  });

  it('falls back to the id for two models a person renamed alike', () => {
    setCustomProviders({
      providers: [
        providerNamed({
          slug: 'prov-a',
          name: 'Harborline',
          models: [
            ['harbor-large', 'Coder'],
            ['harbor-coder', 'Coder'],
          ],
        }),
      ],
    });

    expect(pickerRows()).toEqual(['harbor-large', 'harbor-coder']);
  });

  it('keeps one family for a provider, so a review never counts it as independent', () => {
    setCustomProviders({ providers: [gateway] });

    expect(
      MODEL_CATALOGS.custom.map((model) => modelFamily({ provider: 'custom', model: model.key })),
    ).toEqual(['harborline-gateway', 'harborline-gateway']);
  });
});

describe('the models that are on without a saved list', () => {
  it('turns every picked model of a new provider on, at Standard', () => {
    setCustomProviders({ providers: [gateway] });

    expect(defaultHiddenModels().custom).toBeUndefined();
    expect(MODEL_CATALOGS.custom.map((model) => weightClassOf({ model, overrides: null }))).toEqual(
      ['standard', 'standard'],
    );
  });

  it('reads a list of 300 models once, not once for each model', () => {
    const models = Array.from(
      { length: 300 },
      (_entry, index) => [`relay-${index}`, `relay-${index}`] as const,
    );
    const northwind = providerNamed({ slug: 'prov-northwind', name: 'Northwind', models });
    setCustomModelsKeptOff({ keys: modelsOffByOldRule({ providers: [northwind] }) });
    setCustomProviders({ providers: [northwind] });
    const reads = vi.spyOn(MODEL_CATALOGS, 'custom', 'get');

    const off = defaultHiddenModels().custom ?? [];
    const count = reads.mock.calls.length;
    reads.mockRestore();

    expect(off).toHaveLength(299);
    expect(off).not.toContain('prov-northwind/relay-299');
    expect(count).toBeLessThanOrEqual(2);
  });

  it('keeps off what the old rule had off: all but the last model of each name', () => {
    const northwind = providerNamed({
      slug: 'prov-northwind',
      name: 'Northwind',
      models: [['notify', 'notify']],
    });
    const keys = modelsOffByOldRule({ providers: [gateway, northwind] });

    expect(keys).toEqual(['prov-harborline/harbor-large']);

    setCustomModelsKeptOff({ keys });
    setCustomProviders({ providers: [gateway, northwind] });
    expect(defaultHiddenModels().custom).toEqual(['prov-harborline/harbor-large']);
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
