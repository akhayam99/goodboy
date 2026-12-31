import type { AutoDelegation } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { LazyBrowserSteps } from './LazyBrowserSteps';
import { useAgentBrowser } from '../hooks/useAgentBrowser';

type Props = {
  readonly sessionId: SessionId;
  readonly delegation: AutoDelegation;
};

export const AgentPageSteps = ({ sessionId, delegation }: Props) => {
  const browser = useAgentBrowser({ sessionId, delegation });
  return browser.isShown ? <LazyBrowserSteps browser={browser} /> : null;
};
