import { useCallback, useRef } from 'react';
import { PaneShell, SearchField } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { useRowFocusKeys } from '../../../../shared/hooks/useRowFocusKeys';
import { PageGuideButton } from '../../../../shared/components/PageGuideButton';
import { NAMES } from '../../../../shared/utils/names';
import { useMonitoringModel } from '../../hooks/useMonitoringModel';
import { useMonitorPolling } from '../../../../shared/hooks/useMonitorPolling';
import { isMonitoringEmpty } from './isMonitoringEmpty';
import { MonitoringPane } from './MonitoringPane';
import { PinPortPopover } from './PinPortPopover';

const MONITORING_ROW = '[data-monitor-row], [data-port-row]';

export const MonitoringPage = () => {
  useMonitorPolling();
  const model = useMonitoringModel();
  const setMonitoringQuery = useAppStore((state) => state.setMonitoringQuery);
  const isReady = model.status === 'ready';
  const isEmpty = isMonitoringEmpty({ model });
  const hasRows = isReady && !isEmpty;
  const pageRef = useRef<HTMLDivElement | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);
  const focusSearch = useCallback(() => searchRef.current?.focus(), []);
  useRowFocusKeys({
    containerRef: pageRef,
    rowSelector: MONITORING_ROW,
    ...(hasRows && { onSearch: focusSearch }),
  });

  return (
    <PaneShell
      page="monitoring"
      scroll="body"
      title={NAMES.monitoring}
      actions={hasRows ? <PinPortPopover /> : null}
      guide={<PageGuideButton place="monitoring" />}
      toolbar={
        hasRows ? (
          <SearchField
            inputRef={searchRef}
            ariaLabel={NAMES.searchMonitoring}
            placeholder={NAMES.searchMonitoring}
            value={model.query}
            onChange={(query) => setMonitoringQuery({ workspaceId: model.workspaceId, query })}
            className="w-56"
          />
        ) : null
      }
    >
      <div ref={pageRef} className="contents">
        <MonitoringPane model={model} memoryPrefix="monitoring" />
      </div>
    </PaneShell>
  );
};
