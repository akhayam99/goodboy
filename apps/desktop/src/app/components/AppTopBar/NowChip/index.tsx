import { countNoun } from '../../../../shared/utils/countNoun';
import { useEffect } from 'react';
import {
  brandId,
  type MeetingId,
  type SessionAttentionReason,
  type SessionId,
} from '@goodboy/types';
import {
  AnchoredPopover,
  Button,
  cn,
  Divider,
  FOCUS_RING,
  ICON_SIZE,
  PopoverPin,
  StatusDot,
  tintClasses,
  Tooltip,
  TOP_BAR_CONTROL,
  useDropdown,
} from '@goodboy/ui';
import { useAppStore, useCurrentWorkspace } from '../../../../store';
import { useNowSessions } from '../../../../shared/hooks/useNowSessions';
import { RunningScriptRow } from '../../../../features/scripts/components/RunningScriptRow';
import {
  useRunningScripts,
  type RunningScript,
} from '../../../../features/scripts/hooks/useRunningScripts';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { NAMES } from '../../../../shared/utils/names';
import { useNow } from '../../../../shared/hooks/useNow';
import { SessionHoverCard } from '../../../../features/workspace/components/SessionHoverCard';
import { useHoverCardTarget } from '../../../../features/workspace/components/SessionHoverCard/useHoverCardTarget';
import { NeedsYouSessionRow } from './NeedsYouSessionRow';
import { NowGroup } from './NowGroup';
import { NowTranscribingRow } from './NowTranscribingRow';
import { NowTranscribingSegment } from './NowTranscribingSegment';
import { useNowRecording } from './useNowRecording';
import { attentionPlace } from '../../../../features/session/attentionPlace';
import { stopScriptRun } from '../../../../features/scripts/stopScriptRun';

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
};

type OpenMeetingParams = {
  readonly meetingKey: string;
};

const PANEL_WIDTH = 360;
const PANEL_MAX_HEIGHT = 480;
const IDLE_WORD = NAMES.idle;
const SEGMENT = 'flex items-center gap-1';
const SEGMENT_WORD = 'hidden text-muted-foreground @min-chrome-labels/topbar:inline';

const chipLabel = ({ running, scripts, transcribing }: CountLabelParams): string =>
  [
    running > 0 ? `${countNoun({ count: running, one: 'session' })} running` : '',
    scripts > 0 ? `${countNoun({ count: scripts, one: 'script' })} running` : '',
    transcribing === null ? '' : `Transcribing ${transcribing}`,
  ]
    .filter((part) => part !== '')
    .join(', ');

export const NowChip = ({ onOpenScript }: Props) => {
  const workspace = useCurrentWorkspace();
  const { running } = useNowSessions({});
  const scripts = useRunningScripts();
  const navigate = useAppStore((state) => state.navigate);
  const openStudio = useAppStore((state) => state.openStudio);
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

  const total = running.length + scripts.length + (recording.isRecording ? 1 : 0);

  useEffect(() => {
    if (total === 0) {
      close();
    }
  }, [close, total]);

  if (total === 0) {
    return (
      <span
        data-now-idle=""
        className={cn(
          TOP_BAR_CONTROL.height,
          'flex shrink-0 items-center gap-1 px-2 text-meta text-muted-foreground',
        )}
      >
        <StatusDot tone="neutral" size="sm" isRing />
        <span>{IDLE_WORD}</span>
      </span>
    );
  }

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
  });
  const ScriptsIcon = CONCEPT_ICONS.scripts;

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Now"
      hasBackdrop
      bodyClassName="max-h-[27rem]"
      trigger={
        <Tooltip content={label} isSuppressed={isOpen}>
          <button
            type="button"
            onClick={toggle}
            aria-label={label}
            aria-expanded={isOpen}
            className={cn(
              TOP_BAR_CONTROL.height,
              TOP_BAR_CONTROL.radius,
              FOCUS_RING,
              'flex shrink-0 items-center gap-3 px-2 text-meta motion-safe:transition-colors',
              isOpen ? 'bg-muted' : 'hover:bg-hover',
            )}
          >
            {recording.clock === null ? null : (
              <NowTranscribingSegment clock={recording.clock} isRunning={recording.isRunning} />
            )}
            {running.length > 0 ? (
              <span className={SEGMENT}>
                <StatusDot tone="info" size="sm" />
                <span className="font-medium tabular-nums text-foreground">{running.length}</span>
                <span className={SEGMENT_WORD}>running</span>
              </span>
            ) : null}
            {scripts.length > 0 ? (
              <span className={SEGMENT}>
                <ScriptsIcon
                  size={ICON_SIZE.row}
                  aria-hidden
                  className={tintClasses('info').icon}
                />
                <span className="font-medium tabular-nums text-foreground">{scripts.length}</span>
                <span className={SEGMENT_WORD}>scripts</span>
              </span>
            ) : null}
          </button>
        </Tooltip>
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
      </div>
      <PopoverPin edge="end" className="flex px-1 py-1">
        <Button size="sm" variant="ghost" onClick={openMonitoring}>
          Open Monitoring
        </Button>
      </PopoverPin>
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
