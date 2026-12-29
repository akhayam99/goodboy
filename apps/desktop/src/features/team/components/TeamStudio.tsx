import type { TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../shared/components/conceptIcons';
import { StudioShell } from '../../../shared/components/StudioShell';
import { NAMES } from '../../../shared/utils/names';
import { TeamPage } from './TeamPage';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly thread: TeamThreadKey | null;
  readonly onClose: () => void;
};

export const TeamStudio = ({ workspaceId, thread, onClose }: Props) => (
  <StudioShell
    icon={CONCEPT_ICONS.team}
    tone={CONCEPT_TONE.team}
    title={NAMES.team}
    onClose={onClose}
  >
    {() => <TeamPage key={workspaceId} workspaceId={workspaceId} asked={thread} />}
  </StudioShell>
);
