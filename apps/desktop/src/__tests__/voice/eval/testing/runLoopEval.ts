import { voiceCatalogOf } from '../../../../features/voice/voiceCatalogOf';
import type { AnyVoiceCommand } from '../../../../features/commands/voiceCommand';
import {
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  type StoryStore,
} from '../../../../store/storyHarness';
import { voiceWarmPool } from '../../../../store/slices/voice/warm/voiceWarmPool';
import { gradeLoop } from '../gradeLoop';
import type { EvalModel } from '../loopEvalTypes';
import type { LoopRow } from '../loopReportOf';
import type { SavedOrder } from '../savedOrder';
import type { EvalCase } from '../voiceEvalTypes';
import type { WarmStarts } from '../warmStart';
import { evalFixture } from './evalWorld';
import { runLoopCase } from './runLoopCase';

type CaseParams = {
  readonly evalCase: EvalCase;
};

type Params = {
  readonly store: StoryStore;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly cases: ReadonlyArray<EvalCase>;
  readonly modelOf: (params: CaseParams) => EvalModel;
  readonly folds?: Array<number>;
  readonly order?: SavedOrder;
};

export const runLoopEval = async ({
  store,
  commands,
  cases,
  modelOf,
  order,
  folds,
}: Params): Promise<ReadonlyArray<LoopRow>> => {
  await resetStoryStore();
  voiceWarmPool.close();
  await openStorySqlite();
  const fx = evalFixture();
  await storySqlite().execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, 'Northwind', 'northwind', 1, 1)",
    [fx.workspace.id],
  );
  const catalog = voiceCatalogOf({ commands });
  const rows: Array<LoopRow> = [];
  const starts: WarmStarts = new Map();
  const clean = store.getState();
  for (const evalCase of cases) {
    const observed = await runLoopCase({
      store,
      commands,
      fx,
      evalCase,
      starts,
      clean,
      model: modelOf({ evalCase }),
      ...(order === undefined ? {} : { order }),
      ...(folds === undefined ? {} : { folds }),
    });
    rows.push({ evalCase, observed, grade: gradeLoop({ evalCase, observed, catalog, commands }) });
  }
  return rows;
};
