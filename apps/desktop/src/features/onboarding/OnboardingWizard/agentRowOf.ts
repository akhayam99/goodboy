import type { AuthReason, ProviderDisplayInfo, ProviderStatus } from '../../providers/providers';
import { canPlanRunAgent } from '../../providers/canPlanRunAgent';
import { agentVersionOf } from '../../providers/agentVersionOf';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import type { AgentProviderId } from '../../../store/slices/providers/probeAgent';
import {
  ACTIVE_CONNECT_PHASES,
  type ProviderConnectState,
} from '../../../store/slices/providers/types';
import type { AgentCheck } from './useAgentDetection/agentChecks';

export type AgentRowState =
  | 'looking'
  | 'unchecked'
  | 'ready'
  | 'wrong-plan'
  | 'signin'
  | 'signing'
  | 'installing'
  | 'failed'
  | 'missing'
  | 'broken'
  | 'outdated';

export type AgentRow = {
  readonly id: AgentProviderId;
  readonly label: string;
  readonly product: string;
  readonly state: AgentRowState;
  readonly canVouch: boolean;
  readonly failure: string | null;
};

const UNFINISHED_PHASES: ReadonlySet<ProviderConnectState['phase']> = new Set([
  'failed',
  'blocked',
  'finished-unverified',
]);

type StateParams = {
  readonly id: AgentProviderId;
  readonly info: ProviderDisplayInfo | null;
  readonly status: ProviderStatus | null;
  readonly connect: ProviderConnectState;
  readonly check: AgentCheck;
  readonly authReason: AuthReason | null;
  readonly plan: string | null;
};

type MinimumParams = Pick<StateParams, 'authReason'>;

const minimumVersionOf = ({ authReason }: MinimumParams): string | null =>
  authReason?.kind === 'cli_too_old' ? authReason.minimum : null;

const stateOf = ({
  id,
  info,
  status,
  connect,
  check,
  authReason,
  plan,
}: StateParams): AgentRowState => {
  if (ACTIVE_CONNECT_PHASES.has(connect.phase)) {
    return connect.step === 'install' ? 'installing' : 'signing';
  }
  if (status?.available === true && minimumVersionOf({ authReason }) !== null) {
    return 'outdated';
  }
  if (info?.connection === 'connected') {
    return canPlanRunAgent({ providerId: id, plan }) ? 'ready' : 'wrong-plan';
  }
  if (UNFINISHED_PHASES.has(connect.phase)) {
    return 'failed';
  }
  if (status === null) {
    return check.failure === null ? 'looking' : 'unchecked';
  }
  if (!status.available) {
    if (status.errorKind === 'timeout' || status.errorKind === 'exit') {
      return 'broken';
    }
    return 'missing';
  }
  if (info?.connection === 'error') {
    return 'broken';
  }
  return 'signin';
};

export const agentRowOf = ({
  id,
  info,
  status,
  connect,
  check,
  authReason,
  plan,
}: StateParams): AgentRow => ({
  id,
  label: PROVIDER_LABEL[id],
  product: agentVersionOf({ providerId: id, version: status?.version ?? null }),
  state: stateOf({ id, info, status, connect, check, authReason, plan }),
  canVouch: authReason?.kind !== 'no_status',
  failure: check.failure,
});
