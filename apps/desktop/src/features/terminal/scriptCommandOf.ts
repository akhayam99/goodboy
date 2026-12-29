import { cdCommand } from '../../shared/utils/cdCommand';
import { commandThen } from '../../shared/utils/commandThen';
import { shellQuote } from '../../shared/utils/shellQuote';
import type { RunnableScript } from '../scripts/buildSessionScripts';

type Params = {
  readonly script: Pick<RunnableScript, 'invocation' | 'relDir'>;
};

export const scriptCommandOf = ({ script }: Params): string => {
  if (script.relDir === '') {
    return `${script.invocation}\r`;
  }
  const command = commandThen({
    first: cdCommand({ word: shellQuote({ value: script.relDir }) }),
    next: script.invocation,
  });
  return `${command}\r`;
};
