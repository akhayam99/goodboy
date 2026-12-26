import { Button } from '@goodboy/ui';
import type { BrowserLend } from '../../../../../store/slices/browser-lend/types';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { openAskedTab } from '../../../../browser/openAskedTab';
import { OPEN_TAB, lendWaitingTextOf, originTextOf } from '../../../../browser/lendWords';
import type { NeedLook } from '../../MoveCard/needLook';
import { NeedsYouTile } from '../../MoveCard/NeedsYouTile';

const WAITS_IN_BROWSER = 'The Scout waits in the browser.';

type Props = {
  readonly lend: BrowserLend;
  readonly isPrimary: boolean;
  readonly look?: NeedLook;
};

export const NeedsYouBrowserAsk = ({ lend, isPrimary, look = 'row' }: Props) => {
  const verbLook = actionButtonLookOf({ verb: OPEN_TAB, variant: isPrimary ? 'primary' : 'quiet' });
  const isSignIn = lend.ask === null;
  return (
    <NeedsYouTile
      look={look}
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
          variant={verbLook.variant}
          intent={verbLook.intent}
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
