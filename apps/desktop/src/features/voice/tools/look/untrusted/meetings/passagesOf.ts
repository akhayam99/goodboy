import { isTokenInWord, meetingTokensOf, wordsOf } from '@goodboy/db/meetings';
import type { MeetingTranscriptLine } from '@goodboy/types';
import { offsetLabelOf, speakerLabelOf } from '../../../../../meetings/transcriptOf';
import { passageSpanOf, type PassageSpan } from './passageSpanOf';

type Params = {
  readonly lines: ReadonlyArray<MeetingTranscriptLine>;
  readonly names: ReadonlyMap<string, string>;
  readonly query: string;
  readonly limit: number;
  readonly chars: number;
};

type HitsParams = {
  readonly text: string;
  readonly tokens: ReadonlyArray<string>;
};

const NEAR = 2;
const TEXT_WEIGHT = 3;

const hitsOf = ({ text, tokens }: HitsParams): ReadonlyArray<string> => {
  const words = wordsOf({ text });
  return tokens.filter((token) => words.some((word) => isTokenInWord({ token, word })));
};

export const passagesOf = ({
  lines,
  names,
  query,
  limit,
  chars,
}: Params): ReadonlyArray<string> => {
  const tokens = meetingTokensOf({ text: query });
  const shown = lines.map((line) => {
    const who = speakerLabelOf({ line, names });
    return {
      row: `[${offsetLabelOf({ ms: line.startMs })}] ${who}: ${line.text.trim()}`,
      said: hitsOf({ text: line.text, tokens }),
      who: hitsOf({ text: who, tokens }),
    };
  });
  const isNameOnly = shown.every(({ said }) => said.length === 0);
  const scored = shown
    .map(({ said, who }, at) => {
      const near = shown
        .slice(Math.max(0, at - NEAR), at + NEAR + 1)
        .flatMap((other) => [...other.said, ...other.who]);
      const isFound = said.length > 0 || (isNameOnly && who.length > 0);
      return {
        at,
        score: isFound ? said.length * TEXT_WEIGHT + who.length + new Set(near).size : 0,
      };
    })
    .filter(({ score }) => score > 0)
    .sort((left, right) =>
      right.score === left.score ? left.at - right.at : right.score - left.score,
    );
  const sizes = shown.map(({ row }) => row.length + 1);
  const spans: Array<PassageSpan> = [];
  for (const { at } of scored) {
    if (spans.length === limit) {
      break;
    }
    if (spans.some((span) => at >= span.from && at <= span.to)) {
      continue;
    }
    spans.push(passageSpanOf({ at, sizes, taken: spans, chars }));
  }
  return [...spans]
    .sort((left, right) => left.from - right.from)
    .map(({ from, to }) =>
      shown
        .slice(from, to + 1)
        .map(({ row }) => row)
        .join('\n'),
    );
};
