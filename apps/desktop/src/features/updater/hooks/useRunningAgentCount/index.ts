import { useAppStore } from '../../../../store';
import {
  liveAgentIdsOf,
  type LiveAgentIds,
} from '../../../../store/runtime/live-work/liveAgentIdsOf';

type CountParams = {
  readonly liveWork: LiveAgentIds;
};

export const countLiveWork = ({ liveWork }: CountParams): number =>
  liveWork.runningAgentIds.length + liveWork.blockedAgentIds.length;

export const useRunningAgentCount = (): number =>
  useAppStore((state) => countLiveWork({ liveWork: liveAgentIdsOf({ state }) }));
