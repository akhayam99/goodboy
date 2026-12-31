import { useState } from 'react';
import { FoldLine, StatusDot } from '@goodboy/ui';
import { closedStepsLineOf } from '../closedStepsLineOf';
import type { AgentBrowser } from '../../hooks/useAgentBrowser';
import { BrowserStepList } from './BrowserStepList';

type Props = {
  readonly browser: AgentBrowser;
};

export const BrowserSteps = ({ browser }: Props) => {
  const { steps, isOver } = browser;
  const [isOpen, setIsOpen] = useState(false);
  if (!isOver) {
    return <BrowserStepList browser={browser} />;
  }
  const hasFailed = steps.at(-1)?.outcome === 'failed';
  return (
    <FoldLine
      look="row"
      glyph={<StatusDot tone={hasFailed ? 'danger' : 'neutral'} size="sm" isRing={!hasFailed} />}
      dataAttributes={{ 'data-browser-steps': 'closed' }}
      isOpen={isOpen}
      isBodyFlush
      onSelect={() => setIsOpen((wasOpen) => !wasOpen)}
      body={<BrowserStepList browser={browser} />}
    >
      {closedStepsLineOf({ steps })}
    </FoldLine>
  );
};
