import type { SpineItem } from '../../timeline/sessionSpineTypes';

type Params = {
  readonly items: ReadonlyArray<SpineItem>;
};

export const shownAgentIdsOf = ({ items }: Params): ReadonlySet<string> =>
  new Set(
    items.flatMap((item) => {
      if (item.kind === 'request') {
        return item.ownAgentIds;
      }
      return item.kind === 'run' ? item.agentIds : [];
    }),
  );
