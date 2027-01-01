import { useMemo } from 'react';
import type { Agent, AgentId, MountId, SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { livePhraseOf, THINKING_PHRASE } from '../../../utils/livePhraseOf';
import type { TranscriptItem } from '../../../utils/transcript-items';
import { heldForOf } from '../heldForOf';
import { waitingForOf } from '../waitingForOf';

type Params = {
  readonly sessionId: SessionId;
  readonly agentId: AgentId | null;
  readonly mountId: MountId | undefined;
  readonly agents: ReadonlyArray<Agent>;
  readonly lastItem: TranscriptItem | undefined;
};

type LivePhrase = {
  readonly phrase: string;
  readonly waitingFor: string | null;
};

export const useLivePhrase = ({
  sessionId,
  agentId,
  mountId,
  agents,
  lastItem,
}: Params): LivePhrase => {
  const heldFor = useAppStore((state) => heldForOf({ state, agentId }));
  const project = useAppStore((state) =>
    mountId === undefined
      ? null
      : ((state.sessionProjectMounts[sessionId] ?? []).find((mount) => mount.mountId === mountId)
          ?.mountName ?? null),
  );
  const phrase = useMemo(
    () => (heldFor === null ? livePhraseOf({ lastItem, project }) : THINKING_PHRASE),
    [heldFor, lastItem, project],
  );
  const waitingFor = useMemo(
    () => heldFor ?? waitingForOf({ agents, parentId: agentId }),
    [agentId, agents, heldFor],
  );
  return { phrase, waitingFor };
};
