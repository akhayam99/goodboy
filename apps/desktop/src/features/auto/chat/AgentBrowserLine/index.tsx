import { browserAskOf } from '@goodboy/core/auto';
import type { AutoDelegation } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { PAUSED_LINE, SHOW_TAB, actTextOf } from '../../../browser/lendWords';
import { openLiveTab } from '../../../browser/openLiveTab';
import { selectIsLiveTabOnScreen } from '../../../browser/selectIsLiveTabOnScreen';

type Props = {
  readonly sessionId: SessionId;
  readonly delegation: AutoDelegation;
};

export const AgentBrowserLine = ({ sessionId, delegation }: Props) => {
  const tabId = browserAskOf({ request: delegation.request })?.tabId ?? null;
  const lend = useAppStore((state) =>
    tabId === null ? undefined : state.browserLends[sessionId]?.[tabId],
  );
  const isOnScreen = useAppStore(
    (state) => tabId !== null && selectIsLiveTabOnScreen({ state, sessionId, tabId }),
  );
  if (tabId === null || lend === undefined) {
    return null;
  }
  if (!isOnScreen) {
    const look = actionButtonLookOf({ verb: SHOW_TAB, variant: 'secondary' });
    return (
      <div data-agent-browser="paused" className="flex min-w-0 items-center gap-tight">
        <span className="min-w-0 text-meta text-muted-foreground">{PAUSED_LINE}</span>
        <Button
          size="sm"
          variant={look.variant}
          intent={look.intent}
          onClick={() => openLiveTab({ sessionId, tabId })}
        >
          {SHOW_TAB}
        </Button>
      </div>
    );
  }
  if (lend.lastAct === null) {
    return null;
  }
  return (
    <span
      data-agent-browser="working"
      className="min-w-0 break-words text-meta text-muted-foreground"
    >
      {actTextOf({ act: lend.lastAct })}
    </span>
  );
};
