import type { WorkspaceId } from '@goodboy/types';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../shared/components/conceptIcons';
import { StudioShell } from '../../../shared/components/StudioShell';
import { NAMES } from '../../../shared/utils/names';
import { YourListPage } from './YourListPage';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly onClose: () => void;
};

export const YourListStudio = ({ workspaceId, onClose }: Props) => (
  <StudioShell
    icon={CONCEPT_ICONS.yourList}
    tone={CONCEPT_TONE.yourList}
    title={NAMES.yourList}
    onClose={onClose}
  >
    {() => <YourListPage key={workspaceId} workspaceId={workspaceId} />}
  </StudioShell>
);
