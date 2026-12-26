import { useShallow } from 'zustand/react/shallow';
import type { ProviderId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { accountPlanOf } from '../../../../store/slices/providers/accountPlanOf';
import type { AgentProviderId } from '../../../../store/slices/providers/probeAgent';
import type { ProviderStatus } from '../../../providers/providers';
import { AGENT_ROW_IDS } from '../agentRowIds';
import { agentRowOf, type AgentRow } from '../agentRowOf';
import { readyAgents } from '../readyAgents';
import { statusOfInfo } from '../../../providers/statusOfInfo';
import { useAgentDetection } from '../useAgentDetection';

export type AgentRows = {
  readonly rows: ReadonlyArray<AgentRow>;
  readonly ready: ReadonlyArray<ProviderId>;
};

type InfoParams = {
  readonly id: AgentProviderId;
};

export const useAgentRows = (): AgentRows => {
  const detection = useAgentDetection();
  const providers = useAppStore((state) => state.providers);
  const connect = useAppStore((state) => state.providerConnect);
  const stored = useAppStore(
    useShallow((state) => ({
      anthropic: state.providerStatus,
      codex: state.codexStatus,
      cursor: state.cursorStatus,
      gemini: state.geminiStatus,
    })),
  );
  const authReasons = useAppStore(
    useShallow((state) => ({
      anthropic: state.authResults?.anthropic?.reason ?? null,
      codex: state.authResults?.codex?.reason ?? null,
      cursor: state.authResults?.cursor?.reason ?? null,
      gemini: state.authResults?.gemini?.reason ?? null,
      copilot: state.authResults?.copilot?.reason ?? null,
    })),
  );
  const plans = useAppStore(
    useShallow((state) => AGENT_ROW_IDS.map((providerId) => accountPlanOf({ state, providerId }))),
  );
  const authResults = useAppStore((state) => state.authResults);
  const ready = readyAgents({ providers, connect, authResults });
  const infoOf = ({ id }: InfoParams) => providers.find((provider) => provider.id === id) ?? null;
  const statuses: Readonly<Record<AgentProviderId, ProviderStatus | null>> = {
    ...stored,
    copilot: statusOfInfo({ id: 'copilot', info: infoOf({ id: 'copilot' }) }),
  };
  const rows = AGENT_ROW_IDS.map((id, index) =>
    agentRowOf({
      id,
      info: infoOf({ id }),
      status: statuses[id],
      connect: connect[id],
      check: detection.checks[id],
      authReason: authReasons[id],
      plan: plans[index] ?? null,
    }),
  );
  const unfit = new Set<ProviderId>(
    rows.filter((row) => row.state === 'wrong-plan').map((row) => row.id),
  );
  return {
    rows,
    ready: ready.filter((id) => !unfit.has(id)),
  };
};
