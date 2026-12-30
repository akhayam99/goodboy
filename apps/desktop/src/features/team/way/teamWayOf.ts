import { cutText } from '../../../shared/utils/maskSecrets/cutText';
import { mailAnswerRecordOf } from '../../mail/work/mailAnswerRecordOf';
import { MAX_TEAM_WAY } from './MAX_TEAM_WAY';

type Params = {
  readonly raw: string | null;
};

type TeamWay = {
  readonly text: string;
};

export const teamWayOf = ({ raw }: Params): TeamWay | null => {
  if (raw === null) {
    return null;
  }
  const text = mailAnswerRecordOf({ answer: raw })?.['text'];
  return { text: typeof text === 'string' ? cutText({ text, max: MAX_TEAM_WAY }) : '' };
};
