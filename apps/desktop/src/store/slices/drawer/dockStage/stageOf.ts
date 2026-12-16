import type { DrawerGridStage } from '../state';

type Params = {
  readonly keys: ReadonlyArray<string>;
};

type Kept = {
  readonly stage?: DrawerGridStage;
};

export const stageOf = ({ keys }: Params): Kept => (keys.length === 0 ? {} : { stage: { keys } });
