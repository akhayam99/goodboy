import type { SessionId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { PAUSED_LINE, SHOW_TAB } from '../../../browser/lendWords';
import { openLiveTab } from '../../../browser/openLiveTab';

type Props = {
  readonly sessionId: SessionId;
  readonly tabId: string;
};

export const AgentBrowserLine = ({ sessionId, tabId }: Props) => (
  <div data-agent-browser="paused" className="flex min-w-0 items-center gap-tight">
    <span className="min-w-0 text-ui text-muted-foreground">{PAUSED_LINE}</span>
    <Button
      size="sm"
      {...actionButtonLookOf({ verb: SHOW_TAB, variant: 'secondary' })}
      onClick={() => openLiveTab({ sessionId, tabId })}
    >
      {SHOW_TAB}
    </Button>
  </div>
);
