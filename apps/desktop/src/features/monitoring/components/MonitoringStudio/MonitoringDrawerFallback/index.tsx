import { DrawerFrame } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../../shared/utils/names';
import { MonitoringSkeleton } from '../MonitoringSkeleton';

type Props = {
  readonly onClose: () => void;
};

export const MonitoringDrawerFallback = ({ onClose }: Props) => (
  <DrawerFrame isDock title={NAMES.ports} icon={CONCEPT_ICONS.monitoring} onClose={onClose}>
    <div className="px-2">
      <MonitoringSkeleton />
    </div>
  </DrawerFrame>
);
