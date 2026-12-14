import { useState, type ReactNode } from 'react';
import { Button, copyToClipboard } from '@goodboy/ui';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import type { ChipCall } from '../../chip/callChipTypes';
import { joinMeeting } from '../../joinMeeting';
import { UnknownLinkConfirm } from '../../UnknownLinkConfirm';

type Props = {
  readonly link: string;
  readonly isTrusted: boolean;
  readonly call: ChipCall | null;
  readonly isJoined: boolean;
  readonly transcript: ReactNode;
};

const JOIN_PRIMARY = actionButtonLookOf({ verb: 'Join call', variant: 'primary' });
const JOIN_SECONDARY = actionButtonLookOf({ verb: 'Join call', variant: 'secondary' });
const COPY = actionButtonLookOf({ verb: 'Copy link', variant: 'secondary' });
const COPY_KEY = 'copy-link';

export const CallActions = ({ link, isTrusted, call, isJoined, transcript }: Props) => {
  const [isHostShown, setIsHostShown] = useState(false);
  const { pendingKeys, run } = usePendingAction();
  const join = isJoined ? JOIN_SECONDARY : JOIN_PRIMARY;

  return (
    <div className="flex min-w-0 flex-col gap-default">
      <div className="flex flex-wrap items-center gap-tight">
        <Button
          variant={join.variant}
          intent={join.intent}
          size="sm"
          onClick={() => {
            if (isTrusted) {
              void joinMeeting({ link, call });
              return;
            }
            setIsHostShown(true);
          }}
        >
          Join call
        </Button>
        {transcript}
        <Button
          variant={COPY.variant}
          intent={COPY.intent}
          size="sm"
          isBusy={pendingKeys.has(COPY_KEY)}
          onClick={() =>
            void run({
              key: COPY_KEY,
              failureTitle: "Couldn't copy the link",
              task: () => copyToClipboard({ text: link }),
            })
          }
        >
          Copy link
        </Button>
      </div>
      {isHostShown ? (
        <UnknownLinkConfirm
          link={link}
          onConfirm={() => {
            setIsHostShown(false);
            void joinMeeting({ link, call });
          }}
          onCancel={() => setIsHostShown(false)}
        />
      ) : null}
    </div>
  );
};
