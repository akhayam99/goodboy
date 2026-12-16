import type { MeetingId } from '@goodboy/types';
import { MEETING_STOP_FIRST_LINE } from '../../../store/slices/meetings/meetingsErrors';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { meetingStateIn } from './meetingStateIn';

type MeetingArgs = {
  readonly meeting: MeetingId;
};

const GONE = 'That meeting is gone.';

export const MEETING_DELETE: AnyVoiceCommand = commandFromStoreWrite<MeetingArgs>({
  command: {
    id: 'meeting.delete',
    area: 'calendar',
    page: 'anywhere',
    args: { meeting: { kind: 'meeting' } },
    effect: 'delete',
    risk: 'confirm',
    verb: 'Delete transcript',
    undo: 'none',
    phrases: {
      it: ['cancella la trascrizione della riunione'],
      en: ['delete the meeting transcript'],
      es: ['borra la transcripción de la reunión'],
      fr: ['supprime la transcription de la réunion'],
      de: ['lösch das Transkript des Meetings'],
    },
    pre: ({ args, state }) => {
      const meeting = meetingStateIn({ state, meetingId: args.meeting });
      if (meeting === null) {
        return { reason: GONE };
      }
      if (meeting.isTranscribing) {
        return { reason: MEETING_STOP_FIRST_LINE };
      }
      return meeting.transcriptMinutes === null && !meeting.hasReport
        ? { reason: 'That meeting has no transcript to delete.' }
        : null;
    },
    confirmNow: ({ args, state }) => {
      const title = meetingStateIn({ state, meetingId: args.meeting })?.meeting.titleSnapshot;
      return {
        text: `Delete the transcript of ${title ?? 'this meeting'}`,
        verb: 'Delete transcript',
      };
    },
    describe: ({ args, state }) => {
      const title = meetingStateIn({ state, meetingId: args.meeting })?.meeting.titleSnapshot;
      return `Delete the transcript of ${title ?? 'the meeting'}`;
    },
    run: async ({ args, env }) => {
      const meeting = meetingStateIn({ state: env.getState(), meetingId: args.meeting });
      if (meeting === null) {
        return { isOk: false, reason: GONE };
      }
      const result = await env.getState().deleteMeetingWithUndo({
        meetingId: args.meeting,
        minutes: meeting.transcriptMinutes ?? 0,
      });
      if (!result.isOk) {
        return { isOk: false, reason: "Couldn't delete the meeting. It is still there." };
      }
      return { isOk: true, touched: [{ kind: 'meeting', id: args.meeting }] };
    },
  },
});
