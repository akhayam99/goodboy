import type { SlackKeyFix, SlackRefusal } from './slackRefusalTypes';

type Params = {
  readonly refusal: SlackRefusal | null;
};

export const slackKeyFixOf = ({ refusal }: Params): SlackKeyFix | null => {
  const fix = refusal?.fix ?? null;
  return fix === 'open-in-slack' ? null : fix;
};
