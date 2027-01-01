import { saidLineOf } from './saidLineOf';

type Params = {
  readonly requests: ReadonlyArray<string>;
  readonly newestChars: number;
  readonly olderChars: number;
  readonly total: number;
};

export type RequestLines = {
  readonly lines: ReadonlyArray<string>;
  readonly leftOut: number;
};

const OLDER_SHARE = 0.5;

export const requestLinesOf = ({
  requests,
  newestChars,
  olderChars,
  total,
}: Params): RequestLines => {
  const kept = requests.filter((text) => text.trim() !== '');
  const lines: string[] = [];
  let used = 0;
  for (const text of [...kept].reverse()) {
    const isNewest = lines.length === 0;
    const isRoomy = used < total * OLDER_SHARE;
    const isLong = isNewest || isRoomy;
    const line = saidLineOf({
      text,
      max: isLong ? newestChars : olderChars,
      quoteMax: isLong ? newestChars : 0,
    });
    if (!isNewest && used + line.length > total) {
      break;
    }
    used += line.length;
    lines.push(line);
  }
  return { lines: lines.reverse(), leftOut: kept.length - lines.length };
};
