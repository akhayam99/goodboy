import type { ReactNode } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { PermissionsSettings } from '../../../../features/permissions/components/PermissionsSettings';
import { MergeReachSection } from '../../../../features/settings/components/SettingsStudio/MergeReachSection';
import { RepoTrustSection } from '../../../../features/settings/components/SettingsStudio/RepoTrustSection';
import { SecurityFindingsSection } from '../../../../features/settings/components/SettingsStudio/SecurityFindingsSection';
import { WorkspaceBranchesBand } from '../../../../features/settings/components/SettingsStudio/WorkspaceBranchesBand';
import { WorkspaceProfileSection } from '../../../../features/settings/components/SettingsStudio/WorkspaceProfileSection';
import { WorkspaceReviewRepliesSection } from '../../../../features/settings/components/SettingsStudio/WorkspaceReviewRepliesSection';
import { AskingBand } from '../../../../features/workflows/components/WorkflowRulesPanel/AskingBand';
import { InstructionsBand } from '../../../../features/workflows/components/WorkflowRulesPanel/InstructionsBand';
import { ReplyLengthBand } from '../../../../features/workflows/components/WorkflowRulesPanel/ReplyLengthBand';
import { SpendBand } from '../../../../features/workflows/components/WorkflowRulesPanel/SpendBand';
import type { RulesSection } from '../../../../features/workspace/rulesSection';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly section: RulesSection;
};

export const RulesSectionBody = ({ workspaceId, section }: Props): ReactNode => {
  switch (section) {
    case 'about-you':
      return (
        <>
          <WorkspaceProfileSection key={workspaceId} workspaceId={workspaceId} />
          <ReplyLengthBand workspaceId={workspaceId} />
        </>
      );
    case 'instructions':
      return <InstructionsBand key={workspaceId} workspaceId={workspaceId} />;
    case 'initiative':
      return (
        <>
          <AskingBand workspaceId={workspaceId} />
          <MergeReachSection workspaceId={workspaceId} />
          <SpendBand workspaceId={workspaceId} />
        </>
      );
    case 'permissions':
      return (
        <PermissionsSettings
          workspaceId={workspaceId}
          trust={<RepoTrustSection workspaceId={workspaceId} />}
          secrets={<SecurityFindingsSection workspaceId={workspaceId} />}
        />
      );
    case 'branches':
      return <WorkspaceBranchesBand workspaceId={workspaceId} />;
    case 'review-replies':
      return <WorkspaceReviewRepliesSection workspaceId={workspaceId} />;
    default: {
      const exhaustive: never = section;
      return exhaustive;
    }
  }
};
