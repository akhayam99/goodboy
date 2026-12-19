import { useCallback } from 'react';
import type { Workspace } from '@goodboy/types';
import { PaneShell } from '@goodboy/ui';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../shared/components/conceptIcons';
import { StudioShell } from '../../../shared/components/StudioShell';
import { NAMES } from '../../../shared/utils/names';
import { useAppStore } from '../../../store';
import { PageGuideButton } from '../../../features/help/PageGuideButton';
import { workspaceTabOf, type WorkspaceTab } from '../../../features/workspace/workspaceTab';
import { EditDetailsButton } from './EditDetailsButton';
import { WORKSPACE_TAB_BODIES } from './tabBodies';
import { workspaceDetailsLineOf } from './workspaceDetailsLineOf';
import { WorkspaceHeading } from './WorkspaceHeading';
import { WorkspaceTabs } from './WorkspaceTabs';

type Props = {
  readonly workspace: Workspace;
  readonly tab: string | null;
  readonly section: string | null;
  readonly onClose: () => void;
};

export const WorkspacePage = ({ workspace, tab, section, onClose }: Props) => {
  const amendStudio = useAppStore((state) => state.amendStudio);
  const current = workspaceTabOf({ tab });
  const selectTab = useCallback(
    (next: WorkspaceTab) =>
      amendStudio({ studio: { kind: 'workspace', tab: next, section: null } }),
    [amendStudio],
  );
  const openDetails = useCallback(() => selectTab('projects'), [selectTab]);
  const detailsLine = workspaceDetailsLineOf({ workspace });
  const Body = WORKSPACE_TAB_BODIES[current];
  return (
    <StudioShell
      icon={CONCEPT_ICONS.workspace}
      tone={CONCEPT_TONE.workspace}
      title={NAMES.workspacePage}
      onClose={onClose}
    >
      {(requestClose) =>
        current === 'workflows' ? (
          <Body workspaceId={workspace.id} section={section} requestClose={requestClose} />
        ) : (
          <PaneShell
            page="workspace"
            scroll="body"
            title={<WorkspaceHeading workspace={workspace} />}
            {...(detailsLine !== '' && { description: detailsLine })}
            {...(current === 'overview' && {
              actions: <EditDetailsButton onClick={openDetails} />,
            })}
            guide={<PageGuideButton />}
            tabs={<WorkspaceTabs value={current} onChange={selectTab} />}
          >
            <Body
              key={current}
              workspaceId={workspace.id}
              section={section}
              requestClose={requestClose}
            />
          </PaneShell>
        )
      }
    </StudioShell>
  );
};
