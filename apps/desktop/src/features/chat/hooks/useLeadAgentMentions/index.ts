import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { brandId, type AgentId, type SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { classifyAgent } from '../../../session/agent-kind';
import { linkAgentMentions } from '../../leadAgentMentions/linkAgentMentions';
import { MENTION_WORDS } from '../../leadAgentMentions/mentionWords';
import type { MentionCandidate } from '../../leadAgentMentions/MentionCandidate';

type Params = {
  readonly text: string;
  readonly sessionId: SessionId | null;
  readonly isEnabled: boolean;
};

const STRIDE = 3;
const NO_CELLS: ReadonlyArray<string> = [];

export const useLeadAgentMentions = ({ text, sessionId, isEnabled }: Params): string => {
  const cells = useAppStore(
    useShallow((state): ReadonlyArray<string> => {
      if (sessionId === null || !isEnabled) {
        return NO_CELLS;
      }
      return (state.sessionPhaseRuns[sessionId] ?? []).flatMap((agent) => {
        if (agent.deletedAt != null || agent.status === 'skipped') {
          return [];
        }
        const kind = classifyAgent({ agent, override: state.agentKindOverride[agent.id] ?? null });
        return kind === 'auto' ? [] : [agent.id, kind, agent.status];
      });
    }),
  );
  const candidates = useMemo(() => {
    const found: Array<MentionCandidate> = [];
    for (let at = 0; at + STRIDE <= cells.length; at += STRIDE) {
      const kind = MENTION_WORDS.find((entry) => entry.kind === cells[at + 1])?.kind;
      if (kind !== undefined) {
        found.push({
          id: brandId<AgentId>({ value: cells[at] ?? '' }),
          kind,
          isRunning: cells[at + 2] === 'running',
        });
      }
    }
    return found;
  }, [cells]);
  return useMemo(() => linkAgentMentions({ text, candidates }), [text, candidates]);
};
