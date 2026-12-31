import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { AgentId, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../../store';
import { useAgentAsks } from '../../../../../store/hooks/useAgentAsks';
import { useConversationAsks } from '../../../../../store/hooks/useConversationAsks';
import { autoTreeOfAgent } from '../../../../auto/autoTreeOfAgent';
import { AgentPush } from '../../../../auto/chat/AgentPush';
import { askOwnersOf } from '../../../../auto/chat/askOwnersOf';
import { publishRowsOf } from '../../../../auto/chat/publishRowsOf';
import type { ConversationDecision } from '../../../../decisions/conversationDecision';
import { PermissionRequestCard } from '../../../../permissions/permissionSurfaces';
import { OpenQuestionRow } from '../OpenQuestionRow';

type Params = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly isAskInChat: boolean;
  readonly given: ReadonlyArray<ConversationDecision>;
};

type AskerParams = {
  readonly askerId: AgentId | null | undefined;
};

const NO_DECISIONS: ReadonlyArray<ConversationDecision> = [];
const NO_OWNERS: ReadonlyMap<AgentId, string> = new Map();

export const useAskDecisions = ({
  sessionId,
  agentId,
  isAskInChat,
  given,
}: Params): ReadonlyArray<ConversationDecision> => {
  const { permissions, questions } = useConversationAsks({ sessionId, agentId });
  const views = useAppStore((state) => state.autoTreeViews?.[sessionId] ?? EMPTY_ARRAY);
  const tree = useMemo(
    () => (agentId === null ? null : autoTreeOfAgent({ views, agentId })),
    [agentId, views],
  );
  const owners = useMemo(
    () => (tree?.kind === 'root' ? askOwnersOf({ view: tree.view }) : NO_OWNERS),
    [tree],
  );
  const parents = useMemo(
    (): ReadonlySet<AgentId> =>
      new Set(
        tree === null || agentId === null
          ? []
          : tree.kind === 'child'
            ? [agentId]
            : tree.view.delegations.map((delegation) => delegation.childAgentId),
      ),
    [agentId, tree],
  );
  const belowIds = useAppStore(
    useShallow((state) =>
      (state.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY).flatMap(({ id, parentAgentId }) =>
        id !== agentId && (parents.has(id) || (parentAgentId != null && parents.has(parentAgentId)))
          ? [id]
          : [],
      ),
    ),
  );
  const below = useAgentAsks({ sessionId, agentIds: belowIds });
  const agents = useAppStore((state) => state.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY);
  const sendingIds = useAppStore(
    useShallow((state) => state.heldAnswers.map((held) => held.questionId)),
  );

  return useMemo(() => {
    if (!isAskInChat) {
      return NO_DECISIONS;
    }
    const isInRowOf = ({ askerId }: AskerParams): boolean => {
      if (askerId == null) {
        return false;
      }
      const parentId = agents.find((agent) => agent.id === askerId)?.parentAgentId;
      return owners.has(askerId) || (parentId != null && owners.has(parentId));
    };
    const known = new Set(permissions.map((ask) => ask.item.toolUseId));
    const pushes = tree?.kind === 'child' ? publishRowsOf({ delegations: [tree.delegation] }) : [];
    return [
      ...given,
      ...[...permissions, ...below.permissions.filter((ask) => !known.has(ask.item.toolUseId))].map(
        (ask) => ({
          id: `permission:${ask.item.toolUseId}`,
          askedAtMs: Date.parse(ask.item.at),
          isBlocking: false,
          isAgentAsk: true,
          node: isInRowOf({ askerId: ask.agentId }) ? null : (
            <PermissionRequestCard
              key={ask.item.toolUseId}
              item={ask.item}
              sessionId={sessionId}
              agentId={ask.agentId}
              isDocked
              isOtherAgent={ask.agentId !== agentId}
            />
          ),
        }),
      ),
      ...[...questions, ...below.questions].map((question) => ({
        id: `question:${question.id}`,
        askedAtMs: Date.parse(question.createdAt),
        isBlocking: false,
        isAgentAsk: true,
        isSending: sendingIds.includes(question.id),
        node: isInRowOf({ askerId: question.createdByAgentId }) ? null : (
          <OpenQuestionRow question={question} sessionId={sessionId} isDocked />
        ),
      })),
      ...pushes
        .filter((row) => row.line.state === 'awaiting_confirm')
        .map((row) => ({
          id: `push:${row.delegationId}`,
          askedAtMs: tree?.kind === 'child' ? tree.delegation.settledAt : null,
          isBlocking: false,
          node: <AgentPush sessionId={sessionId} rows={[row]} />,
        })),
    ];
  }, [
    agentId,
    agents,
    below,
    given,
    isAskInChat,
    owners,
    permissions,
    questions,
    sendingIds,
    sessionId,
    tree,
  ]);
};
