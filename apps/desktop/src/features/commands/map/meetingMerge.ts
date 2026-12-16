import type { MeetingId } from '@goodboy/types';
import { mergeTargetsOf } from '../../meetings/merge/mergeTargetsOf';
import { runMerge } from '../../meetings/merge/runMerge';
import type { AppStore } from '../../../store/store';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { meetingStateIn } from './meetingStateIn';

type MergeArgs = {
  readonly meeting: MeetingId;
  readonly into: MeetingId;
};

type PairParams = {
  readonly args: MergeArgs;
  readonly state: AppStore;
};

const pairOf = ({ args, state }: PairParams) => {
  const from = meetingStateIn({ state, meetingId: args.meeting });
  if (from === null || from.isTranscribing) {
    return null;
  }
  const into = mergeTargetsOf({ meeting: from.meeting, states: state.meetingsList ?? [] }).find(
    (candidate) => candidate.id === args.into,
  );
  return into === undefined ? null : { from: from.meeting, into };
};

const textOf = ({ args, state }: PairParams): string => {
  const from = meetingStateIn({ state, meetingId: args.meeting })?.meeting.titleSnapshot;
  const into = meetingStateIn({ state, meetingId: args.into })?.meeting.titleSnapshot;
  return `Merge ${from ?? 'the meeting'} into ${into ?? 'the other meeting'}`;
};

export const MEETING_MERGE: AnyVoiceCommand = commandFromStoreWrite<MergeArgs>({
  command: {
    id: 'meeting.merge',
    area: 'calendar',
    page: 'anywhere',
    args: { meeting: { kind: 'meeting' }, into: { kind: 'meeting' } },
    effect: 'write',
    risk: 'confirm',
    verb: 'Merge',
    undo: 'none',
    phrases: {
      it: ['unisci la riunione a quella di prima'],
      en: ['merge the meeting into the earlier one'],
      es: ['une la reunión con la anterior'],
      fr: ['fusionne la réunion avec la précédente'],
      de: ['führ das Meeting mit dem vorigen zusammen'],
    },
    pre: ({ args, state }) =>
      pairOf({ args, state }) === null
        ? { reason: 'Those two calls cannot be merged right now.' }
        : null,
    confirmNow: ({ args, state }) => ({ text: textOf({ args, state }), verb: 'Merge' }),
    describe: textOf,
    run: async ({ args, env }) => {
      const pair = pairOf({ args, state: env.getState() });
      if (pair === null) {
        return { isOk: false, reason: 'Those two calls cannot be merged right now.' };
      }
      const isMerged = await runMerge(pair);
      return isMerged
        ? { isOk: true, touched: [{ kind: 'meeting', id: args.into }] }
        : { isOk: false, reason: "Couldn't merge the calls. Both are still there." };
    },
  },
});
