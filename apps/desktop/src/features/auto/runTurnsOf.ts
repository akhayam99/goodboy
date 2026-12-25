import type { TurnState } from '@goodboy/types';
import type { AutoTreeView } from '../../store/slices/auto-view/state';

type Turns = Readonly<Record<string, TurnState | undefined>>;

type Params = {
  readonly views: ReadonlyArray<AutoTreeView>;
  readonly turns: Turns;
};

export const runTurnsOf = ({ views, turns }: Params): Turns =>
  Object.fromEntries(
    views.flatMap((view) => [
      [view.tree.rootAgentId, turns[view.tree.rootAgentId]] as const,
      ...view.delegations.flatMap(({ childAgentId }) =>
        turns[childAgentId]?.kind === 'blocked'
          ? [[childAgentId, turns[childAgentId]] as const]
          : [],
      ),
    ]),
  );
