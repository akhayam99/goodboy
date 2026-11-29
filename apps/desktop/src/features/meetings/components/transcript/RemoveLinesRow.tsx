import { useState } from 'react';
import { Button, ICON_SIZE, InlineConfirm } from '@goodboy/ui';
import { Trash2 } from '@goodboy/ui/icons';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { countNoun } from '../../../../shared/utils/countNoun';
import { removeLinesConfirmOf } from '../../copy/removeLinesConfirmOf';
import type { RemoveLineTarget } from './removeLineTargetsOf';

type Props = {
  readonly meetingId: MeetingId;
  readonly entry: RemoveLineTarget;
};

export const RemoveLinesRow = ({ meetingId, entry }: Props) => {
  const [isConfirming, setIsConfirming] = useState(false);
  const removeMeetingLines = useAppStore((state) => state.removeMeetingLines);
  const confirm = removeLinesConfirmOf({ speakerName: entry.name, lineCount: entry.lineCount });

  if (isConfirming) {
    return (
      <li data-remove-lines={entry.key} className="min-w-0">
        <InlineConfirm
          role="danger"
          icon={<Trash2 size={ICON_SIZE.notice} aria-hidden />}
          title={confirm.title}
          description={confirm.line}
          confirmLabel={confirm.confirmLabel}
          cancelLabel={confirm.cancelLabel}
          onConfirm={async () => {
            await removeMeetingLines({ meetingId, target: entry.target, now: Date.now() });
          }}
          onCancel={() => setIsConfirming(false)}
        />
      </li>
    );
  }
  return (
    <li data-remove-lines={entry.key} className="flex min-w-0 items-center gap-2">
      <span className="min-w-0 flex-1 text-body text-foreground">
        {`${entry.name}, ${countNoun({ count: entry.lineCount, one: 'line' })}`}
      </span>
      <Button
        size="xs"
        variant="ghost-danger"
        intent="destructive"
        onClick={() => setIsConfirming(true)}
      >
        Remove lines
      </Button>
    </li>
  );
};
