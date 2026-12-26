import { useCallback, useState } from 'react';
import { ICON_SIZE } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { IntegrationGlyph } from '../../../../shared/components/IntegrationGlyph';
import { PickRow } from '../../../../shared/components/PickRows/PickRow';
import { integrationLabel } from '../../../../shared/utils/integrationLabel';
import { ToolConnectPanel } from '../../../connections/ToolConnectPanel';

const TOOL_DETAIL = {
  github: 'Issues of your repositories',
  gitlab: 'Issues of your projects, on gitlab.com or your own server',
  jira: 'Issues of a Jira Cloud project',
  linear: 'Issues of your team',
  sentry: 'Errors that keep coming back',
} as const;

const TOOLS = ['github', 'gitlab', 'jira', 'linear', 'sentry'] as const;

type TaskTool = (typeof TOOLS)[number];

type Props = {
  readonly workspaceId: WorkspaceId;
};

const TITLE = 'Where do your tasks live?';

export const TaskToolRows = ({ workspaceId }: Props) => {
  const [openTool, setOpenTool] = useState<TaskTool | null>(null);
  const close = useCallback(() => setOpenTool(null), []);
  return (
    <section
      aria-label={TITLE}
      data-slot="task-tools"
      className="flex w-full max-w-160 min-w-0 flex-col gap-tight py-section text-left"
    >
      <div className="flex min-w-0 flex-col">
        <h2 className="text-heading text-foreground">{TITLE}</h2>
        <p className="text-ui text-muted-foreground">
          Connect one, and what is assigned to you shows here.
        </p>
      </div>
      <div className="flex min-w-0 flex-col gap-0.5">
        {TOOLS.map((tool) =>
          tool === openTool ? (
            <ToolConnectPanel
              key={tool}
              workspaceId={workspaceId}
              tool={tool}
              why="To show your tasks"
              onClose={close}
            />
          ) : (
            <PickRow
              key={tool}
              icon={<IntegrationGlyph provider={tool} size={ICON_SIZE.hero} />}
              title={integrationLabel({ provider: tool })}
              detail={TOOL_DETAIL[tool]}
              onPick={() => setOpenTool(tool)}
            />
          ),
        )}
      </div>
    </section>
  );
};
