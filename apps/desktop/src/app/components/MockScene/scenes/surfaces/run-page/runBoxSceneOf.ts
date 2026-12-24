import { autoBudgetOf, autoTreeSpendOf } from '@goodboy/core/auto';
import type { AutoSceneData, AutoSceneState } from '../../u24/autoSceneSeed';

export type RunBox = 'idle' | 'no-limit' | 'running' | 'near' | 'limit' | 'not-read';

export const BOX_STATE = {
  idle: 'done',
  'no-limit': 'done',
  running: 'working',
  near: 'working',
  limit: 'working',
  'not-read': 'done',
} as const satisfies Readonly<Record<RunBox, AutoSceneState>>;

const SPENT_USD = {
  idle: 2.36,
  'no-limit': 2.36,
  running: 2.36,
  near: 46.1,
  limit: 50,
} as const satisfies Readonly<Record<Exclude<RunBox, 'not-read'>, number>>;

type Params = {
  readonly scene: AutoSceneData;
  readonly box: RunBox;
};

export const runBoxSceneOf = ({ scene, box }: Params): AutoSceneData => {
  if (box === 'not-read') {
    return { ...scene, view: { ...scene.view, budget: null } };
  }
  const capUsd = box === 'no-limit' ? null : 50;
  return {
    ...scene,
    view: {
      ...scene.view,
      tree: { ...scene.view.tree, capUsd },
      budget: autoBudgetOf({
        spend: autoTreeSpendOf({
          capUsd,
          settledUsd: SPENT_USD[box],
          liveUsd: 0,
          reservedUsd: 0,
          estimatedUsd: 0,
        }),
      }),
    },
  };
};
