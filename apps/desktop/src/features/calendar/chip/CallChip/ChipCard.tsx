import { Button, cn, FLOATING_SURFACE, IconButton, StatusDot, TruncatedText } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import type { ChipAction } from '../callChipTypes';
import type { ChipCard as ChipCardFace, FaceButton, FaceClose } from '../chipFaceTypes';
import { chipTextOf } from '../chipTextOf';
import { chipTimeOf } from '../chipTimeOf';
import { useCopyMessage } from '../hooks/useCopyMessage';
import { TRANSCRIBE_CHIP_COPY } from '../transcribeChipCopy';

type ActParams = {
  readonly action: ChipAction;
};

type Props = {
  readonly face: ChipCardFace;
  readonly now: number;
  readonly onAct: (params: ActParams) => void;
  readonly onClose: () => void;
};

type CloseParams = {
  readonly close: FaceClose;
};

export const ChipCard = ({ face, now, onAct, onClose }: Props) => {
  const title = chipTextOf({ text: face.title, now });
  const line = chipTextOf({ text: face.line, now });
  const closeTarget = face.close;
  const { state: copyState, copy } = useCopyMessage({ resetKey: title });
  const press = ({ action }: Pick<FaceButton, 'action'>): void => {
    if (action.kind === 'copy') {
      copy({ text: action.text });
      return;
    }
    onAct({ action });
  };
  const close = ({ close: target }: CloseParams): void => {
    if (target.kind === 'dismiss') {
      onClose();
      return;
    }
    onAct({ action: target });
  };

  const actions = face.actions.map((button) => {
    const look = actionButtonLookOf({
      verb: button.label,
      variant: button.isPrimary ? 'primary' : 'ghost',
    });
    const isCopied = button.action.kind === 'copy' && copyState === 'copied';
    return (
      <Button
        key={button.label}
        variant={look.variant}
        intent={look.intent}
        size="sm"
        className="shrink-0"
        onClick={() => press({ action: button.action })}
      >
        {isCopied ? TRANSCRIBE_CHIP_COPY.copiedLabel : button.label}
      </Button>
    );
  });
  const hide =
    closeTarget === null ? null : (
      <IconButton
        icon={X}
        label={TRANSCRIBE_CHIP_COPY.hideLabel}
        size="sm"
        isTooltipSuppressed
        className="shrink-0"
        onClick={() => close({ close: closeTarget })}
      />
    );

  if (face.isLineWrapped) {
    return (
      <div
        role="status"
        aria-live="polite"
        data-call-chip="card"
        data-tauri-drag-region="deep"
        className={cn(FLOATING_SURFACE, 'flex w-96 min-w-0 flex-col gap-tight px-3 py-2')}
      >
        <div className="flex min-w-0 items-center gap-tight">
          <StatusDot tone={face.tone} />
          <TruncatedText className="min-w-0 flex-1 text-ui text-foreground">{title}</TruncatedText>
          {hide}
        </div>
        <p data-chip-message="" className="select-text text-meta text-muted-foreground">
          {copyState === 'failed' ? TRANSCRIBE_CHIP_COPY.copyFailedLine : line}
        </p>
        <div className="flex min-w-0 items-center justify-end gap-tight">{actions}</div>
      </div>
    );
  }

  return (
    <div
      role="status"
      aria-live="polite"
      data-call-chip="card"
      data-tauri-drag-region="deep"
      className={cn(
        FLOATING_SURFACE,
        'flex w-max max-w-md min-w-0 items-center gap-default px-3 py-2',
      )}
    >
      <div className="flex min-w-0 flex-1 items-center gap-tight">
        <StatusDot tone={face.tone} />
        <div className="flex min-w-0 flex-1 flex-col">
          <TruncatedText className="text-ui text-foreground">{title}</TruncatedText>
          <div className="flex min-w-0 items-center gap-tight text-meta text-faint-foreground">
            {face.lineClock === null ? null : (
              <>
                <StatusDot tone="danger" size="sm" />
                <span className="shrink-0 tabular-nums text-foreground">
                  {chipTimeOf({ time: { kind: 'record', clock: face.lineClock }, now })}
                </span>
              </>
            )}
            <TruncatedText className="min-w-0 tabular-nums">{line}</TruncatedText>
          </div>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-tight">
        {actions}
        {hide}
      </div>
    </div>
  );
};
