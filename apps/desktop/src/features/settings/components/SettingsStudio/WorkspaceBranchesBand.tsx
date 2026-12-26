import type { WorkspaceId } from '@goodboy/types';
import { Band } from '@goodboy/ui';
import { AfterMergeRow } from './AfterMergeRow';
import { BranchTemplateField } from './BranchTemplateField';
import { CommitStyleRow } from './CommitStyleRow';
import { WorkspaceFieldRow } from './WorkspaceFieldRow';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const WorkspaceBranchesBand = ({ workspaceId }: Props) => (
  <Band inset="content" ariaLabel="Branches">
    <WorkspaceFieldRow
      workspaceId={workspaceId}
      field="branchTemplate"
      layout="stacked"
      help="The branches you have keep their names."
    >
      <BranchTemplateField workspaceId={workspaceId} />
    </WorkspaceFieldRow>
    <AfterMergeRow workspaceId={workspaceId} />
    <CommitStyleRow workspaceId={workspaceId} />
  </Band>
);
