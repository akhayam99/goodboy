import { Button, ConfirmPopover, ICON_SIZE, Tooltip, cn, useCopyLink } from '@goodboy/ui';
import { SquareArrowOutUpRight, TriangleAlert } from '@goodboy/ui/icons';
import { useState } from 'react';
import { requestOpenLink } from '../../../../../shared/lib/requestOpenLink';
import type { MailLinkSight } from '../../../view/mailProseTypes';

type Props = {
  readonly text: string;
  readonly address: string;
  readonly sight: MailLinkSight;
  readonly hasNote: boolean;
};

export const MailProseLink = ({ text, address, sight, hasNote }: Props) => {
  const [isAsking, setIsAsking] = useState(false);
  const { copiedKey, failedKey, copy } = useCopyLink();
  const isWarning = sight.tone === 'warning';
  const Icon = isWarning ? TriangleAlert : SquareArrowOutUpRight;
  const copyLabel = copiedKey === null ? 'Copy link' : 'Copied';
  return (
    <>
      <ConfirmPopover
        isOpen={isAsking}
        align="start"
        anchorClassName="inline"
        role={isWarning ? 'caution' : 'primary'}
        isCancelLeading={isWarning}
        icon={<Icon size={ICON_SIZE.control} aria-hidden />}
        title={`Open ${sight.host}?`}
        description={sight.reason}
        confirmLabel="Open link"
        altAction={{
          label: failedKey === null ? copyLabel : "Couldn't copy",
          onClick: () => void copy({ text: address }),
        }}
        onConfirm={() => {
          requestOpenLink({ url: address });
          setIsAsking(false);
        }}
        onCancel={() => setIsAsking(false)}
        trigger={() => (
          <Tooltip content={sight.host}>
            <Button
              variant="word"
              size="word"
              className="text-left wrap-anywhere"
              aria-label={`${text}, ${sight.host}`}
              aria-haspopup="dialog"
              onClick={() => setIsAsking(true)}
            >
              {text}
            </Button>
          </Tooltip>
        )}
      />
      {sight.note === null || !hasNote ? null : (
        <span className={cn('text-meta', isWarning ? 'text-warning' : 'text-faint-foreground')}>
          {` ${sight.note}`}
        </span>
      )}
    </>
  );
};
