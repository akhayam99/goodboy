import type { CatalogModel, ProviderId } from '@goodboy/types';
import type { WeightClass } from '@goodboy/types/weights';
import { MODEL_CATALOGS } from '../catalogs';
import { catalogDescriptor } from '../catalogDescriptor';
import { isChoiceUsable } from '../autoRouting/modelForStep';
import type { AutoContext } from '../autoRouting/autoTypes';
import { isCuratedProvider } from '../autoRouting/defaults';
import { EFFORT_LADDER } from '../autoRouting/effortLadder';
import { latestInGroup } from '../latestInGroup';
import { isModelHidden, type HiddenModels } from '../modelVisibility';
import { defaultHiddenModels } from './defaultHiddenModels';
import { RUNG_OF_WEIGHT } from './rungOfWeight';
import { weightClassOf } from './weightClassOf';

type Params = {
  readonly provider: ProviderId;
  readonly weight: WeightClass;
  readonly canUseThinker: boolean;
  readonly context: AutoContext;
};

const hiddenOf = ({ context }: Pick<Params, 'context'>): HiddenModels =>
  context.hidden === undefined ? defaultHiddenModels() : (context.hidden ?? {});

const ladderKeysOf = ({
  provider,
  weight,
}: Pick<Params, 'provider' | 'weight'>): ReadonlyArray<string> => {
  if (!isCuratedProvider(provider)) {
    return [];
  }
  return EFFORT_LADDER[provider][RUNG_OF_WEIGHT[weight]].flatMap((job) => {
    const newest = latestInGroup({ provider, group: job.group, checkpoint: job.checkpoint })[0];
    return newest === undefined ? [] : [newest.key];
  });
};

type RankParams = {
  readonly model: CatalogModel;
  readonly ladderKeys: ReadonlyArray<string>;
};

const weightRankOf = ({ model, ladderKeys }: RankParams): ReadonlyArray<number> => {
  const descriptor = catalogDescriptor({ model });
  const named = ladderKeys.indexOf(model.key);
  return [
    named === -1 ? ladderKeys.length : named,
    descriptor.thinkerOnly ? 1 : 0,
    -descriptor.weight,
    -model.presentation.order,
  ];
};

type CompareParams = {
  readonly left: ReadonlyArray<number>;
  readonly right: ReadonlyArray<number>;
};

const compareRanks = ({ left, right }: CompareParams): number => {
  for (const [index, value] of left.entries()) {
    const other = right[index] ?? 0;
    if (value !== other) {
      return value - other;
    }
  }
  return 0;
};

export const rankedWeightModels = ({
  provider,
  weight,
  canUseThinker,
  context,
}: Params): ReadonlyArray<CatalogModel> => {
  const catalog: ReadonlyArray<CatalogModel> = MODEL_CATALOGS[provider];
  const hidden = hiddenOf({ context });
  const ladderKeys = ladderKeysOf({ provider, weight });
  return catalog
    .filter(
      (model) =>
        model.isRuntime !== true &&
        weightClassOf({ model, overrides: context.modelWeights ?? null }) === weight &&
        (canUseThinker || !catalogDescriptor({ model }).thinkerOnly) &&
        !isModelHidden({ provider, hidden, key: model.key }) &&
        isChoiceUsable({ provider, choice: { key: model.key }, context }),
    )
    .map((model) => ({ model, rank: weightRankOf({ model, ladderKeys }) }))
    .sort((left, right) => compareRanks({ left: left.rank, right: right.rank }))
    .map((entry) => entry.model);
};
