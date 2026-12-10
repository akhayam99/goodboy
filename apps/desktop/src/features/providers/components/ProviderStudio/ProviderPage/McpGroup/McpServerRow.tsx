import { providerFlags } from '@goodboy/core/providers';
import type { ProviderId } from '@goodboy/types';
import { BAND_ROW_CLASS, CopyButton, cn } from '@goodboy/ui';
import { codexMcpLoginCommand } from '../../../../cursorMcp/codexMcpLoginCommand';
import { cursorMcpLoginCommand } from '../../../../cursorMcp/cursorMcpLoginCommand';
import type { CursorMcpServer } from '../../../../cursorMcp/cursorMcpStatus';

type Props = {
  readonly providerId: ProviderId;
  readonly repoPath: string;
  readonly server: CursorMcpServer;
};

type StateParams = {
  readonly server: CursorMcpServer;
};

const stateLabelOf = ({ server }: StateParams): string => {
  if (server.state.toLowerCase() === 'disabled') {
    return 'Disabled';
  }
  return server.isAuthNeeded ? 'Needs sign-in' : 'Ready';
};

export const McpServerRow = ({ providerId, repoPath, server }: Props) => {
  const canCopy = server.isAuthNeeded && server.canLogin;
  return (
    <div className={cn(BAND_ROW_CLASS, 'gap-default text-meta')}>
      <span className="w-28 shrink-0 truncate text-muted-foreground">{server.name}</span>
      <span className="min-w-0 flex-1 truncate text-foreground">{stateLabelOf({ server })}</span>
      {canCopy ? (
        <CopyButton
          value={
            providerFlags({ id: providerId }).isMcpPerRepo
              ? cursorMcpLoginCommand({ repoPath, server: server.name })
              : codexMcpLoginCommand({ server: server.name })
          }
          label={`Copy login command for ${server.name}`}
        >
          Copy login command
        </CopyButton>
      ) : null}
    </div>
  );
};
