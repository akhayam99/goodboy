import { useState } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Button } from '@goodboy/ui';
import { integrationLabel } from '../../../../shared/utils/integrationLabel';
import { ConnectTool } from '../../../connect/ConnectTool';
import { GithubConnect } from '../../../connect/tools/GithubConnect';
import type { ConnectionToolId } from '../../model/connectionState';
import { ToolGlyph } from './ToolGlyph';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly tools: ReadonlyArray<ConnectionToolId>;
  readonly hasSome: boolean;
};

export const AlsoConnects = ({ workspaceId, tools, hasSome }: Props) => {
  const [open, setOpen] = useState<ConnectionToolId | null>(null);
  const close = () => setOpen(null);
  const label = hasSome ? 'Also connects to' : 'Connects to';
  const rest = tools.filter((tool) => tool !== open);

  return (
    <div className="flex min-w-0 flex-col gap-default">
      {open === null ? null : (
        <div className="min-w-0 max-w-[var(--form)]">
          {open === 'github' ? (
            <GithubConnect
              workspaceId={workspaceId}
              repo={null}
              right={null}
              why={null}
              hasHead
              isFlat={false}
              shouldTakeFocus
              shouldAskAtOnce
              onDone={close}
              onClose={close}
            />
          ) : (
            <ConnectTool workspaceId={workspaceId} tool={open} onDone={close} onClose={close} />
          )}
        </div>
      )}
      {rest.length === 0 ? null : (
        <div
          role="group"
          aria-label={label}
          className="flex min-w-0 flex-wrap items-center gap-tight"
        >
          <span className="text-meta text-faint-foreground">{label}</span>
          {rest.map((tool) => (
            <Button
              key={tool}
              size="sm"
              variant="secondary"
              aria-label={`Connect ${integrationLabel({ provider: tool })}`}
              onClick={() => setOpen(tool)}
            >
              <ToolGlyph tool={tool} />
              {integrationLabel({ provider: tool })}
            </Button>
          ))}
        </div>
      )}
    </div>
  );
};
