import { PAST_VERBS } from './pastVerbs';

type Params = {
  readonly text: string;
};

export const doneTextOf = ({ text }: Params): string | null => {
  const space = text.indexOf(' ');
  if (space <= 0) {
    return null;
  }
  const verb = PAST_VERBS[text.slice(0, space)];
  return verb === undefined ? null : `${verb}${text.slice(space)}`;
};
