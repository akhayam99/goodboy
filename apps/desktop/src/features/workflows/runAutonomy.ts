import { stopsOfLevel, type AutoLevel } from '@goodboy/core/auto';
import type { WorkflowAutonomy } from '@goodboy/types';

type Params = {
  readonly autoRun: boolean;
  readonly autonomy?: WorkflowAutonomy;
};

export const runLevelOf = ({ autoRun, autonomy }: Params): AutoLevel =>
  autonomy ?? (autoRun ? 4 : 1);

type LevelParams = {
  readonly level: AutoLevel;
};

export const isAutoRunLevel = ({ level }: LevelParams): boolean =>
  stopsOfLevel({ level }) !== 'everyStep';
