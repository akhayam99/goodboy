import { Button } from '@goodboy/ui';
import type { BrowserLend } from '../../../../../store/slices/browser-lend/types';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { openAskedTab } from '../../../../browser/openAskedTab';
import { OPEN_TAB, lendWaitingTextOf, originTextOf } from '../../../../browser/lendWords';
import { NeedsYouTile } from '../../MoveCard/NeedsYouTile';

const WAITS_IN_BROWSER = 'The Scout waits in the browser.';

type Props = {
  readonly lend: BrowserLend;
  readonly isPrimary: boolean;
};

export const NeedsYouBrowserAsk = ({ lend, isPrimary }: Props) => {
  const look = actionButtonLookOf({ verb: OPEN_TAB, variant: isPrimary ? 'primary' : 'quiet' });
  const isSignIn = lend.ask === null;
  return (
    <NeedsYouTile
      moveId={`browser-ask:${lend.ask?.id ?? lend.tabId}`}
      sentKey={null}
      isPrimary={isPrimary}
      title={
        isSignIn
          ? `Sign in to ${originTextOf({ origin: lend.origin })}`
          : lendWaitingTextOf({ lend })
      }
      meta={isSignIn ? WAITS_IN_BROWSER : ''}
      actions={
        <Button
          size="sm"
          variant={look.variant}
          intent={look.intent}
          isFlush={!isPrimary}
          data-move-verb=""
          className="shrink-0"
          onClick={() => openAskedTab({ sessionId: lend.sessionId })}
        >
          {OPEN_TAB}
        </Button>
      }
      below={null}
    />
  );
};
