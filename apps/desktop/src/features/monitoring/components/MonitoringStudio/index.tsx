import { CONCEPT_ICONS, CONCEPT_TONE } from '../../../../shared/components/conceptIcons';
import { StudioShell } from '../../../../shared/components/StudioShell';
import { NAMES } from '../../../../shared/utils/names';
import { MonitoringPage } from './MonitoringPage';

type Props = {
  readonly onClose: () => void;
};

export const MonitoringStudio = ({ onClose }: Props) => (
  <StudioShell
    icon={CONCEPT_ICONS.monitoring}
    tone={CONCEPT_TONE.monitoring}
    title={NAMES.monitoring}
    onClose={onClose}
  >
    {() => <MonitoringPage />}
  </StudioShell>
);
