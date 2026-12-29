import { Band } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import type { IntegrationGlyphProvider } from '../../../../shared/components/IntegrationGlyph';
import { toolUseRowsOf, type ToolUseSource } from '../../model/toolUseRowsOf';
import { ToolSection } from '../IntegrationDetail/ToolSection';
import { ToolUseRow } from './ToolUseRow';
import { openInboxStudio } from '../../../inbox/openInboxStudio';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly workspaceName: string;
  readonly tool: IntegrationGlyphProvider;
  readonly isPaused: boolean;
  readonly onOpenChannels: () => void;
};

type OpenParams = {
  readonly workspaceId: WorkspaceId;
  readonly tool: IntegrationGlyphProvider;
  readonly source: ToolUseSource;
  readonly onOpenChannels: () => void;
};

const openUse = ({ workspaceId, tool, source, onOpenChannels }: OpenParams): void => {
  if (source.kind === 'channels' || tool === 'slack') {
    onOpenChannels();
    return;
  }
  openInboxStudio({ workspaceId, focus: { provider: tool, kind: source.inboxKind } });
};

export const ToolUsesSection = ({
  workspaceId,
  workspaceName,
  tool,
  isPaused,
  onOpenChannels,
}: Props) => (
  <ToolSection label={`In ${workspaceName}`}>
    <Band variant="card">
      {toolUseRowsOf({ tool }).map((row) => (
        <ToolUseRow
          key={row.key}
          workspaceId={workspaceId}
          tool={tool}
          row={row}
          isPaused={isPaused}
          onOpen={() => openUse({ workspaceId, tool, source: row.source, onOpenChannels })}
        />
      ))}
    </Band>
  </ToolSection>
);
