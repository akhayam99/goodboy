import { cdCommand } from '../../../shared/utils/cdCommand';
import { commandThen } from '../../../shared/utils/commandThen';
import { shellWord } from '../../../shared/utils/shellWord';

type Params = {
  readonly repoPath: string;
  readonly server: string;
};

export const cursorMcpLoginCommand = ({ repoPath, server }: Params): string =>
  commandThen({
    first: cdCommand({ word: shellWord({ text: repoPath }) }),
    next: `cursor-agent mcp login ${shellWord({ text: server })}`,
  });
