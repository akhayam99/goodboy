import type { ProviderConnectPhase } from '../../../../store/slices/providers';
import { ACTIVE_CONNECT_PHASES } from '../../../../store/slices/providers/types';

type Params = {
  readonly phase: ProviderConnectPhase;
};

export const isConnectRunning = ({ phase }: Params): boolean => ACTIVE_CONNECT_PHASES.has(phase);
