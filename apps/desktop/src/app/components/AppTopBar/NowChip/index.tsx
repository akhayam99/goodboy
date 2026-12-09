import { NAMES } from '../../../../shared/utils/names';
import { countNoun } from '../../../../shared/utils/countNoun';
import { useEffect } from 'react';
import type { SessionAttentionReason, SessionId } from '@goodboy/types';
import { AnchoredPopover, Divider, PopoverPin, useDropdown } from '@goodboy/ui';
import { useAppStore, useCurrentWorkspace } from '../../../../store';
import { useNowSessions } from '../../../../shared/hooks/useNowSessions';
import { RunningScriptRow } from '../../../../features/scripts/components/RunningScriptRow';
import {
  useRunningScripts,
  type RunningScript,
} from '../../../../features/scripts/hooks/useRunningScripts';
import { useNow } from '../../../../shared/hooks/useNow';
import { SessionHoverCard } from '../../../../features/workspace/components/SessionHoverCard';
import { useHoverCardTarget } from '../../../../features/workspace/components/SessionHoverCard/useHoverCardTarget';
import { openChipMeeting } from '../../../../features/calendar/chip/openChipMeeting';
import { NeedsYouSessionRow } from './NeedsYouSessionRow';
import { NowGroup } from './NowGroup';
import { NowIdleNote } from './NowIdleNote';
import { gaugeChipsOf } from './gaugeChipsOf';
import { NowPill } from './NowPill';
import { NowThisMacGroup } from './NowThisMacGroup';
import { NowTranscribingRow } from './NowTranscribingRow';
import { NowUsageGroup } from './NowUsageGroup';
import { usageRingLabelOf } from './usageRingLabelOf';
import { useNowRecording } from './useNowRecording';
import { attentionPlace } from '../../../../features/session/attentionPlace';
import { stopScriptRun } from '../../../../features/scripts/stopScriptRun';
import { useCompanionLink } from '../../../../features/companion/hooks/useCompanionLink';
import { alertSummaryOf } from '../../../../features/monitoring/alertSummaryOf';
import { monitoringAttentionOf } from '../../../../features/monitoring/monitoringAttentionOf';
import { openMonitoringPane } from '../../../../features/monitoring/openMonitoringPane';
import { monitoringSignalOf } from '../../../../features/monitoring/monitoringSignalOf';
import { useLimitsChips } from '../../../../features/providers/hooks/useLimitsChips';
import { useIsMainWindow } from '../../../../features/workspace/useIsMainWindow';
import { useProvidersConnection } from '../../../hooks/useProvidersConnection';

type Props = {
  readonly onOpenScript: (run: RunningScript) => void;
};

type SelectParams = {
  readonly sessionId: SessionId;
  readonly reason: SessionAttentionReason | null;
};

type CountLabelParams = {
  readonly running: number;
  readonly scripts: number;
  readonly transcribing: string | null;
  readonly limits: ReadonlyArray<string>;
};

type OpenMeetingParams = {
  readonly meetingKey: string;
};

const PANEL_WIDTH = 360;
const PANEL_MAX_HEIGHT = 480;

const chipLabel = ({ running, scripts, transcribing, limits }: CountLabelParams): string => {
  const activity = [
    running > 0 ? `${countNoun({ count: running, one: 'session' })} running` : '',
    scripts > 0 ? `${countNoun({ count: scripts, one: 'script' })} running` : '',
    transcribing === null ? '' : `Transcribing ${transcribing}`,
  ].filter((part) => part !== '');
  const parts = [...activity, ...limits];
  return parts.length > 0 ? parts.join(', ') : NAMES.nothingIsRunning;
};

export const NowChip = ({ onOpenScript }: Props) => {
  const workspace = useCurrentWorkspace();
  const { running } = useNowSessions({});
  const scripts = useRunningScripts();
  const navigate = useAppStore((state) => state.navigate);
  const portsInUse = useAppStore((state) => monitoringSignalOf({ state })?.inUse ?? null);
  const attention = useAppStore((state) =>
    alertSummaryOf({ alerts: monitoringAttentionOf({ state }) }),
  );
  const { chips, nowMs } = useLimitsChips();
  const { hasNoProvider } = useProvidersConnection();
  const isMainWindow = useIsMainWindow();
  const iphone = useCompanionLink({ isEnabled: isMainWindow });
  const dropdown = useDropdown({
    align: 'end',
    width: 'w-90',
    expectedWidth: PANEL_WIDTH,
    expectedHeight: PANEL_MAX_HEIGHT,
  });
  const { open: isOpen, close, toggle } = dropdown;
  const recording = useNowRecording();
  const now = useNow(1_000, isOpen && scripts.length > 0);
  const hover = useHoverCardTarget();
  const { close: closeHover } = hover;
  const hoveredSession = running.find((session) => session.id === hover.target?.sessionId) ?? null;

  useEffect(() => {
    if (!isOpen) {
      closeHover();
    }
  }, [isOpen, closeHover]);

  const active = running.length + scripts.length;
  const total = active + (recording.isRecording ? 1 : 0);
  const rings = chips.filter((chip) => chip.state !== 'none');
  const gauges = gaugeChipsOf({ chips });
  const usageChips = chips.filter((chip) => chip.state !== 'none' && chip.state !== 'waiting');
  const hasUsage = usageChips.length > 0 || hasNoProvider;
  const hasThisMac = portsInUse !== null || iphone.isShown;

  const selectSession = ({ sessionId, reason }: SelectParams) => {
    close();
    navigate({ to: attentionPlace({ state: useAppStore.getState(), sessionId, reason }) });
  };

  const openScript = (run: RunningScript) => {
    close();
    onOpenScript(run);
  };

  const openPorts = () => {
    close();
    openMonitoringPane();
  };

  const stopScript = (run: RunningScript) => {
    void stopScriptRun({ sessionId: run.sessionId, scriptKey: run.scriptId });
  };

  const openMeeting = ({ meetingKey }: OpenMeetingParams) => {
    close();
    void openChipMeeting({ meetingKey });
  };

  const label = chipLabel({
    running: running.length,
    scripts: scripts.length,
    transcribing: recording.clock,
    limits: rings
      .filter(
        (chip) => chip.state === 'out' || chip.state === 'reset' || chip.usedFraction !== null,
      )
      .map((chip) => usageRingLabelOf({ chip, nowMs })),
  });

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Now"
      hasBackdrop
      bodyClassName="max-h-[27rem]"
      trigger={
        <NowPill
          label={label}
          isOpen={isOpen}
          active={active}
          isEmpty={total === 0 && gauges.shown.length === 0}
          transcribingClock={recording.clock}
          isTranscribing={recording.isRunning}
          gauges={gauges.shown}
          hiddenGaugeCount={gauges.hiddenCount}
          nowMs={nowMs}
          onToggle={toggle}
        />
      }
    >
      <PopoverPin edge="start">
        <header className="flex items-center gap-2 px-3 py-2">
          <span className="truncate text-meta font-semibold text-foreground">
            {workspace == null ? 'Now' : `Now in ${workspace.name}`}
          </span>
        </header>
        <Divider />
      </PopoverPin>
      <div className="flex flex-col pb-1">
        {recording.meetingKey === null ? null : (
          <NowGroup label="Transcribing" count={1} tone="danger">
            <NowTranscribingRow
              meetingKey={recording.meetingKey}
              clockMs={recording.clockMs}
              onOpen={openMeeting}
            />
          </NowGroup>
        )}
        {running.length > 0 ? (
          <NowGroup label="Running" count={running.length} tone="info">
            {running.map((session) => (
              <NeedsYouSessionRow
                key={session.id}
                session={session}
                onSelect={selectSession}
                fallbackTone="info"
                onHoverEnter={hover.enter}
                onHoverLeave={hover.leave}
              />
            ))}
          </NowGroup>
        ) : null}
        {scripts.length > 0 ? (
          <NowGroup label="Scripts" count={scripts.length} tone="neutral">
            {scripts.map((run) => (
              <RunningScriptRow
                key={`${run.sessionId}:${run.scriptId}`}
                run={run}
                now={now}
                onOpen={openScript}
                onStop={stopScript}
              />
            ))}
          </NowGroup>
        ) : null}
        {total === 0 ? <NowIdleNote /> : null}
        {hasUsage ? (
          <NowUsageGroup
            chips={usageChips}
            nowMs={nowMs}
            hasNoProvider={hasNoProvider}
            onClose={close}
          />
        ) : null}
        {hasThisMac ? (
          <NowThisMacGroup
            portsInUse={portsInUse}
            attention={attention}
            iphone={iphone}
            onOpenPorts={openPorts}
            onClose={close}
          />
        ) : null}
      </div>
      <SessionHoverCard
        session={hoveredSession}
        isArchived={false}
        anchor={hover.target?.anchor ?? null}
        boundary={null}
        onKeep={hover.keep}
        onLeave={hover.leave}
        onClose={hover.close}
      />
    </AnchoredPopover>
  );
};
