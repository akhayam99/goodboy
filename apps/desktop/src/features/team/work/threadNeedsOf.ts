import type { HandleTable } from '@goodboy/core/voice';
import { isRecord } from '@goodboy/types/helpers';
import type { ResolvedValue } from '../../commands/resolvedArgs';
import { mailCheckOfferOf } from '../../mail/work/mailCheckOfferOf';
import { mailFactLineOf } from '../../mail/work/mailFactLineOf';
import { MEETING_ARG_KIND } from '../../voice/tools/look/untrusted/meetings/meetingArgKind';
import { THREAD_ARG_KIND } from '../../voice/tools/look/untrusted/threads/threadArgKind';
import { THREAD_LOOK_LIMITS } from './THREAD_LOOK_LIMITS';
import type { LookNeed, LookOffer } from './threadLookTypes';

type Params = {
  readonly asked: unknown;
  readonly offer: LookOffer;
  readonly handles: HandleTable<ResolvedValue>;
};

type NeedParams = Omit<Params, 'asked'> & {
  readonly record: Record<string, unknown>;
};

type ReadNeed = (params: NeedParams) => LookNeed | null;

type IdParams = Pick<NeedParams, 'record' | 'handles'> & { readonly kind: string };

type RecordParams = Pick<NeedParams, 'record'>;

const MAX_ASKED = 12;
const TASK_KIND = 'record';

const askedWordsOf = ({ record }: RecordParams): string => {
  const words = record['words'];
  return typeof words === 'string'
    ? mailFactLineOf({ text: words, max: THREAD_LOOK_LIMITS.wordChars })
    : '';
};

const askedIdOf = ({ record, handles, kind }: IdParams): string | null => {
  const id = record['id'];
  return typeof id === 'string' && handles.entryOf({ handle: id })?.kind === kind ? id : null;
};

const NEEDS: ReadonlyMap<unknown, ReadNeed> = new Map<unknown, ReadNeed>([
  [
    'channel',
    ({ record, offer }) =>
      offer.channelName === null ? null : { from: 'channel', words: askedWordsOf({ record }) },
  ],
  [
    'threads',
    ({ record, offer }) => {
      const words = askedWordsOf({ record });
      return offer.hasThreads && words !== '' ? { from: 'threads', words } : null;
    },
  ],
  [
    'thread',
    ({ record, handles }) => {
      const id = askedIdOf({ record, handles, kind: THREAD_ARG_KIND });
      return id === null ? null : { from: 'thread', id };
    },
  ],
  [
    'tasks',
    ({ record, offer }) => {
      const words = askedWordsOf({ record });
      return offer.trackers.length > 0 && words !== '' ? { from: 'tasks', words } : null;
    },
  ],
  [
    'task',
    ({ record, handles }) => {
      const id = askedIdOf({ record, handles, kind: TASK_KIND });
      return id === null ? null : { from: 'task', id };
    },
  ],
  [
    'meetings',
    ({ record, offer }) =>
      offer.hasMeetings ? { from: 'meetings', words: askedWordsOf({ record }) } : null,
  ],
  [
    'report',
    ({ record, offer, handles }) => {
      const id = askedIdOf({ record, handles, kind: MEETING_ARG_KIND });
      return id === null || !offer.hasMeetings ? null : { from: 'report', id };
    },
  ],
  [
    'said',
    ({ record, offer, handles }) => {
      const id = askedIdOf({ record, handles, kind: MEETING_ARG_KIND });
      const words = askedWordsOf({ record });
      return id === null || !offer.hasMeetings || words === '' ? null : { from: 'said', id, words };
    },
  ],
  [
    'code',
    ({ record, offer }) =>
      offer.projects.length === 0
        ? null
        : { from: 'code', account: mailCheckOfferOf({ account: record['look'] })?.account ?? null },
  ],
]);

export const threadNeedsOf = ({ asked, offer, handles }: Params): ReadonlyArray<LookNeed> => {
  if (!Array.isArray(asked)) {
    return [];
  }
  const needs = asked.slice(0, MAX_ASKED).flatMap((record: unknown): ReadonlyArray<LookNeed> => {
    const need = isRecord(record)
      ? NEEDS.get(record['from'])?.({ record, offer, handles })
      : undefined;
    return need == null ? [] : [need];
  });
  const once = [...new Map(needs.map((need) => [JSON.stringify(need), need])).values()];
  return [
    ...once.filter(({ from }) => from !== 'code'),
    ...once.filter(({ from }) => from === 'code'),
  ];
};
