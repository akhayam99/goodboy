import { setCustomProviders } from '@goodboy/core/providers';
import {
  brandId,
  type CustomProvider,
  type CustomProviderId,
  type CustomProviderModel,
  type IsoDateTime,
} from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { sceneParam } from '../../audit/sceneParams';

type CountParams = {
  readonly key: string;
  readonly fallback: number;
};

type IdsParams = {
  readonly count: number;
};

type ModelParams = {
  readonly id: string;
};

type ProviderParams = {
  readonly slug: string;
  readonly name: string;
  readonly ids: ReadonlyArray<string>;
};

const NAMED_IDS = [
  'harbor-large',
  'harbor-coder',
  'harborline-internal/settlement-reconciliation-large-instruct-2026-11-preview-128k',
  'relay/code-9b',
  'relay/chat-14b-preview',
];

const ADDED_AT = brandId<IsoDateTime>({ value: '2026-12-05T09:00:00.000Z' });

export const sceneCountOf = ({ key, fallback }: CountParams): number => {
  const raw = sceneParam({ key });
  const count = Number(raw);
  return raw === null || !Number.isInteger(count) || count < 0 ? fallback : count;
};

export const addedModelIds = ({ count }: IdsParams): ReadonlyArray<string> =>
  Array.from(
    { length: count },
    (_entry, index) => NAMED_IDS[index] ?? `cascadia/model-${String(index + 1).padStart(3, '0')}`,
  );

const modelOf = ({ id }: ModelParams): CustomProviderModel => ({
  id,
  label: id,
  isEnabled: true,
  inputPerMtok: null,
  outputPerMtok: null,
});

const providerOf = ({ slug, name, ids }: ProviderParams): CustomProvider => ({
  id: brandId<CustomProviderId>({ value: `scene-provider-${slug}` }),
  name,
  baseUrl: `https://llm.${slug}.dev/v1`,
  createdAt: ADDED_AT,
  models: ids.map((id) => modelOf({ id })),
});

const sceneProviders = (): ReadonlyArray<CustomProvider> => {
  const count = sceneCountOf({ key: 'on', fallback: 5 });
  if (count === 0) {
    return [];
  }
  return [
    providerOf({
      slug: 'harborline',
      name: 'Harborline gateway',
      ids: addedModelIds({ count }),
    }),
    providerOf({
      slug: 'northwind',
      name: 'Northwind inference for the settlement and ledger teams',
      ids: ['relay/code-9b', 'northwind-small'],
    }),
  ].slice(0, sceneCountOf({ key: 'services', fallback: 2 }));
};

export const seedAddedProviders = (): ReadonlyArray<CustomProvider> => {
  const providers = sceneProviders();
  setCustomProviders({ providers });
  useAppStore.setState((state) => ({
    customProviders: providers,
    isCustomProvidersLoaded: true,
    providers: [
      ...state.providers.filter((provider) => provider.id !== 'custom'),
      ...(providers.length === 0
        ? []
        : [
            {
              id: 'custom' as const,
              binary: 'opencode',
              capabilities: { models: [] },
              connection: 'connected' as const,
              version: '1.19.0',
              identity: null,
              label: 'OpenAI compatible',
              error: null,
              docsUrl: 'https://opencode.ai/docs',
            },
          ]),
    ],
  }));
  return providers;
};
