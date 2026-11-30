import { countNoun } from '../../../../shared/utils/countNoun';
import { useEffect } from 'react';
import {
  brandId,
  type MeetingId,
  type SessionAttentionReason,
  type SessionId,
} from '@goodboy/types';
import { AnchoredPopover, Divider, PopoverPin, useDropdown } from '@goodboy/ui';
import { useAppStore, useCurrentWorkspace } from '../../../../store';
import { useNowSessions } from '../../../../shared/hooks/useNowSessions';
import { RunningScriptRow } from '../../../../features/scripts/components/RunningScriptRow';
import {
  useRunningScripts,
  type RunningScript,
} from '../../../../features/scripts/hooks/useRunningScripts';
import { NAMES } from '../../../../shared/utils/names';
import { useNow } from '../../../../shared/hooks/useNow';
import { SessionHoverCard } from '../../../../features/workspace/components/SessionHoverCard';
import { useHoverCardTarget } from '../../../../features/workspace/components/SessionHoverCard/useHoverCardTarget';
import { NeedsYouSessionRow } from './NeedsYouSessionRow';
import { NowGroup } from './NowGroup';
import { NowIdleNote } from './NowIdleNote';
import { NowPill } from './NowPill';
import { NowThisMacGroup } from './NowThisMacGroup';
import { NowTranscribingRow } from './NowTranscribingRow';
import { NowUsageGroup } from './NowUsageGroup';
import { nearestLimitChip } from './nearestLimitChip';
import { useNowRecording } from './useNowRecording';
import { attentionPlace } from '../../../../features/session/attentionPlace';
import { stopScriptRun } from '../../../../features/scripts/stopScriptRun';
import { useCompanionLink } from '../../../../features/companion/hooks/useCompanionLink';
import { monitoringSignalOf } from '../../../../features/monitoring/monitoringSignalOf';
import { useLimitsChips } from '../../../../features/providers/hooks/useLimitsChips';
import { formatUsedPercent } from '../../../../features/providers/limits/formatUsedPercent';
import { PROVIDER_LABEL } from '../../../../features/providers/providerLabel';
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
  readonly limit: string | null;
};

type OpenMeetingParams = {
  readonly meetingKey: string;
};

const PANEL_WIDTH = 360;
const PANEL_MAX_HEIGHT = 480;
const IDLE_WORD = NAMES.idle;

const chipLabel = ({ running, scripts, transcribing, limit }: CountLabelParams): string => {
  const activity = [
    running > 0 ? `${countNoun({ count: running, one: 'session' })} running` : '',
    scripts > 0 ? `${countNoun({ count: scripts, one: 'script' })} running` : '',
    transcribing === null ? '' : `Transcribing ${transcribing}`,
  ].filter((part) => part !== '');
  const parts = activity.length > 0 ? activity : [IDLE_WORD];
  return (limit === null ? parts : [...parts, limit]).join(', ');
};

export const NowChip = ({ onOpenScript }: Props) => {
  const workspace = useCurrentWorkspace();
  const { running } = useNowSessions({});
  const scripts = useRunningScripts();
  const navigate = useAppStore((state) => state.navigate);
  const openStudio = useAppStore((state) => state.openStudio);
  const portsInUse = useAppStore((state) => monitoringSignalOf({ state })?.inUse ?? null);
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

  const nearest = nearestLimitChip({ chips });
  const active = running.length + scripts.length;
  const total = active + (recording.isRecording ? 1 : 0);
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

  const openMonitoring = () => {
    close();
    openStudio({ studio: { kind: 'monitoring' } });
  };

  const stopScript = (run: RunningScript) => {
    void stopScriptRun({ sessionId: run.sessionId, scriptKey: run.scriptId });
  };

  const openMeeting = ({ meetingKey }: OpenMeetingParams) => {
    close();
    void useAppStore
      .getState()
      .viewMeeting({ meetingId: brandId<MeetingId>({ value: meetingKey }), now: Date.now() });
  };

  const label = chipLabel({
    running: running.length,
    scripts: scripts.length,
    transcribing: recording.clock,
    limit:
      nearest === null || nearest.usedFraction === null
        ? null
        : `${PROVIDER_LABEL[nearest.providerId]} ${formatUsedPercent({ usedFraction: nearest.usedFraction })} used`,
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
          isIdle={total === 0}
          transcribingClock={recording.clock}
          isTranscribing={recording.isRunning}
          nearest={nearest}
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
            iphone={iphone}
            onOpenPorts={openMonitoring}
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
