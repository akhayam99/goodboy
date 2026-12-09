import { useState } from 'react';
import { Button, Notice } from '@goodboy/ui';
import type { MeetingId } from '@goodboy/types';
import { useAppStore } from '../../../store';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { useMeetingsLoad } from '../hooks/useMeetingsLoad';
import { mergeSuggestionOf } from '../merge/mergeSuggestionOf';
import { mergeTargetsOf } from '../merge/mergeTargetsOf';
import { runMerge } from '../merge/runMerge';
import { runUndoMerge } from '../merge/runUndoMerge';
import { useMergeUndoStore } from '../merge/mergeUndoStore';
import { MeetingMergeMenu } from './MeetingMergeMenu';

type Props = {
  readonly meetingId: MeetingId;
};

type RunParams = {
  readonly work: () => Promise<boolean>;
};

export const MeetingMerge = ({ meetingId }: Props) => {
  useMeetingsLoad();
  const [isBusy, setIsBusy] = useState(false);
  const states = useAppStore((state) => state.meetingsList);
  const outcome = useMergeUndoStore((state) => state.outcome);
  const dismissedIds = useMergeUndoStore((state) => state.dismissedIds);
  const meeting = states?.find((entry) => entry.meeting.id === meetingId)?.meeting ?? null;

  const run = async ({ work }: RunParams): Promise<void> => {
    setIsBusy(true);
    try {
      await work();
    } finally {
      setIsBusy(false);
    }
  };

  if (outcome !== null && outcome.receipt.toMeetingId === meetingId) {
    return (
      <Notice
        tone="success"
        placement="inline"
        role="status"
        title={`Merged with the call of ${formatClock({ at: outcome.source.startAt })}`}
        body="The transcript shows both calls and the time between them."
        actions={
          <Button
            size="sm"
            variant="secondary"
            disabled={isBusy}
            onClick={() => void run({ work: runUndoMerge })}
          >
            Undo
          </Button>
        }
      />
    );
  }
  if (meeting === null || states === null) {
    return null;
  }
  const earlier = mergeSuggestionOf({ meeting, states });
  const targets = mergeTargetsOf({ meeting, states });
  const isSuggested = earlier !== null && !dismissedIds.includes(meetingId);
  return (
    <div className="flex min-w-0 flex-col gap-default">
      {isSuggested ? (
        <Notice
          tone="info"
          placement="inline"
          role="status"
          title={`Same call as ${formatClock({ at: earlier.startAt })}?`}
          body="Join this transcript to the earlier one. You can undo it."
          actions={
            <>
              <Button
                size="sm"
                variant="primary"
                disabled={isBusy}
                onClick={() => void run({ work: () => runMerge({ from: meeting, into: earlier }) })}
              >
                Merge
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={isBusy}
                onClick={() =>
                  useMergeUndoStore.setState((current) => ({
                    dismissedIds: [...current.dismissedIds, meetingId],
                  }))
                }
              >
                Keep separate
              </Button>
            </>
          }
        />
      ) : null}
      <div className="flex min-w-0 justify-start">
        <MeetingMergeMenu meeting={meeting} targets={targets} isBusy={isBusy} />
      </div>
    </div>
  );
};
