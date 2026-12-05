import { useShallow } from 'zustand/react/shallow';
import type { AgentId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { AgentKind } from '../../agent-kind';

type Params = {
  readonly agents: ReadonlyArray<{ readonly id: AgentId }>;
};

export const useAgentKindOverrides = ({ agents }: Params): Readonly<Record<AgentId, AgentKind>> =>
  useAppStore(
    useShallow((state) =>
      Object.fromEntries(
        agents.flatMap((agent) => {
          const kind = state.agentKindOverride[agent.id];
          return kind === undefined ? [] : [[agent.id, kind] as const];
        }),
      ),
    ),
  );
