import type { RunRouteCloseness, Workflow } from '@goodboy/types';
import type { StartShape } from '../../../store/slices/sessionDraft/state';
import { leadRouteOf, presetRouteOf } from './routeChoiceOf';
import type { RunRouteResult } from './runRouteOf';
import { RUN_ROUTE_COPY } from './runRouteCopy';

type Params = {
  readonly shape: StartShape;
  readonly ask: string;
  readonly preset: Workflow | null;
  readonly closeness: RunRouteCloseness;
};

const PICKED_ROW = 1;

export const pickedRouteOf = ({ shape, ask, preset, closeness }: Params): RunRouteResult => {
  const why = RUN_ROUTE_COPY.why.picked;
  if (shape === 'preset' && preset !== null) {
    return {
      route: presetRouteOf({ preset, closeness, row: PICKED_ROW, why }),
      ask,
      preset,
    };
  }
  return {
    route: leadRouteOf({ row: PICKED_ROW, why }),
    ask,
    preset: null,
  };
};
