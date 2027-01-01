import { NOTED_INTRO, NOTED_SOURCE } from '../notedFrame';
import { untrustedBlock } from '../untrustedBlock';
import type { SentPart } from './shareRoomOf';

type Params<Key extends string> = {
  readonly parts: ReadonlyArray<SentPart<Key>>;
  readonly ownKeys: ReadonlyArray<Key>;
};

type FrameParams = {
  readonly text: string;
};

const BETWEEN = '\n\n';

const notedFrameOf = ({ text }: FrameParams): string =>
  `${NOTED_INTRO}\n${untrustedBlock({ source: NOTED_SOURCE, text })}`;

export const NOTED_FRAME_CHARS = notedFrameOf({ text: '' }).length;

export const voicedTextOf = <Key extends string>({ parts, ownKeys }: Params<Key>): string => {
  const own = parts.filter((part) => ownKeys.includes(part.key) || part.sent.length === 0);
  const noted = parts.filter((part) => !own.includes(part));
  return [
    ...own.map((part) => part.text),
    ...(noted.length === 0
      ? []
      : [notedFrameOf({ text: noted.map((part) => part.text).join(BETWEEN) })]),
  ].join(BETWEEN);
};
