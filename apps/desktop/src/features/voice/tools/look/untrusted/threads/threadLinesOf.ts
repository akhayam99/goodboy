import type { HandleTable } from '@goodboy/core/voice';
import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { formatAge } from '../../../../../../shared/utils/time/formatAge';
import { teamThreadKeyOf } from '../../../../../../store/slices/team/teamThreadKeyOf';
import type { ResolvedValue } from '../../../../../commands/resolvedArgs';
import { mailFactLineOf } from '../../../../../mail/work/mailFactLineOf';
import { openLineOf } from '../../../../../team/look/openLineOf';
import type { OpenThreadHit } from '../../../../../team/look/openThreadHitsOf';
import { teamFaceOf } from '../../../../../team/view/teamFaceOf';
import type { TeamWords } from '../../../../../team/view/teamWordsTypes';
import { meetingLineOf } from '../meetings/meetingLineOf';
import { UNTRUSTED_CAPS } from '../untrustedCaps';
import { namedWhenOf } from './namedWhenOf';
import { THREAD_ARG_KIND } from './threadArgKind';

export type ThreadLine = {
  readonly thread: string;
  readonly channel: string;
  readonly from: string;
  readonly line: string;
  readonly age?: string;
  readonly when?: string;
  readonly isNamingThem?: boolean;
  readonly isWaiting?: boolean;
  readonly isOpenNow?: boolean;
};

type Params = {
  readonly hits: ReadonlyArray<OpenThreadHit>;
  readonly workspaceId: WorkspaceId;
  readonly handles: HandleTable<ResolvedValue>;
  readonly words: TeamWords;
  readonly query: string;
  readonly userId: string;
  readonly onScreen: TeamThreadKey | null;
  readonly now: number;
};

const { threadRows, threadListChars, threadNameChars, threadLineChars } = UNTRUSTED_CAPS;
const WHOLE = Number.MAX_SAFE_INTEGER;

export const threadLinesOf = ({
  hits,
  workspaceId,
  handles,
  words,
  query,
  userId,
  onScreen,
  now,
}: Params): ReadonlyArray<ThreadLine> => {
  const ownName = words.people.get(userId)?.name ?? '';
  const lines: Array<ThreadLine> = [];
  let left: number = threadListChars;
  for (const { row, channel, person, text, fileNames, namedAt } of hits.slice(0, threadRows)) {
    const { channelId, threadTs } = row;
    const value = teamThreadKeyOf({ workspaceId, channelId, threadTs });
    const name = person.userId === userId ? 'The person' : teamFaceOf({ person, words }).name;
    const whole = openLineOf({ text, fileNames, words, max: WHOLE });
    const line: ThreadLine = {
      thread: handles.handleOf({ kind: THREAD_ARG_KIND, value }),
      channel: `#${mailFactLineOf({ text: channel.name, max: threadNameChars })}`,
      from: mailFactLineOf({ text: name, max: threadNameChars }),
      line: meetingLineOf({
        text: whole,
        query: namedAt === undefined ? query : ownName,
        max: threadLineChars,
      }),
      ...(namedAt === undefined
        ? { age: formatAge({ from: Number(row.lastTs) * 1000, now }) }
        : { when: namedWhenOf({ at: namedAt, now }), isNamingThem: true }),
      ...(row.place === 'forYou' && { isWaiting: true }),
      ...(onScreen?.channelId === channelId &&
        onScreen.threadTs === threadTs && { isOpenNow: true }),
    };
    left -= JSON.stringify(line).length;
    if (left < 0) {
      break;
    }
    lines.push(line);
  }
  return lines;
};
