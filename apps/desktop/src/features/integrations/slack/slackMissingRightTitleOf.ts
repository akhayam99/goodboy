import { toCommandError } from '../../../shared/lib/invokeCommand';

const NEEDED = /missing_scope: ([\w:.,-]+)/;

type Params = {
  readonly error: unknown;
};

export const slackMissingRightTitleOf = ({ error }: Params): string => {
  const needed = NEEDED.exec(toCommandError(error).message)?.[1] ?? '';
  const names = needed.split(',').filter((name) => name !== '');
  if (names.length === 0) {
    return 'Slack asks for one more right';
  }
  return names.length === 1
    ? `Slack asks for one more right: ${names[0]}`
    : `Slack asks for more rights: ${names.join(', ')}`;
};
