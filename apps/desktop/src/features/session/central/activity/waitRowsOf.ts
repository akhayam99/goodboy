import type { Agent, AgentId } from '@goodboy/types';
import { lendWaitingTextOf } from '../../../browser/lendWords';
import { permissionAskTitleOf } from '../../../permissions/permissionAskTitleOf';
import { permissionSubjectOf } from '../../../permissions/permissionSubjectOf';
import { AGENT_KIND_META, classifyAgent, type AgentKind } from '../../agent-kind';
import type { NeedsYouItem } from '../../components/SessionOverviewPane/needsYouItemsOf';

type Params = {
  readonly items: ReadonlyArray<NeedsYouItem>;
  readonly agents: ReadonlyArray<Agent>;
  readonly kindOverrides: Readonly<Record<AgentId, AgentKind>>;
};

type ItemParams = Pick<Params, 'agents' | 'kindOverrides'> & {
  readonly item: NeedsYouItem;
};

export type WaitItem = Exclude<NeedsYouItem, { readonly kind: 'question' }>;

export type WaitRow = Readonly<{
  id: string;
  title: string;
  detail: string;
  item: WaitItem;
}>;

const waitRowOf = ({ item, agents, kindOverrides }: ItemParams): ReadonlyArray<WaitRow> => {
  const { id } = item;
  switch (item.kind) {
    case 'question':
      return [];
    case 'move':
      return [{ id, title: item.card.title, detail: item.card.detail ?? '', item }];
    case 'permission': {
      const { agentId, ask } = item.permission;
      const agent = agents.find((candidate) => candidate.id === agentId);
      const asker =
        agent === undefined
          ? 'The agent'
          : AGENT_KIND_META[classifyAgent({ agent, override: kindOverrides[agent.id] ?? null })]
              .noun;
      return [
        {
          id,
          title: permissionAskTitleOf({ asker, toolName: ask.toolName }),
          detail: permissionSubjectOf({ toolName: ask.toolName, input: ask.input }) ?? '',
          item,
        },
      ];
    }
    case 'lead':
      return [{ id, title: item.wait.title, detail: item.wait.meta, item }];
    case 'browser':
      return [{ id, title: lendWaitingTextOf({ lend: item.lend }), detail: '', item }];
    case 'unsent':
      return [
        {
          id,
          title:
            item.delivery.pairs.length === 1
              ? "Your answer isn't sent yet"
              : "Your answers aren't sent yet",
          detail: item.delivery.error,
          item,
        },
      ];
    default: {
      const exhaustive: never = item;
      return exhaustive;
    }
  }
};

export const waitRowsOf = ({ items, agents, kindOverrides }: Params): ReadonlyArray<WaitRow> =>
  items.flatMap((item) => waitRowOf({ item, agents, kindOverrides }));
