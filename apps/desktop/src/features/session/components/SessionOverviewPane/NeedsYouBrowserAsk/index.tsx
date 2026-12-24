import { Button } from '@goodboy/ui';
import type { BrowserLend } from '../../../../../store/slices/browser-lend/types';
import { actionButtonLookOf } from '../../../../actions/actionButtonLookOf';
import { openAskedTab } from '../../../../browser/openAskedTab';
import { OPEN_TAB, askWaitingTextOf } from '../../../../browser/lendWords';
import { NeedsYouTile } from '../../MoveCard/NeedsYouTile';

type Props = {
  readonly lend: BrowserLend;
  readonly isPrimary: boolean;
};

export const NeedsYouBrowserAsk = ({ lend, isPrimary }: Props) => {
  const { ask } = lend;
  if (ask === null) {
    return null;
  }
  const look = actionButtonLookOf({ verb: OPEN_TAB, variant: isPrimary ? 'primary' : 'quiet' });
  return (
    <NeedsYouTile
      moveId={`browser-ask:${ask.id}`}
      sentKey={null}
      isPrimary={isPrimary}
      title={askWaitingTextOf({ ask, origin: lend.origin })}
      meta=""
      actions={
        <Button
          size="sm"
          variant={look.variant}
          intent={look.intent}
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
