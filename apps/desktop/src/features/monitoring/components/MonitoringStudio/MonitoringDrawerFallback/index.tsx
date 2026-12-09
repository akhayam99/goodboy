import { DrawerFrame } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../../shared/utils/names';
import { MonitoringSkeleton } from '../MonitoringSkeleton';

type Props = {
  readonly onClose: () => void;
};

export const MonitoringDrawerFallback = ({ onClose }: Props) => (
  <DrawerFrame isDock title={NAMES.monitoring} icon={CONCEPT_ICONS.monitoring} onClose={onClose}>
    <MonitoringSkeleton />
  </DrawerFrame>
);
