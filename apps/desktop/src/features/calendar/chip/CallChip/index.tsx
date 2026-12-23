import {
  Button,
  cn,
  FLOATING_SURFACE,
  ICON_SIZE,
  IconButton,
  Notice,
  StatusDot,
  TruncatedText,
} from '@goodboy/ui';
import { Calendar, X } from '@goodboy/ui/icons';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import type { ChipAction, ChipView } from '../callChipTypes';
import { CallChipModel } from './CallChipModel';
import { CallChipNotice } from './CallChipNotice';
import { CallChipOffered } from './CallChipOffered';
import { CallChipRows } from './CallChipRows';
import { CallChipSaved } from './CallChipSaved';
import { CallChipTranscribing } from './CallChipTranscribing';
import { chipLinesOf } from '../chipLinesOf';
import { TRANSCRIBE_CHIP_COPY } from '../transcribeChipCopy';

type ActParams = {
  readonly action: ChipAction;
};

type Props = {
  readonly view: ChipView;
  readonly now: number;
  readonly hasFailed: boolean;
  readonly onAct: (params: ActParams) => void;
  readonly canClose?: boolean;
  readonly onClose?: () => void;
};

const JOIN = actionButtonLookOf({ verb: 'Join call', variant: 'primary' });
const RETURN = actionButtonLookOf({ verb: 'Return to call', variant: 'secondary' });
const SNOOZE = actionButtonLookOf({ verb: 'Remind me in 5m', variant: 'ghost' });
const TRANSCRIBE = actionButtonLookOf({
  verb: TRANSCRIBE_CHIP_COPY.transcribeLabel,
  variant: 'secondary',
});
const JOINS_ON_TOP: ReadonlySet<ChipView['kind']> = new Set(['soon', 'check-link', 'snoozed']);

type JoinParams = {
  readonly view: ChipView;
};

const canJoinOf = ({ view }: JoinParams): boolean =>
  (view.kind !== 'soon' && view.kind !== 'countdown') || view.canJoin !== false;
const CANNOT_HIDE: ReadonlySet<ChipView['kind']> = new Set(['notice', 'transcribing', 'saved']);

export const CallChip = ({ view, now, hasFailed, onAct, canClose, onClose }: Props) => {
  const lines = chipLinesOf({ view, now });
  const isLive = view.kind === 'in-call';
  const isTranscribing = view.kind === 'transcribing';
  const join = (
    <Button
      variant={JOIN.variant}
      intent={JOIN.intent}
      size="sm"
      onClick={() => onAct({ action: { kind: 'join' } })}
    >
      Join call
    </Button>
  );

  return (
    <div
      role="status"
      aria-live="polite"
      data-call-chip={view.kind}
      data-tauri-drag-region="deep"
      className={cn(FLOATING_SURFACE, 'flex w-full min-w-0 flex-col gap-tight p-3')}
    >
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden
          className={cn(
            'inline-flex size-7 shrink-0 items-center justify-center rounded-md bg-selected',
            isLive ? 'text-success' : 'text-info',
          )}
        >
          {isTranscribing ? (
            <StatusDot tone="danger" pulsing={view.phase === 'live' || view.phase === 'waiting'} />
          ) : (
            <Calendar size={ICON_SIZE.control} />
          )}
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <TruncatedText className="text-ui text-foreground">{lines.title}</TruncatedText>
          <TruncatedText className="text-meta text-faint-foreground">{lines.sub}</TruncatedText>
        </div>
        {(isLive || isTranscribing) && lines.clock !== null ? (
          <span className="shrink-0 text-heading tabular-nums text-foreground">{lines.clock}</span>
        ) : null}
        {view.kind === 'in-call' && view.canReturn ? (
          <Button
            variant={RETURN.variant}
            intent={RETURN.intent}
            size="sm"
            onClick={() => onAct({ action: { kind: 'return' } })}
          >
            Return to call
          </Button>
        ) : null}
        {JOINS_ON_TOP.has(view.kind) && canJoinOf({ view }) ? join : null}
        {CANNOT_HIDE.has(view.kind) ? null : (
          <IconButton
            icon={X}
            label="Hide"
            size="sm"
            onClick={() => onAct({ action: { kind: 'hide' } })}
          />
        )}
        {isTranscribing && canClose === true && onClose !== undefined ? (
          <IconButton icon={X} label="Hide" size="sm" onClick={onClose} />
        ) : null}
      </div>
      {view.kind === 'in-call' && view.canTranscribe ? (
        <div className="flex min-w-0 items-center justify-end">
          <Button
            variant={TRANSCRIBE.variant}
            intent={TRANSCRIBE.intent}
            size="sm"
            onClick={() => onAct({ action: { kind: 'transcribe' } })}
          >
            {TRANSCRIBE_CHIP_COPY.transcribeLabel}
          </Button>
        </div>
      ) : null}
      {view.kind === 'offered' ? <CallChipOffered onAct={onAct} /> : null}
      {view.kind === 'countdown' ? (
        <div className="flex min-w-0 items-center gap-tight">
          <span
            className={cn(
              'min-w-0 flex-1 text-heading tabular-nums',
              lines.isStarted ? 'text-success' : 'text-foreground',
            )}
          >
            {lines.clock}
          </span>
          <Button
            variant={SNOOZE.variant}
            intent={SNOOZE.intent}
            size="sm"
            onClick={() => onAct({ action: { kind: 'snooze' } })}
          >
            Remind me in 5m
          </Button>
          {canJoinOf({ view }) ? join : null}
        </div>
      ) : null}
      {(view.kind === 'soon' && view.rows.length > 0) || view.kind === 'after' ? (
        <CallChipRows
          heading={lines.heading}
          rows={view.rows}
          onOpen={({ rowKey }) => onAct({ action: { kind: 'open', rowKey } })}
        />
      ) : null}
      {view.kind === 'model' ? <CallChipModel view={view} onAct={onAct} /> : null}
      {view.kind === 'notice' ? <CallChipNotice view={view} onAct={onAct} /> : null}
      {view.kind === 'transcribing' ? (
        <CallChipTranscribing view={view} now={now} onAct={onAct} />
      ) : null}
      {view.kind === 'saved' ? <CallChipSaved view={view} onAct={onAct} /> : null}
      {hasFailed ? (
        <Notice
          tone="danger"
          placement="inline"
          role="alert"
          title={TRANSCRIBE_CHIP_COPY.noAnswerLine}
        />
      ) : null}
    </div>
  );
};
