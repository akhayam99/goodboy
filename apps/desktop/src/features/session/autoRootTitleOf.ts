import type { TurnEvent } from '@goodboy/types';
import { agentHeadingOf } from './components/AgentDetailPane/agentHeadingOf';
import { briefLineOf } from './components/AgentDetailPane/briefLineOf';
import { firstLineOf } from '../../shared/utils/firstLineOf';

type Params = {
  readonly name: string;
  readonly ask: string | null;
  readonly events: ReadonlyArray<TurnEvent>;
};

export const autoRootTitleOf = ({ name, ask, events }: Params): string =>
  agentHeadingOf({
    name,
    kind: 'auto',
    brief: (ask === null ? null : firstLineOf({ text: ask })) ?? briefLineOf({ events }),
  });
