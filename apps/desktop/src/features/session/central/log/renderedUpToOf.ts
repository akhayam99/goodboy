import type { IsoDateTime } from '@goodboy/types';
import type { TimelineAgentEntry } from '../../timeline/buildTimelineGroups';
import type { SpineItem } from '../../timeline/sessionSpineTypes';
import { shownAgentIdsOf } from './shownAgentIdsOf';

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
};

type AgentsParams = {
  readonly agents: ReadonlyArray<TimelineAgentEntry>;
  readonly shownIds: ReadonlySet<string>;
};

const newestOf = ({ agents, shownIds }: AgentsParams): IsoDateTime | null => {
  let newest: IsoDateTime | null = null;
  for (const entry of agents) {
    const finishedAt = shownIds.has(entry.agent.id) ? entry.agent.lastFinishedAt : null;
    if (finishedAt != null && (newest === null || finishedAt > newest)) {
      newest = finishedAt;
    }
    const inner = newestOf({ agents: entry.children, shownIds });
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
    shownIds: shownAgentIdsOf({ items }),
  });
