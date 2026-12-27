import type { IsoDateTime } from '@goodboy/types';
import type { TimelineAgentEntry } from '../../timeline/buildTimelineGroups';
import type { SpineItem } from '../../timeline/sessionSpineTypes';

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
};

type AgentsParams = {
  readonly agents: ReadonlyArray<TimelineAgentEntry>;
};

const newestOf = ({ agents }: AgentsParams): IsoDateTime | null => {
  let newest: IsoDateTime | null = null;
  for (const entry of agents) {
    const finishedAt = entry.agent.lastFinishedAt;
    if (finishedAt != null && (newest === null || finishedAt > newest)) {
      newest = finishedAt;
    }
    const inner = newestOf({ agents: entry.children });
    if (inner !== null && (newest === null || inner > newest)) {
      newest = inner;
    }
  }
  return newest;
};

export const renderedUpToOf = ({ items }: Params): IsoDateTime | null =>
  newestOf({
    agents: items.flatMap((item) =>
      item.kind === 'run' || item.kind === 'request' ? [item.entry] : [],
    ),
  });
