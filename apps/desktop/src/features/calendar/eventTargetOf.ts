import type { CalendarEvent } from '@goodboy/types';
import { useAppStore } from '../../store';
import type { EventTranscribing } from '../actions/kinds/event';
import type { ObjectTarget } from '../actions/types';
import { canTranscribeNowOf } from '../meetings/canTranscribeNowOf';
import { meetingStateForEventOf } from '../meetings/meetingStateForEventOf';
import { startEventTranscript } from '../meetings/startEventTranscript';
import { storedMeetingTargetOf } from '../meetings/storedMeetingTargetOf';
import { callChipCommands } from './chip/callChipCommands';
import { useCallChipRecorderStore } from './chip/callChipRecorderStore';
import { callsOf } from './chip/callsOf';
import { isRecorderActive } from './chip/isRecorderActive';
import { joinMeeting } from './joinMeeting';

type Params = {
  readonly event: CalendarEvent;
  readonly now: number;
  readonly onOpen: () => void;
};

type TranscribingParams = Pick<Params, 'event' | 'now'> & {
  readonly meetingId: string | null;
};

const transcribingOf = ({ event, now, meetingId }: TranscribingParams): EventTranscribing => {
  const { snapshot } = useCallChipRecorderStore.getState();
  const isActive = snapshot !== null && isRecorderActive({ snapshot });
  if (isActive && snapshot.meetingKey === meetingId) {
    return 'on';
  }
  if (!canTranscribeNowOf({ event, now })) {
    return 'none';
  }
  return isActive ? 'elsewhere' : 'can-start';
};

export const eventTargetOf = ({ event, now, onOpen }: Params): ObjectTarget | null => {
  const state = useAppStore.getState();
  const meeting = meetingStateForEventOf({ list: state.meetingsList, event });
  const meetingId = meeting?.meeting.id ?? null;
  const transcribing = transcribingOf({ event, now, meetingId });
  if (event.end <= now && transcribing !== 'on') {
    return meeting === null ? null : storedMeetingTargetOf({ state: meeting });
  }
  const link = event.callLink;
  if (link === null && transcribing === 'none') {
    return null;
  }
  return {
    kind: 'event',
    facts: {
      link,
      transcribing,
      onJoin: () => {
        if (link === null) {
          return;
        }
        if (!event.isCallLinkTrusted) {
          onOpen();
          return;
        }
        const call = callsOf({ events: [event], roles: state.calendarRoles, now })[0] ?? null;
        return joinMeeting({ link, call });
      },
      onStart: () => startEventTranscript({ event, now: Date.now() }),
      onStop: async () => {
        if (meetingId !== null) {
          await callChipCommands.act({
            action: { kind: 'recorder', op: 'stop', meetingKey: meetingId },
          });
        }
      },
    },
  };
};
