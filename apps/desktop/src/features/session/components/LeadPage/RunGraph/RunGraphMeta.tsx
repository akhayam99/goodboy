import { GitBranch } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import type { AutoTreeView } from '../../../../../store/slices/auto-view/state';
import { NAMES } from '../../../../../shared/utils/names';
import { spentOfLimitTextOf } from '../../../../auto/chat/spentOfLimitTextOf';
import type { RunGraph } from '../../../../auto/graph/runGraphTypes';
import { countWordOf } from './countWordOf';
import { runRequestCountOf } from './runRequestCountOf';

type Props = {
  readonly sessionId: SessionId;
  readonly view: AutoTreeView;
  readonly graph: RunGraph;
};

export const RunGraphMeta = ({ sessionId, view, graph }: Props) => {
  const mount = useAppStore((state) => state.sessionProjectMounts?.[sessionId]?.[0]);
  return (
    <div data-run-graph-meta="" className="flex flex-col gap-tight">
      <p className="flex flex-wrap gap-x-default text-meta tabular-nums text-muted-foreground">
        <span>{countWordOf({ count: runRequestCountOf({ view }), noun: 'request' })}</span>
        <span>{countWordOf({ count: graph.counts.agents, noun: 'agent' })}</span>
        {view.budget === null ? null : <span>{spentOfLimitTextOf({ facts: view.budget })}</span>}
      </p>
      {mount === undefined ? null : (
        <p className="inline-flex items-center gap-1 text-meta text-muted-foreground">
          <GitBranch size={ICON_SIZE.row} aria-hidden />
          <span>{NAMES.startsIn}</span>
          <span className="text-foreground">{`${mount.mountName} / ${mount.branch}`}</span>
        </p>
      )}
    </div>
  );
};
