import type { AgentId, SessionId } from '@goodboy/types';
import { LazyBrowserSteps } from '../browserSteps/LazyBrowserSteps';
import type { AgentBrowser } from '../hooks/useAgentBrowser';
import { AgentBrowserLine } from './AgentBrowserLine';
import type { AgentTry } from './agentTriesOf';
import { AgentTryLines } from './AgentTryLines';

type Props = {
  readonly sessionId: SessionId;
  readonly tries: ReadonlyArray<AgentTry>;
  readonly browser: AgentBrowser;
  readonly hiddenTabId: string | null;
  readonly onOpen: (agentId: AgentId) => void;
};

export const AgentRowBelow = ({ sessionId, tries, browser, hiddenTabId, onOpen }: Props) => (
  <>
    {tries.length === 0 ? null : <AgentTryLines tries={tries} onOpen={onOpen} />}
    {browser.isShown ? <LazyBrowserSteps browser={browser} /> : null}
    {hiddenTabId === null ? null : <AgentBrowserLine sessionId={sessionId} tabId={hiddenTabId} />}
  </>
);
