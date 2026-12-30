import type { TeamRow } from '../rows/teamRowTypes';
import { teamLineOf } from './teamLineOf';
import type { TeamWords } from './teamWordsTypes';

type Params = {
  readonly row: Pick<TeamRow, 'why' | 'reasonText' | 'title' | 'titleFiles'>;
  readonly selfUserId: string;
  readonly words: TeamWords;
};

type CallParams = {
  readonly text: string;
  readonly selfUserId: string;
};

const FIRST_MENTION = /^\s*<@([^<>|]+)(?:\|[^<>]*)?>[\s,:;]*/;
const HAS_WORDS = /[\p{L}\p{N}]/u;

const withoutCallToMe = ({ text, selfUserId }: CallParams): string => {
  const call = FIRST_MENTION.exec(text);
  if (call === null || call[1] !== selfUserId) {
    return text;
  }
  const rest = text.slice(call[0].length);
  return HAS_WORDS.test(rest) ? rest : text;
};

export const teamRowLineOf = ({
  row: { why, reasonText, title, titleFiles },
  selfUserId,
  words,
}: Params): string => {
  if (reasonText === null) {
    return teamLineOf({ text: title, fileNames: titleFiles, words });
  }
  const text = why === 'named' ? withoutCallToMe({ text: reasonText, selfUserId }) : reasonText;
  return teamLineOf({ text, fileNames: [], words });
};
