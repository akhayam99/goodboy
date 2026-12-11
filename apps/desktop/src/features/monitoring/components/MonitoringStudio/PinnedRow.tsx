import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import {
  FieldError,
  FitRow,
  Input,
  StatusDot,
  fieldErrorAriaOf,
  useEscapeLayer,
} from '@goodboy/ui';
import type { MonitorProcess, PortRow } from '@goodboy/core/monitoring';
import { useAppStore } from '../../../../store';
import { PIN_DESCRIPTION_MAX } from '../../../../store/slices/monitoring/pinDescription';
import { PORT_EDIT_EVENT, type PortEditRequest } from '../../../actions/kinds/port';
import { portLabel } from '../../portLabel';
import { portRowName } from '../../portRowName';
import { portAnchorKey } from '../../../actions/portAnchorKey';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { useMonitoringFold } from '../../hooks/useMonitoringFold';
import { usePortTarget } from '../../hooks/usePortTarget';
import { useRowRequests } from '../../hooks/useRowRequests';
import { PortUnpinControl } from '../../../actions/PortUnpinControl';
import { MonitorItemActions } from './MonitorItemActions';
import { CommandLine } from './CommandLine';
import { ForceStopStrip } from './ForceStopStrip';
import { PendingStopLine } from './PendingStopLine';
import { PinnedMetrics } from './PinnedMetrics';

type Props = {
  readonly row: PortRow;
  readonly process: MonitorProcess | null;
  readonly now: number;
};

type EventParams = {
  readonly event: Event;
};

type KeyDownParams = {
  readonly event: KeyboardEvent<HTMLInputElement>;
};

const editRequestOf = ({ event }: EventParams): PortEditRequest | null => {
  if (
    !(event instanceof CustomEvent) ||
    typeof event.detail !== 'object' ||
    event.detail === null
  ) {
    return null;
  }
  const port: unknown = event.detail.port;
  return typeof port === 'number' ? { port } : null;
};

export const PinnedRow = ({ row, process, now }: Props) => {
  const pinPort = useAppStore((state) => state.pinPort);
  const pending = useAppStore((state) =>
    process === null ? undefined : state.monitorPendingStops[process.pid],
  );
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState('');
  const [errorText, setErrorText] = useState<string | null>(null);
  const errorId = useId();
  const isFinishedRef = useRef(true);
  const isSavingRef = useRef(false);
  const label = portLabel({ row });
  const labelRef = useRef(label);
  labelRef.current = label;

  useEffect(() => {
    const onRequest = ({ event }: EventParams) => {
      if (editRequestOf({ event })?.port !== row.port) {
        return;
      }
      isFinishedRef.current = false;
      setErrorText(null);
      setDraft(labelRef.current);
      setIsEditing(true);
    };
    const listener: EventListener = (event) => onRequest({ event });
    window.addEventListener(PORT_EDIT_EVENT, listener);
    return () => window.removeEventListener(PORT_EDIT_EVENT, listener);
  }, [row.port]);

  const save = async (): Promise<void> => {
    if (isFinishedRef.current || isSavingRef.current) {
      return;
    }
    isSavingRef.current = true;
    const isSaved = await pinPort({ port: row.port, description: draft });
    isSavingRef.current = false;
    if (isFinishedRef.current) {
      return;
    }
    if (!isSaved) {
      setErrorText("Couldn't save. Press Enter to retry.");
      return;
    }
    isFinishedRef.current = true;
    setErrorText(null);
    setIsEditing(false);
  };

  const cancel = () => {
    isFinishedRef.current = true;
    setErrorText(null);
    setIsEditing(false);
  };

  const onKeyDown = ({ event }: KeyDownParams) => {
    if (event.key === 'Enter') {
      event.preventDefault();
      void save();
    }
  };

  useEscapeLayer(cancel, isEditing);

  const target = usePortTarget({ row, layer: 'pinned' });
  const menu = useObjectMenuTrigger({ target, anchorKey: portAnchorKey({ target }) });
  const command = useMonitoringFold({ foldKey: `pinned-command:${row.port}` });
  const requests = useRowRequests({
    pid: process?.pid ?? null,
    isCommandOpen: command.isOpen,
    onShowCommand: command.toggle,
  });
  const isFree = row.state === 'free';
  const description = portRowName({ row, isPinned: true });

  if (pending !== undefined) {
    return (
      <li
        data-port-row={row.port}
        className="flex min-h-8 items-center gap-tight rounded-md px-2 text-meta"
      >
        <StatusDot tone="success" size="md" />
        <PendingStopLine stop={pending} hasStopNow />
      </li>
    );
  }

  return (
    <li
      data-port-row={row.port}
      onContextMenu={menu.onContextMenu}
      onKeyDown={menu.onKeyDown}
      className="group/row relative rounded-md"
    >
      <FitRow className="text-meta">
        <StatusDot tone={isFree ? 'neutral' : 'success'} size="md" isRing={isFree} />
        {isEditing ? (
          <div className="flex min-w-0 flex-col gap-tight">
            <Input
              autoFocus
              aria-label={`Description for :${row.port}`}
              {...fieldErrorAriaOf({ id: errorId, error: errorText })}
              placeholder="Description"
              maxLength={PIN_DESCRIPTION_MAX}
              value={draft}
              onChange={(event) => setDraft(event.target.value)}
              onKeyDown={(event) => onKeyDown({ event })}
              onBlur={() => void save()}
            />
            <FieldError id={errorId} error={errorText} />
          </div>
        ) : (
          <span className="flex min-w-0 items-baseline gap-tight">
            <span className="shrink-0 tabular-nums text-ui text-foreground">:{row.port}</span>
            <span className="min-w-0 truncate text-muted-foreground">
              {isFree ? `${description} free`.trim() : description}
            </span>
          </span>
        )}
        <PinnedMetrics process={process} now={now} />
        <MonitorItemActions
          target={target}
          hasStop={!isFree}
          idleControl={<PortUnpinControl target={target} />}
        />
      </FitRow>
      {command.isOpen && process !== null ? <CommandLine args={process.argsMasked} /> : null}
      {requests.isForceOpen && process !== null ? (
        <ForceStopStrip pid={process.pid} name={process.name} onClose={requests.closeForce} />
      ) : null}
    </li>
  );
};
