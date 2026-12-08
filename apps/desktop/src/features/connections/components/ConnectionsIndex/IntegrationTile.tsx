import type { WorkspaceId } from '@goodboy/types';
import { integrationLabel } from '../../../../shared/utils/integrationLabel';
import { useAppStore } from '../../../../store';
import { selectToolKeyCheck } from '../../../../store/slices/integrations/selectToolKeyCheck';
import { toolIdentity } from '../../../integrations/toolIdentity';
import type { ConnectionToolId } from '../../model/connectionState';
import { connectionStateOf } from '../../model/connectionStateOf';
import { ConnectionTile } from './ConnectionTile';
import { ToolGlyph } from './ToolGlyph';

type Props = {
  readonly tool: ConnectionToolId;
  readonly workspaceId: WorkspaceId;
  readonly onOpen: () => void;
};

const GITHUB_FALLBACK = 'Signed in with gh';

export const IntegrationTile = ({ tool, workspaceId, onOpen }: Props) => {
  const binding = useAppStore((state) =>
    state.workspaceIntegrations[workspaceId]?.find((candidate) => candidate.provider === tool),
  );
  const githubUser = useAppStore(
    (state) => state.githubWorkspaceStatus[workspaceId]?.user ?? state.githubStatus?.user ?? null,
  );
  const keyCheck = useAppStore((state) => selectToolKeyCheck({ state, workspaceId, tool }));
  const hasKey = tool !== 'github';
  const state = connectionStateOf({
    subject: { kind: 'tool', isConnected: true, hasKey, keyCheck },
  });
  const identity = tool === 'github' ? (githubUser ?? GITHUB_FALLBACK) : toolIdentity({ binding });

  return (
    <ConnectionTile
      id={tool}
      glyph={<ToolGlyph tool={tool} />}
      name={integrationLabel({ provider: tool })}
      state={state}
      onOpen={onOpen}
    >
      <span className="truncate text-meta text-foreground">{identity}</span>
    </ConnectionTile>
  );
};
