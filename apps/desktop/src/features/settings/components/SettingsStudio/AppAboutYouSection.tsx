import { Band } from '@goodboy/ui';
import { useCurrentWorkspace } from '../../../../store';
import { ReplyLengthBand } from '../../../workflows/components/WorkflowRulesPanel/ReplyLengthBand';
import { ProfileNameRow } from './ProfileNameRow';
import { WorkspaceProfileSection } from './WorkspaceProfileSection';

export const AppAboutYouSection = () => {
  const workspace = useCurrentWorkspace();
  return (
    <div className="flex flex-col gap-section">
      <Band inset="content" ariaLabel="Your name">
        <ProfileNameRow />
      </Band>
      {workspace === null ? null : (
        <>
          <WorkspaceProfileSection key={workspace.id} workspaceId={workspace.id} />
          <ReplyLengthBand workspaceId={workspace.id} />
        </>
      )}
    </div>
  );
};
