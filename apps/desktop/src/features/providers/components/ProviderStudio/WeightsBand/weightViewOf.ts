import {
  isModelHidden,
  MODEL_CATALOGS,
  newestModelKeys,
  weightClassOf,
  type HiddenModels,
} from '@goodboy/core/providers';
import { type CatalogModel, type ModelKey, type ProviderId } from '@goodboy/types';
import { type ModelWeights, type WeightClass } from '@goodboy/types/weights';
import { WEIGHT_ORDER } from './weightOrder';

export type WeightRow = Readonly<{
  provider: ProviderId;
  key: ModelKey;
  name: string;
  version: string;
  isOn: boolean;
  isMoved: boolean;
  isOlder: boolean;
  isLastOn: boolean;
  weight: WeightClass;
}>;

export type WeightColumn = Readonly<{
  weight: WeightClass;
  rows: ReadonlyArray<WeightRow>;
}>;

export type WeightView = Readonly<{
  columns: ReadonlyArray<WeightColumn>;
  off: ReadonlyArray<WeightRow>;
  olderOff: ReadonlyArray<WeightRow>;
}>;

type Params = {
  readonly providers: ReadonlyArray<ProviderId>;
  readonly hidden: HiddenModels;
  readonly weights: ModelWeights | null;
};

type ProviderParams = Omit<Params, 'providers'> & {
  readonly provider: ProviderId;
};

type NameParams = {
  readonly model: CatalogModel;
};

type CompareParams = {
  readonly left: WeightRow;
  readonly right: WeightRow;
};

const modelNameOf = ({ model }: NameParams): string => {
  const { group, checkpoint } = model.presentation;
  return checkpoint == null ? group : `${group} ${checkpoint}`;
};

const compareRows = ({ left, right }: CompareParams): number => {
  if (left.name !== right.name) {
    return left.name.localeCompare(right.name);
  }
  return right.version.localeCompare(left.version, 'en', { numeric: true });
};

const providerRowsOf = ({
  provider,
  hidden,
  weights,
}: ProviderParams): ReadonlyArray<WeightRow> => {
  const catalog: ReadonlyArray<CatalogModel> = MODEL_CATALOGS[provider];
  const newest = newestModelKeys({ provider });
  const onCount = catalog.filter(
    (model) => !isModelHidden({ provider, hidden, key: model.key }),
  ).length;
  return catalog
    .map((model): WeightRow => {
      const isOn = !isModelHidden({ provider, hidden, key: model.key });
      return {
        provider,
        key: model.key,
        name: modelNameOf({ model }),
        version: model.presentation.version,
        isOn,
        isMoved: weights?.[`${provider}:${model.key}`] !== undefined,
        isOlder: !newest.includes(model.key),
        isLastOn: isOn && onCount === 1,
        weight: weightClassOf({ model, overrides: weights }),
      };
    })
    .sort((left, right) => compareRows({ left, right }));
};

export const weightViewOf = ({ providers, hidden, weights }: Params): WeightView => {
  const rows = providers.flatMap((provider) => providerRowsOf({ provider, hidden, weights }));
  return {
    columns: WEIGHT_ORDER.map((weight) => ({
      weight,
      rows: rows.filter((row) => row.isOn && row.weight === weight),
    })),
    off: rows.filter((row) => !row.isOn && !row.isOlder),
    olderOff: rows.filter((row) => !row.isOn && row.isOlder),
  };
};
