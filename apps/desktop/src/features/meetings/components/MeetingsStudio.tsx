import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../shared/components/conceptIcons';
import { StudioShell } from '../../../shared/components/StudioShell';
import { NAMES } from '../../../shared/utils/names';
import { MeetingsHost } from './MeetingsHost';

type Props = {
  readonly onClose: () => void;
};

export const MeetingsStudio = ({ onClose }: Props) => (
  <StudioShell
    icon={CONCEPT_ICONS.meetings}
    tone={CONCEPT_TONE.meetings}
    title={NAMES.meetings}
    onClose={onClose}
  >
    {() => <MeetingsHost />}
  </StudioShell>
);
