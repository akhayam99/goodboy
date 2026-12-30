import { cutText } from '../../../shared/utils/maskSecrets/cutText';
import { maskKeys } from '../../../shared/utils/maskSecrets/maskKeys';
import { cleanAnswerText } from '../../mail/work/cleanAnswerText';
import { mailFactLineOf } from '../../mail/work/mailFactLineOf';
import { teamLineOf } from '../view/teamLineOf';
import type { TeamWords } from '../view/teamWordsTypes';

type Params = {
  readonly text: string;
  readonly fileNames: ReadonlyArray<string>;
  readonly words: TeamWords;
  readonly max: number;
};

const CHANNEL_LABEL = /<#([A-Z0-9]+)\|[^<>\n]*>/g;
const WHOLE = Number.MAX_SAFE_INTEGER;

export const openLineOf = ({ text, fileNames, words, max }: Params): string => {
  const line = teamLineOf({
    text: maskKeys({ text }).replace(CHANNEL_LABEL, '<#$1>'),
    fileNames,
    words,
    maxLength: WHOLE,
  });
  const whole = mailFactLineOf({ text: cleanAnswerText({ text: line }), max: WHOLE });
  return whole.length > max ? `${cutText({ text: whole, max: max - 1 })}…` : whole;
};
