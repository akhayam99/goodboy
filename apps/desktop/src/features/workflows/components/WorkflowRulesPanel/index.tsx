import type { ReactNode } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { GuidanceBand } from './GuidanceBand';
import { LevelBand } from './LevelBand';
import { SpendBand } from './SpendBand';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly children?: ReactNode;
  readonly advanced?: ReactNode;
};

export const WorkflowRulesPanel = ({ workspaceId, children, advanced }: Props) => (
  <div data-testid="workflow-rules" className="contents">
    <LevelBand workspaceId={workspaceId} />
    <SpendBand workspaceId={workspaceId} />
    {children}
    <GuidanceBand workspaceId={workspaceId} />
    {advanced}
  </div>
);
