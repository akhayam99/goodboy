import { autoTreeLive, type AutoTreeLiveParams } from '../live-state/adapters/autoTreeLive';

type Params = Pick<AutoTreeLiveParams, 'view' | 'rootTurn' | 'rootAgent'>;

export const isLeadRunStoppable = ({ view, rootTurn, rootAgent }: Params): boolean =>
  autoTreeLive({ view, rootTurn, rootAgent, lastTool: null, project: null })?.actions.some(
    (action) => action.id === 'stopAuto',
  ) === true;
