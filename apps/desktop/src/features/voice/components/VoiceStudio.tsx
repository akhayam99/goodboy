import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../shared/components/conceptIcons';
import { StudioShell } from '../../../shared/components/StudioShell';
import { NAMES } from '../../../shared/utils/names';
import { VoicePage } from './VoicePage';

type Props = {
  readonly onClose: () => void;
};

export const VoiceStudio = ({ onClose }: Props) => (
  <StudioShell
    icon={CONCEPT_ICONS.voice}
    tone={CONCEPT_TONE.voice}
    title={NAMES.voiceControl}
    onClose={onClose}
  >
    {() => <VoicePage />}
  </StudioShell>
);
