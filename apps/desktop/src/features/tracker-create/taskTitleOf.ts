import { cutText } from '../../shared/utils/maskSecrets/cutText';
import { maskMailSecrets } from '../../shared/utils/maskSecrets/maskMailSecrets';
import { cleanAnswerText } from '../mail/work/cleanAnswerText';
import { harmlessTaskTextOf } from './harmlessTaskTextOf';

type Params = {
  readonly text: string;
};

const MAX_DRAFTED = 80;

export const taskTitleOf = ({ text }: Params): string =>
  cutText({
    text: harmlessTaskTextOf({
      text: cleanAnswerText({ text: maskMailSecrets({ text }) }).replace(/\s+/g, ' '),
    }),
    max: MAX_DRAFTED,
  });
