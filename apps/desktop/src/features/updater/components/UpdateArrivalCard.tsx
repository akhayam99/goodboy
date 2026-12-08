import { useRef, type CSSProperties, type RefObject } from 'react';
import { createPortal } from 'react-dom';
import {
  Button,
  Meter,
  Popover,
  SHELL_GUTTER_PX,
  cn,
  useDropdownDirection,
  useEscapeLayer,
  useFloatingPlace,
  useHoverSurface,
  usePopoverPortalTarget,
} from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { updateMarkOf } from '../updateMark';
import { useIsAnchorInert } from '../../../shared/hooks/useIsAnchorInert';
import { useUpdateArrivalCard } from '../hooks/useUpdateArrivalCard';
import { useUpdateCard } from '../hooks/useUpdateCard';
import type { UpdateCardState } from '../updateCardState';
import { UpdateCardMark } from './UpdateCardMark';
import { UpdateVerbButtons } from './UpdateVerbButtons';

const CARD_WIDTH_PX = 300;
const WIDE_STATES: ReadonlySet<UpdateCardState> = new Set(['running', 'queued']);
const CARD_MAX_WIDTH_PX = 384;
const CARD_EXPECTED_HEIGHT_PX = 112;
const BESIDE_GAP_PX = 8;

type Props = {
  readonly anchorRef: RefObject<HTMLElement | null>;
  readonly onOpenChangelog: () => void;
  readonly isBesideAnchor?: boolean;
};

export const UpdateArrivalCard = ({
  anchorRef,
  onOpenChangelog,
  isBesideAnchor = false,
}: Props) => {
  const popupRef = useRef<HTMLDivElement>(null);
  const layerTarget = usePopoverPortalTarget();

  const focusAnchor = (): void => {
    const anchor = anchorRef.current;
    const target =
      anchor?.querySelector<HTMLElement>('[data-update-pill]') ??
      anchor?.querySelector<HTMLElement>('button');
    target?.focus();
  };

  const card = useUpdateCard({
    onLater: () => dismiss(),
    onOpenChangelog,
  });
  const { isVisible: isWanted, snooze } = useUpdateArrivalCard({ state: card.state });
  const status = useAppStore((store) => store.updaterStatus);
  const progress = useAppStore((store) => store.updateProgress);
  const download =
    card.state === null ? null : updateMarkOf({ state: card.state, status, progress });
  const isAnchorInert = useIsAnchorInert({ anchorRef });
  const isVisible = isWanted && !isAnchorInert;

  const dismiss = (): void => {
    snooze();
    focusAnchor();
  };

  const placement = useDropdownDirection({
    triggerRef: anchorRef,
    popupRef,
    open: isVisible && !isBesideAnchor,
    expectedHeight: CARD_EXPECTED_HEIGHT_PX,
    expectedWidth: CARD_WIDTH_PX,
    align: 'start',
    shouldMatchTriggerWidth: false,
    viewportMargin: SHELL_GUTTER_PX,
    maxWidth: CARD_MAX_WIDTH_PX,
  });

  const beside = useFloatingPlace({
    anchor: isBesideAnchor ? anchorRef.current : null,
    tipRef: popupRef,
    isActive: isVisible && isBesideAnchor,
    side: 'right',
    alignment: 'end',
    gap: BESIDE_GAP_PX,
    edge: SHELL_GUTTER_PX,
    contentKey: `${String(card.state)}-${String(download?.isDownloading)}`,
  });

  useHoverSurface({ isActive: isVisible && isBesideAnchor });
  useEscapeLayer(dismiss, isVisible);

  if (!isVisible || card.state === null || card.copy === null) {
    return null;
  }

  const { state, copy } = card;
  const style: CSSProperties | undefined = isBesideAnchor
    ? beside === null
      ? undefined
      : { top: beside.top, left: beside.left, maxHeight: beside.maxHeight }
    : placement;
  const portalTarget = layerTarget ?? anchorRef.current?.closest('dialog[open]') ?? document.body;

  return createPortal(
    <div data-dropdown-portal data-hover-surface="">
      <Popover
        innerRef={popupRef}
        role="dialog"
        ariaLabel={copy.title}
        style={style}
        className={cn(
          'fixed z-popover',
          WIDE_STATES.has(state) ? 'w-90' : 'w-75',
          style === undefined ? 'invisible' : '',
        )}
      >
        <div data-update-card={state} className="flex min-w-0 flex-col gap-default p-default">
          <div className="flex min-w-0 items-start gap-2">
            <span
              className={cn(
                'flex h-5 shrink-0 items-center',
                state === 'failed' ? 'text-danger' : 'text-primary',
              )}
            >
              <UpdateCardMark state={state} />
            </span>
            <div className="flex min-w-0 flex-col gap-0.5">
              <p className="min-w-0 break-words text-heading text-foreground">{copy.title}</p>
              <p className="min-w-0 break-words text-meta text-muted-foreground">
                {copy.body}
                {card.whatsNew === null ? null : (
                  <>
                    {' '}
                    <Button
                      variant="quiet"
                      size="xs"
                      className="h-auto px-0 text-primary underline underline-offset-2 hover:bg-transparent"
                      onClick={card.whatsNew.run}
                    >
                      {card.whatsNew.label}
                    </Button>
                  </>
                )}
              </p>
              {copy.detail === null ? null : (
                <p className="min-w-0 break-words text-meta text-faint-foreground">{copy.detail}</p>
              )}
            </div>
          </div>
          {download !== null && download.isDownloading && download.percent !== null ? (
            <Meter label="Download progress" value={download.percent} />
          ) : null}
          <div className="flex flex-wrap items-center justify-end gap-2">
            <UpdateVerbButtons verbs={card.verbs} />
          </div>
        </div>
      </Popover>
    </div>,
    portalTarget,
  );
};
