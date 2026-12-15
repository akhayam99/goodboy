import { useCallback, useState } from 'react';

export type AgentFocus = {
  readonly agentId: string;
  readonly label: string;
};

type FocusParams = {
  readonly agentId: string;
  readonly label: string;
};

export type AgentFocusState = {
  readonly focus: AgentFocus | null;
  readonly focusAgent: (params: FocusParams) => void;
  readonly clearFocus: () => void;
};

export const useAgentFocus = (): AgentFocusState => {
  const [focus, setFocus] = useState<AgentFocus | null>(null);
  const focusAgent = useCallback(
    ({ agentId, label }: FocusParams) => setFocus({ agentId, label }),
    [],
  );
  const clearFocus = useCallback(() => setFocus(null), []);
  return { focus, focusAgent, clearFocus };
};
