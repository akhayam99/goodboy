import { closedFrameOf } from '../closedFrameOf';
import { cutAtWord } from '../cutAtWord';

const EMPTY_PLACEHOLDER = '·';
const CUT_MARK = '\n- ...';
const BETWEEN = '\n\n';

export type RoomPart<Key extends string> = {
  readonly key: Key;
  readonly title: string;
  readonly value: string;
  readonly share: number;
  readonly isNewestLast?: boolean;
};

export type SentPart<Key extends string = string> = {
  readonly key: Key;
  readonly text: string;
  readonly sent: ReadonlyArray<string>;
  readonly leftOut: ReadonlyArray<string>;
};

export type SharedRoom<Key extends string> = {
  readonly text: string;
  readonly parts: ReadonlyArray<SentPart<Key>>;
};

type Params<Key extends string> = {
  readonly parts: ReadonlyArray<RoomPart<Key>>;
  readonly order: ReadonlyArray<Key>;
  readonly total: number;
};

type CutParams<Key extends string> = {
  readonly part: RoomPart<Key>;
  readonly room: number;
};

type TitleParams = {
  readonly title: string;
  readonly body: string;
};

type JoinParams<Key extends string> = {
  readonly parts: ReadonlyArray<SentPart<Key>>;
};

const titledPartOf = ({ title, body }: TitleParams): string => `## ${title}\n${body}`;

const sentTextOf = <Key extends string>({ parts }: JoinParams<Key>): string =>
  parts.map((part) => part.text).join(BETWEEN);

const sentPartOf = <Key extends string>({ part, room }: CutParams<Key>): SentPart<Key> => {
  const { key, title, isNewestLast = false } = part;
  const value = part.value.trim();
  if (value === '') {
    return { key, text: titledPartOf({ title, body: EMPTY_PLACEHOLDER }), sent: [], leftOut: [] };
  }
  const lines = value.split('\n');
  if (value.length <= room) {
    return { key, text: titledPartOf({ title, body: value }), sent: lines, leftOut: [] };
  }
  const keptFirst = isNewestLast ? [...lines].reverse() : lines;
  const lineRoom = room - CUT_MARK.length;
  let used = -1;
  let count = 0;
  for (const line of keptFirst) {
    if (used + 1 + line.length > lineRoom) {
      break;
    }
    used += 1 + line.length;
    count += 1;
  }
  const kept =
    count === 0
      ? [cutAtWord({ text: keptFirst[0] ?? '', max: Math.max(0, lineRoom) })]
      : keptFirst.slice(0, count);
  const rest = keptFirst.slice(count);
  const sent = isNewestLast ? kept.reverse() : kept;
  return {
    key,
    text: titledPartOf({
      title,
      body: closedFrameOf({ text: `${sent.join('\n')}${CUT_MARK}` }),
    }),
    sent,
    leftOut: isNewestLast ? rest.reverse() : rest,
  };
};

export const shareRoomOf = <Key extends string>({
  parts,
  order,
  total,
}: Params<Key>): SharedRoom<Key> => {
  let sent = parts.map((part) => sentPartOf({ part, room: part.share }));
  for (const key of order) {
    const part = parts.find((candidate) => candidate.key === key);
    const cut = sent.find((candidate) => candidate.key === key);
    if (part === undefined || cut === undefined || cut.leftOut.length === 0) {
      continue;
    }
    const body = cut.text.length - titledPartOf({ title: part.title, body: '' }).length;
    const free = total - sentTextOf({ parts: sent }).length;
    const wider = sentPartOf({ part, room: body + free });
    sent = sent.map((candidate) => (candidate.key === key ? wider : candidate));
  }
  return { text: sentTextOf({ parts: sent }), parts: sent };
};
