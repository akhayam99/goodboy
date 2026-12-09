import {
  catalogDescriptor,
  isModelHidden,
  MODEL_CATALOGS,
  newestModelKeys,
  weightClassOf,
  type HiddenModels,
} from '@goodboy/core/providers';
import { WEIGHT_ORDER } from './weightOrder';
import {
  type CatalogModel,
  type ModelKey,
  type ProviderId,
  type ProviderPolicyState,
} from '@goodboy/types';
import { type ModelWeights, type WeightClass } from '@goodboy/types/weights';

export type WeightRow = Readonly<{
  provider: ProviderId;
  key: ModelKey;
  name: string;
  version: string;
  isThinker: boolean;
  isOn: boolean;
  isMoved: boolean;
  isOlder: boolean;
  weight: WeightClass;
}>;

export type WeightProvider = Readonly<{
  provider: ProviderId;
  current: ReadonlyArray<WeightRow>;
  older: ReadonlyArray<WeightRow>;
  onCount: number;
}>;

export type WeightColumn = Readonly<{
  weight: WeightClass;
  providers: ReadonlyArray<WeightProvider>;
  onCount: number;
  roomCount: number;
  backupCount: number;
}>;

export type ProviderStanding = Readonly<{
  state: ProviderPolicyState;
  isAtLimit: boolean;
}>;

type Params = {
  readonly providers: ReadonlyArray<ProviderId>;
  readonly hidden: HiddenModels;
  readonly weights: ModelWeights | null;
  readonly standing: Readonly<Partial<Record<ProviderId, ProviderStanding>>>;
};

type RowParams = {
  readonly model: CatalogModel;
  readonly newest: ReadonlyArray<ModelKey>;
  readonly hidden: HiddenModels;
  readonly weights: ModelWeights | null;
};

type ProviderParams = Pick<Params, 'hidden' | 'weights'> & {
  readonly provider: ProviderId;
  readonly weight: WeightClass;
  readonly newest: ReadonlyArray<ModelKey>;
};

type ColumnParams = Pick<Params, 'standing'> & {
  readonly weight: WeightClass;
  readonly providers: ReadonlyArray<WeightProvider>;
};

const columnNameOf = ({ model }: Pick<RowParams, 'model'>): string => {
  const { group, checkpoint } = model.presentation;
  return checkpoint == null ? group : `${group} ${checkpoint}`;
};

const columnRowOf = ({ model, newest, hidden, weights }: RowParams): WeightRow => ({
  provider: model.provider,
  key: model.key,
  name: columnNameOf({ model }),
  version: model.presentation.version,
  isThinker: catalogDescriptor({ model }).thinkerOnly,
  isOn: !isModelHidden({ provider: model.provider, hidden, key: model.key }),
  isMoved: weights?.[`${model.provider}:${model.key}`] !== undefined,
  isOlder: !newest.includes(model.key),
  weight: weightClassOf({ model, overrides: weights }),
});

type CompareParams = {
  readonly left: WeightRow;
  readonly right: WeightRow;
};

const compareRows = ({ left, right }: CompareParams): number => {
  if (left.name !== right.name) {
    return left.name.localeCompare(right.name);
  }
  return right.version.localeCompare(left.version, 'en', { numeric: true });
};

const columnProviderOf = ({
  provider,
  weight,
  newest,
  hidden,
  weights,
}: ProviderParams): WeightProvider => {
  const catalog: ReadonlyArray<CatalogModel> = MODEL_CATALOGS[provider];
  const rows = catalog
    .map((model) => columnRowOf({ model, newest, hidden, weights }))
    .filter((row) => row.weight === weight);
  return {
    provider,
    current: rows.filter((row) => !row.isOlder).sort((left, right) => compareRows({ left, right })),
    older: rows.filter((row) => row.isOlder).sort((left, right) => compareRows({ left, right })),
    onCount: rows.filter((row) => row.isOn).length,
  };
};

type SumParams = {
  readonly providers: ReadonlyArray<WeightProvider>;
};

const sumOn = ({ providers }: SumParams): number =>
  providers.reduce((total, provider) => total + provider.onCount, 0);

const columnOf = ({ weight, providers, standing }: ColumnParams): WeightColumn => ({
  weight,
  providers,
  onCount: sumOn({ providers }),
  roomCount: sumOn({
    providers: providers.filter(
      (provider) =>
        standing[provider.provider]?.state === 'on' &&
        standing[provider.provider]?.isAtLimit !== true,
    ),
  }),
  backupCount: sumOn({
    providers: providers.filter((provider) => standing[provider.provider]?.state === 'backup'),
  }),
});

export const weightColumnsOf = ({
  providers,
  hidden,
  weights,
  standing,
}: Params): ReadonlyArray<WeightColumn> => {
  const newestOf = new Map(providers.map((provider) => [provider, newestModelKeys({ provider })]));
  return WEIGHT_ORDER.map((weight) =>
    columnOf({
      weight,
      standing,
      providers: providers
        .map((provider) =>
          columnProviderOf({
            provider,
            weight,
            hidden,
            weights,
            newest: newestOf.get(provider) ?? [],
          }),
        )
        .filter((entry) => entry.current.length + entry.older.length > 0),
    }),
  );
};
