import { cdCommand } from '../../shared/utils/cdCommand';
import { commandThen } from '../../shared/utils/commandThen';
import { shellWord } from '../../shared/utils/shellWord';
import { typedCommandOf } from './typedCommandOf';

type Params = {
  readonly text: string;
  readonly cwd: string;
};

export const promptTextOf = ({ text, cwd }: Params): string =>
  commandThen({
    first: cdCommand({ word: shellWord({ text: cwd.trim() }) }),
    next: typedCommandOf({ text }),
  });
