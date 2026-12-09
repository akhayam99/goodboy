import { DockToolRow, DrawerFrame, SearchField } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { useMonitorPolling } from '../../../../shared/hooks/useMonitorPolling';
import { NAMES } from '../../../../shared/utils/names';
import { useAppStore } from '../../../../store';
import { useMonitoringModel } from '../../hooks/useMonitoringModel';
import { isMonitoringEmpty } from './isMonitoringEmpty';
import { MonitoringPane } from './MonitoringPane';
import { PinPortPopover } from './PinPortPopover';

type Props = {
  readonly onClose: () => void;
};

export const MonitoringDrawer = ({ onClose }: Props) => {
  useMonitorPolling();
  const model = useMonitoringModel();
  const setMonitoringQuery = useAppStore((state) => state.setMonitoringQuery);
  const navigate = useAppStore((state) => state.navigate);
  const isReady = model.status === 'ready';
  const isEmpty = isMonitoringEmpty({ model });
  const hasRows = isReady && !isEmpty;

  return (
    <DrawerFrame
      isDock
      title={NAMES.monitoring}
      icon={CONCEPT_ICONS.monitoring}
      action={hasRows ? <PinPortPopover isIcon /> : null}
      toolbar={
        hasRows ? (
          <DockToolRow>
            <SearchField
              ariaLabel={NAMES.searchMonitoring}
              placeholder={NAMES.searchMonitoring}
              value={model.query}
              onChange={(query) => setMonitoringQuery({ workspaceId: model.workspaceId, query })}
            />
          </DockToolRow>
        ) : null
      }
      page={{
        label: NAMES.openFullPage,
        onOpen: () => navigate({ studio: { kind: 'monitoring' } }),
      }}
      onClose={onClose}
      scroll="self"
    >
      <div data-testid="monitoring-panel" className="flex min-h-0 flex-1 flex-col">
        <MonitoringPane model={model} memoryPrefix="monitoring-panel" />
      </div>
    </DrawerFrame>
  );
};
