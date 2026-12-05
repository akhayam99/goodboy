import { useCallback } from 'react';
import type { WeekGridJoinParams } from '@goodboy/ui';
import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { callsOf } from '../../chip/callsOf';
import { joinMeeting } from '../../joinMeeting';

type Params = {
  readonly events: ReadonlyArray<CalendarEvent>;
};

export const useJoinEvent = ({ events }: Params) => {
  return useCallback(
    ({ key }: WeekGridJoinParams) => {
      const event = events.find((candidate) => candidate.id === key);
      if (event === undefined || event.callLink === null) {
        return;
      }
      const roles = useAppStore.getState().calendarRoles;
      const call = callsOf({ events: [event], roles, now: Date.now() })[0] ?? null;
      void joinMeeting({ link: event.callLink, call });
    },
    [events],
  );
};
