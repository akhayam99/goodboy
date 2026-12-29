import { slackPlainTextOf } from '../../integrations/slack/slackPlainTextOf';
import type { TeamWords } from './teamWordsTypes';

type Params = {
  readonly text: string;
  readonly fileNames: ReadonlyArray<string>;
  readonly words: TeamWords;
  readonly maxLength?: number;
};

const NOTHING_TO_READ = 'A message with no text';

export const teamLineOf = ({ text, fileNames, words, maxLength }: Params): string => {
  const { userNames, channelNames, emoji } = words;
  const line = slackPlainTextOf({
    text,
    userNames,
    channelNames,
    emoji,
    ...(maxLength !== undefined && { maxLength }),
  });
  if (line !== '') {
    return line;
  }
  return fileNames.length > 0 ? fileNames.join(', ') : NOTHING_TO_READ;
};
