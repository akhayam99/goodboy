import type { AuthReason, ProviderDisplayInfo } from '../../providers';
import type { ProviderLifecycleState } from '../../../../store/slices/providers/types';
import type { AgentInstall } from './agentFacts';

type Params = {
  readonly info: ProviderDisplayInfo | null;
  readonly reason: AuthReason | null;
  readonly lifecycle: ProviderLifecycleState;
};

export const agentInstallOf = ({ info, reason, lifecycle }: Params): AgentInstall => {
  if (info === null || info.connection === 'missing') {
    return { kind: 'missing' };
  }
  if (reason?.kind === 'cli_too_old') {
    const isUpdate = lifecycle.action === 'update';
    return {
      kind: 'too-old',
      minimum: reason.minimum,
      isUpdating: isUpdate && lifecycle.phase === 'updating',
      failure:
        isUpdate && lifecycle.phase === 'error'
          ? (lifecycle.errorTail ?? "The update didn't finish.")
          : null,
    };
  }
  if (info.errorKind === 'timeout' || info.errorKind === 'exit') {
    return { kind: 'broken', detail: info.error };
  }
  if (info.connection !== 'connected' && (info.version ?? null) === null) {
    return { kind: 'missing' };
  }
  return { kind: 'ready' };
};
