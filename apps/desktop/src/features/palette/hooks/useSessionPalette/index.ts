import { AGENT_KIND_META, classifyAgent } from '../../../session/agent-kind';
import { useShallow } from 'zustand/react/shallow';
import type { Agent, Session, SessionId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore, useSessionStageInfo } from '../../../../store';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import type {
  AgentActionTarget,
  PullRequestActionTarget,
  TaskActionTarget,
} from '../../../actions/types';
import { openLens } from '../../../session/openLens';
import { recordNextStepOutcome } from '../../../suggestions/useNextStepOutcomes';
import { useSessionSuggestions } from '../../../suggestions/useSessionSuggestions';
import { useSuggestionActions } from '../../../suggestions/useSuggestionActions';
import { paletteTierOf, type PaletteTier } from '../../paletteTiers';
import { pickLiveAgent } from '../../sources/liveAgentEntries';
import { nextEntries, type NextItem } from '../../sources/nextEntries';
import type { PaletteEntry } from '../../types';

type Params = {
  readonly session: Session;
};

type PaletteLiveAgent = {
  readonly target: AgentActionTarget;
  readonly name: string;
  readonly role: string;
};

export type SessionPalette = {
  readonly sessionId: SessionId;
  readonly tier: PaletteTier;
  readonly next: ReadonlyArray<PaletteEntry>;
  readonly liveAgent: PaletteLiveAgent | null;
  readonly pullRequest: PullRequestActionTarget | null;
  readonly task: TaskActionTarget | null;
};

export const useSessionPalette = ({ session }: Params): SessionPalette => {
  const sessionId = session.id as SessionId;
  const agents = useAppStore(
    (s) => s.sessionPhaseRuns[sessionId] ?? EMPTY_ARRAY,
  ) as ReadonlyArray<Agent>;
  const turningIds = useAppStore(
    useShallow((s) =>
      agents.flatMap((agent) =>
        s.agentTurnState[agent.id]?.kind === 'running' ||
        s.agentTurnState[agent.id]?.kind === 'starting'
          ? [agent.id]
          : [],
      ),
    ),
  );
  const selectedAgentId = useAppStore((s) => s.selectedAgentId[sessionId] ?? null);
  const prNumber = useAppStore((s) => s.sessionGithub[sessionId]?.pr?.number ?? null);
  const focusedTask = useAppStore((s) => s.focusedExternalTask[sessionId] ?? null);
  const stageInfo = useSessionStageInfo(session);
  const suggestions = useSessionSuggestions({ session, agents });
  const actionsFor = useSuggestionActions({
    session,
    onSelectQuestions: () => openLens({ sessionId, lens: null }),
  });
  const pending = usePendingAction({ sessionId });

  const items = suggestions.map((suggestion): NextItem => ({
    suggestion,
    actions: actionsFor({ suggestion }),
  }));
  const next = nextEntries({
    items,
    execute: ({ suggestion, actions }) => {
      const primary = actions.primary;
      if (primary === null) {
        return;
      }
      void recordNextStepOutcome({
        sessionId,
        kind: suggestion.kind,
        outcome: 'accepted',
        fingerprint: suggestion.fingerprint,
      });
      void pending.run({
        key: suggestion.id,
        failureTitle: primary.failureTitle,
        task: primary.run,
      });
    },
  });

  const liveAgent = pickLiveAgent({
    agents,
    selectedAgentId,
    isTurnRunning: (agent) => agent.status === 'running' || turningIds.includes(agent.id),
  });

  return {
    sessionId,
    tier: paletteTierOf({
      isArchived: session.archivedAt != null,
      stage: stageInfo.stage,
      suggestionKinds: suggestions.map((suggestion) => suggestion.kind),
    }),
    next,
    liveAgent:
      liveAgent === null
        ? null
        : {
            target: { kind: 'agent', sessionId, agentId: liveAgent.id },
            name: liveAgent.name ?? 'agent',
            role: AGENT_KIND_META[classifyAgent({ agent: liveAgent, override: null })].noun,
          },
    pullRequest: prNumber === null ? null : { kind: 'pullRequest', sessionId, prNumber },
    task:
      focusedTask === null
        ? null
        : {
            kind: 'task',
            sessionId,
            provider: focusedTask.provider,
            externalId: focusedTask.externalId,
            projectId: focusedTask.projectId,
            branch: null,
          },
  };
};
