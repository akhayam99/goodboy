import { useMemo, useState } from 'react';
import { Button, Notice } from '@goodboy/ui';
import type { Meeting, MeetingId } from '@goodboy/types';
import { useAppStore } from '../../store';
import { useMeetingsLoad } from '../../features/meetings/hooks/useMeetingsLoad';
import { attachDismissals } from '../../features/calendar/attachDismissals';
import { overlapEventOf } from '../../features/calendar/overlapEventOf';
import { rekeyCallMeeting } from '../../features/calendar/rekeyCallMeeting';
import { meetingKeyOf } from '../../features/meetings/meetingKeyOf';

type Props = {
  readonly meetingId: MeetingId;
};

type Attached = {
  readonly previous: Meeting;
  readonly eventTitle: string;
};

export const CalendarMeetingAttach = ({ meetingId }: Props) => {
  useMeetingsLoad();
  const [attached, setAttached] = useState<Attached | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [, setDismissals] = useState(0);
  const list = useAppStore((state) => state.meetingsList);
  const events = useAppStore((state) => state.calendarDay?.events ?? null);
  const meeting = useMemo(
    () => list?.find((entry) => entry.meeting.id === meetingId)?.meeting ?? null,
    [list, meetingId],
  );
  const event = useMemo(
    () =>
      meeting === null || events === null
        ? null
        : overlapEventOf({
            meeting,
            events,
            taken: (list ?? []).map((entry) => entry.meeting),
          }),
    [meeting, events, list],
  );

  const attach = async (): Promise<void> => {
    if (meeting === null || event === null) {
      return;
    }
    setIsBusy(true);
    try {
      const result = await rekeyCallMeeting({
        meetingId,
        to: {
          ...meetingKeyOf({ event }),
          titleSnapshot: event.title,
          startAt: event.start,
          endAt: event.end,
        },
        failureTitle: "Couldn't attach the call",
      });
      if (result.isOk) {
        setAttached({ previous: result.value.previous, eventTitle: event.title });
      }
    } finally {
      setIsBusy(false);
    }
  };

  const undo = async (): Promise<void> => {
    if (attached === null) {
      return;
    }
    setIsBusy(true);
    try {
      const { previous } = attached;
      const result = await rekeyCallMeeting({
        meetingId,
        to: previous,
        failureTitle: "Couldn't undo the attach",
      });
      if (result.isOk) {
        attachDismissals.add(meetingId);
        setAttached(null);
      }
    } finally {
      setIsBusy(false);
    }
  };

  if (attached !== null) {
    return (
      <Notice
        tone="success"
        placement="inline"
        role="status"
        title={`Attached to ${attached.eventTitle}`}
        body="The transcript now lives on that event."
        actions={
          <Button size="sm" variant="secondary" disabled={isBusy} onClick={() => void undo()}>
            Undo
          </Button>
        }
      />
    );
  }
  if (event === null || attachDismissals.has(meetingId)) {
    return null;
  }
  return (
    <Notice
      tone="info"
      placement="inline"
      role="status"
      title={`This call ran during ${event.title}`}
      body="Attach it to the event, or keep it as its own call."
      actions={
        <>
          <Button size="sm" variant="primary" disabled={isBusy} onClick={() => void attach()}>
            {`Attach to ${event.title}`}
          </Button>
          <Button
            size="sm"
            variant="secondary"
            disabled={isBusy}
            onClick={() => {
              attachDismissals.add(meetingId);
              setDismissals((count) => count + 1);
            }}
          >
            Keep it separate
          </Button>
        </>
      }
    />
  );
};
