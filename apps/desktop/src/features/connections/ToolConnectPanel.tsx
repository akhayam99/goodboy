import { useEffect } from 'react';
import { ICON_SIZE, IconButton, useEscapeLayer } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';
import type { WorkspaceId } from '@goodboy/types';
import {
  IntegrationGlyph,
  type IntegrationGlyphProvider,
} from '../../shared/components/IntegrationGlyph';
import { integrationLabel } from '../../shared/utils/integrationLabel';
import { ConnectTool } from '../connect/ConnectTool';
import { FORM_BODIES } from '../integrations/formBodies';
import { GithubFormBody } from '../integrations/github/GithubFormBody';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly tool: IntegrationGlyphProvider;
  readonly why: string;
  readonly isConnected?: boolean;
  readonly onClose: () => void;
};

export const ToolConnectPanel = ({
  workspaceId,
  tool,
  why,
  isConnected = false,
  onClose,
}: Props) => {
  const isFramed = tool === 'gitlab';
  const isDone = !isFramed && isConnected;
  useEscapeLayer(onClose, !isFramed);

  useEffect(() => {
    if (isDone) {
      onClose();
    }
  }, [isDone, onClose]);

  if (isFramed) {
    return (
      <ConnectTool
        workspaceId={workspaceId}
        tool="gitlab"
        why={why}
        onDone={onClose}
        onClose={onClose}
      />
    );
  }
  const Form = tool === 'github' ? GithubFormBody : FORM_BODIES[tool];
  const label = integrationLabel({ provider: tool });
  return (
    <section
      aria-label={`Connect ${label}`}
      className="flex min-w-0 flex-col gap-default rounded-frame bg-subtle p-default text-left"
    >
      <div className="flex min-h-7 min-w-0 items-center gap-tight">
        <IntegrationGlyph provider={tool} size={ICON_SIZE.control} />
        <span className="shrink-0 text-heading text-foreground">{label}</span>
        <span className="min-w-0 flex-1 truncate text-meta text-faint-foreground">{why}</span>
        <IconButton icon={X} label={`Close ${label}`} size="sm" onClick={onClose} />
      </div>
      <Form workspaceId={workspaceId} shouldAutoFocus />
    </section>
  );
};
