import { COMMAND_DONE_VERBS } from '../commands/commandDoneVerbs';

type Params = {
  readonly commandId: string;
  readonly text: string;
};

export const doneTextOf = ({ commandId, text }: Params): string | null => {
  const verb = COMMAND_DONE_VERBS[commandId];
  const space = text.indexOf(' ');
  if (verb === undefined || space <= 0) {
    return null;
  }
  return `${verb}${text.slice(space)}`;
};
