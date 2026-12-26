import type { WorkspaceId } from '@goodboy/types';
import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../shared/components/conceptIcons';
import { StudioShell } from '../../../shared/components/StudioShell';
import { NAMES } from '../../../shared/utils/names';
import { MailPage } from './MailPage';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly onClose: () => void;
};

export const MailStudio = ({ workspaceId, onClose }: Props) => (
  <StudioShell
    icon={CONCEPT_ICONS.mail}
    tone={CONCEPT_TONE.mail}
    title={NAMES.mail}
    onClose={onClose}
  >
    {() => <MailPage key={workspaceId} workspaceId={workspaceId} />}
  </StudioShell>
);
