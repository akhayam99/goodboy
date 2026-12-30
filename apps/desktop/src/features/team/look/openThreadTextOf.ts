import { formatAge } from '../../../shared/utils/time/formatAge';
import { mailFactLineOf } from '../../mail/work/mailFactLineOf';
import type { TeamAuthor, TeamThreadMessage } from '../rows/teamRowTypes';
import { teamFaceOf } from '../view/teamFaceOf';
import type { TeamWords } from '../view/teamWordsTypes';
import { openLineOf } from './openLineOf';

type Params = {
  readonly messages: ReadonlyArray<TeamThreadMessage>;
  readonly words: TeamWords;
  readonly now: number;
  readonly max: number;
};

type LineParams = Omit<Params, 'messages'> & {
  readonly message: TeamThreadMessage;
};

type ThreadText = {
  readonly text: string;
  readonly isCut: boolean;
};

const MAX_NAME = 40;
const MAX_FIRST = 600;
const MAX_NEXT = 420;
const ROOM_FOR_MISSING = 40;
const CUT = '…';
const WRITERS: Readonly<Record<TeamAuthor, string | null>> = {
  me: 'The person',
  agent: 'An agent of the person',
  person: null,
  robot: null,
};

const messageLineOf = ({ message, words, now, max }: LineParams): string => {
  const { author, ts, text, fileNames } = message;
  const name = mailFactLineOf({ text: teamFaceOf({ person: message, words }).name, max: MAX_NAME });
  const head = `${WRITERS[author] ?? name}, ${formatAge({ from: Number(ts) * 1000, now })}: `;
  return `${head}${openLineOf({ text, fileNames, words, max: max - head.length })}`;
};

export const openThreadTextOf = ({ messages, words, now, max }: Params): ThreadText => {
  const [head, ...others] = messages;
  if (head === undefined) {
    return { text: '', isCut: false };
  }
  const first = messageLineOf({
    message: head,
    words,
    now,
    max: others.length === 0 ? max : MAX_FIRST,
  });
  const newest: Array<string> = [];
  let left = max - first.length - ROOM_FOR_MISSING;
  for (const message of [...others].reverse()) {
    const line = messageLineOf({ message, words, now, max: MAX_NEXT });
    left -= line.length + 1;
    if (left < 0) {
      break;
    }
    newest.unshift(line);
  }
  const missing = others.length - newest.length;
  const gap = missing === 0 ? [] : [`Messages left out here: ${missing}.`];
  return {
    text: [first, ...gap, ...newest].join('\n'),
    isCut: missing > 0 || [first, ...newest].some((line) => line.endsWith(CUT)),
  };
};
