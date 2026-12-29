import { commandThen } from '../../shared/utils/commandThen';
import { shellQuote } from '../../shared/utils/shellQuote';
import { pushFixCommand } from './pushFixCommand';

type Params = {
  readonly branch: string;
  readonly remoteSha: string;
};

export const keepOriginCommand = ({ branch, remoteSha }: Params): string =>
  commandThen({
    first: `git rebase ${shellQuote({ value: remoteSha })}`,
    next: pushFixCommand({ branch, remoteSha: null }),
  });
