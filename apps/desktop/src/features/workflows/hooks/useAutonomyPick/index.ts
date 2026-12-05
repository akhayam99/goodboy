import { useState } from 'react';
import type { WorkflowAutonomy } from '@goodboy/types';

type SaveParams = {
  readonly next: WorkflowAutonomy;
};

type FailureParams = {
  readonly failure: unknown;
};

type Params = {
  readonly current: WorkflowAutonomy;
  readonly save: (params: SaveParams) => Promise<void>;
  readonly onFailure: (params: FailureParams) => void;
};

export const useAutonomyPick = ({ current, save, onFailure }: Params) => {
  const [isBusy, setIsBusy] = useState(false);

  const pick = async ({ next }: SaveParams) => {
    if (next === current || isBusy) {
      return;
    }
    setIsBusy(true);
    try {
      await save({ next });
    } catch (failure) {
      onFailure({ failure });
    } finally {
      setIsBusy(false);
    }
  };

  return { isBusy, pick };
};
