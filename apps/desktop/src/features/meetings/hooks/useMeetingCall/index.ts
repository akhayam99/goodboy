import { useEffect, useState } from 'react';
import type { Meeting } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { callsOf } from '../../../calendar/chip/callsOf';
import type { ChipCall } from '../../../calendar/chip/callChipTypes';
import { reportChipError } from '../../../calendar/chip/reportChipError';
import { listCalendarEvents } from '../../../calendar/listCalendarEvents';

type Params = {
  readonly meeting: Meeting;
};

type MeetingCall = {
  readonly isReady: boolean;
  readonly link: string | null;
  readonly isTrusted: boolean;
  readonly canJoin: boolean;
  readonly call: ChipCall | null;
};

const LOADING: MeetingCall = {
  isReady: false,
  link: null,
  isTrusted: false,
  canJoin: false,
  call: null,
};
const NO_CALL: MeetingCall = {
  isReady: true,
  link: null,
  isTrusted: false,
  canJoin: false,
  call: null,
};

export const useMeetingCall = ({ meeting }: Params): MeetingCall => {
  const sources = useAppStore((state) => state.calendarSources);
  const roles = useAppStore((state) => state.calendarRoles);
  const [found, setFound] = useState<MeetingCall>(LOADING);
  const { id, sourceId, eventUid, occurrenceDate, startAt, endAt } = meeting;

  useEffect(() => {
    const source = sources.find((candidate) => candidate.id === sourceId);
    if (source === undefined) {
      setFound(NO_CALL);
      return;
    }
    let isStale = false;
    listCalendarEvents({
      sources: [{ id: source.id, kind: source.kind }],
      from: startAt,
      to: endAt + 1,
    })
      .then((listed) => {
        if (isStale) {
          return;
        }
        const event = listed.items.find(
          (candidate) => candidate.uid === eventUid && candidate.start === occurrenceDate,
        );
        if (event === undefined || event.callLink === null) {
          setFound(NO_CALL);
          return;
        }
        const now = Date.now();
        setFound({
          isReady: true,
          link: event.callLink,
          isTrusted: event.isCallLinkTrusted,
          canJoin: event.end > now && event.status !== 'cancelled',
          call: callsOf({ events: [event], roles, now })[0] ?? null,
        });
      })
      .catch((error: unknown) => {
        if (isStale) {
          return;
        }
        setFound(NO_CALL);
        reportChipError({ title: "Couldn't read the call link", error });
      });
    return () => {
      isStale = true;
    };
  }, [id, sources, roles, sourceId, eventUid, occurrenceDate, startAt, endAt]);

  return found;
};
