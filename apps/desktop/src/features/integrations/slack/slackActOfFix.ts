import type { SlackAct, SlackKeyFix } from './slackRefusalTypes';

type Params = {
  readonly fix: SlackKeyFix;
};

export const slackActOfFix = ({ fix }: Params): SlackAct =>
  fix === 'let-it-react' ? 'react' : 'reply';
