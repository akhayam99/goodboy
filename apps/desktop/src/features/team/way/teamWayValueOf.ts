import { cutText } from '../../../shared/utils/maskSecrets/cutText';
import { maskPasswords } from '../../../shared/utils/maskSecrets/maskPasswords';
import { maskWorkSecrets } from '../../../shared/utils/maskSecrets/maskWorkSecrets';
import { cleanAnswerText } from '../../mail/work/cleanAnswerText';
import { MAX_TEAM_WAY } from './MAX_TEAM_WAY';

type Params = {
  readonly text: string;
};

export const teamWayValueOf = ({ text }: Params): string =>
  JSON.stringify({
    text: cutText({
      text: maskPasswords({ text: maskWorkSecrets({ text: cleanAnswerText({ text }) }) }),
      max: MAX_TEAM_WAY,
    }),
  });
