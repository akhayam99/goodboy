import type { WorkspaceId } from '@goodboy/types';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../shared/components/conceptIcons';
import { StudioShell } from '../../../shared/components/StudioShell';
import { StudioTrail } from '../../../shared/components/StudioShell/StudioTrail';
import { openDestination } from '../../../shared/navigation/openDestination';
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
    {() => (
      <>
        <StudioTrail
          segments={[
            {
              id: 'calendar',
              label: NAMES.calendar,
              icon: CONCEPT_ICONS.calendar,
              tooltip: `Back to ${NAMES.calendar}`,
              onSelect: () => openDestination({ id: 'calendar' }),
            },
            { id: 'yourList', label: NAMES.yourList, icon: CONCEPT_ICONS.yourList },
          ]}
        />
        <YourListPage key={workspaceId} workspaceId={workspaceId} />
      </>
    )}
  </StudioShell>
);
