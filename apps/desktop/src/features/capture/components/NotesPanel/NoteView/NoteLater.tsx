import { useState } from 'react';
import { Button } from '@goodboy/ui';
import type { ReminderEntry } from '@goodboy/types';
import { usePendingAction } from '../../../../../shared/hooks/usePendingAction';
import { captureDefaultDueOf } from '../../../captureDefaultDueOf';
import { captureAtOf } from '../../../captureAtOf';
import { laterTimesOf } from '../../../laterTimesOf';
import { moveNote } from '../../../moveNote';
import { isRepeatAhead } from '../../../repeat/isRepeatAhead';
import { MomentField } from '../MomentField';

type Props = {
  readonly entry: ReminderEntry;
  readonly now: number;
  readonly onMoved: () => void;
};

type MoveParams = {
  readonly to: number;
  readonly key: string;
};

const PICKED = 'picked';

export const NoteLater = ({ entry, now, onMoved }: Props) => {
  const [isPicking, setIsPicking] = useState(false);
  const at = captureAtOf({ entry, now });
  const isAhead = isRepeatAhead({ entry, now });
  const { pendingKeys, run } = usePendingAction({ workspaceId: entry.workspaceId });
  const move = ({ to, key }: MoveParams): Promise<boolean> =>
    run({
      key,
      failureTitle: "Couldn't move the reminder",
      task: async () => {
        const result = await moveNote({ entry, at: to });
        if (result.isOk) {
          onMoved();
        }
      },
    });
  return (
    <div
      role="group"
      aria-label={at === null ? 'Remind me' : 'Later'}
      className="flex min-w-0 flex-col gap-tight"
    >
      <div className="flex min-w-0 flex-wrap gap-tight">
        {laterTimesOf({ now })
          .filter((time) => !isAhead || time.at > (at ?? 0))
          .map((time) => (
            <Button
              key={time.label}
              variant="secondary"
              size="sm"
              isBusy={pendingKeys.has(time.label)}
              onClick={() => void move({ to: time.at, key: time.label })}
            >
              {time.label}
            </Button>
          ))}
        <Button
          variant="secondary"
          size="sm"
          aria-expanded={isPicking}
          onClick={() => setIsPicking((isOpen) => !isOpen)}
        >
          Pick a day
        </Button>
      </div>
      {isPicking ? (
        <MomentField
          at={at !== null && at > now ? at : captureDefaultDueOf({ now })}
          now={now}
          hasDay
          hasHour
          onSet={(next) => void move({ to: next, key: PICKED })}
        />
      ) : null}
    </div>
  );
};
