import {
  Suspense,
  createElement,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  cn,
  DrawerColumn,
  PAGE_FRAME,
  PAGE_MEASURE,
  readStudioRailWidth,
  SHEET_CLASSES,
  UnderTrailContext,
  useEscapeLayer,
} from '@goodboy/ui';
import { StudioBand } from '../../../shared/components/StudioShell/StudioBand';
import { StudioBandContext } from '../../../shared/components/StudioShell/studioBandContext';
import { pageDetailSlot } from '../../../shared/components/StudioShell/pageDetailSlot';
import { studioUpSlot } from '../../../shared/components/StudioShell/studioUpSlot';
import {
  StudioFrameContext,
  type StudioChrome,
  type StudioDrawerSpec,
  type StudioFrameHandle,
} from '../../../shared/components/StudioShell/studioFrameContext';
import { STUDIO_EXIT_MS } from '../../../shared/hooks/useStudioOverlay';
import type { StudioKind } from '../../../store';
import { STUDIO_META } from './studioMeta';
import { captureStudioOpener } from './captureStudioOpener';
import { restoreStudioOpener } from './restoreStudioOpener';
import { StudioSkeleton } from './StudioSkeleton';
import { useAppStore } from '../../../store';
import { drawerKey } from '../../../store/slices/drawer/drawerKey';
import { hasSidePanelOf } from './hasSidePanelOf';
import { calendarEntryOf } from '../../../store/slices/drawer/calendar/calendarEntryOf';
import { DrawerHost } from '../DrawerHost';
import type { StudioPlacement } from './studioPlacement';

type Props = {
  readonly kind: StudioKind;
  readonly onClose: () => void;
  readonly children: ReactNode;
  readonly placement?: StudioPlacement;
  readonly isBoxed?: boolean;
  readonly canLeave?: boolean;
};

export const StudioFrame = ({
  kind,
  onClose,
  children,
  placement = 'cover',
  isBoxed = false,
  canLeave = true,
}: Props) => {
  const [chrome, setChrome] = useState<StudioChrome | null>(null);
  const [hostedSpec, setDrawerSpec] = useState<StudioDrawerSpec | null>(null);
  const calendarKey = useAppStore((state) => {
    const entry = kind === 'calendar' ? calendarEntryOf({ state }) : null;
    return entry === null ? null : drawerKey(entry);
  });
  const drawerSpec: StudioDrawerSpec | null =
    hostedSpec ??
    (calendarKey === null
      ? null
      : {
          node: createElement(DrawerHost, { slot: 'detail' }),
          drawerKey: calendarKey,
          ariaLabel: 'Calendar side panel',
          resizeLabel: 'Resize the calendar panel',
          sizing: 'side',
        });
  const [closingKind, setClosingKind] = useState<StudioKind | null>(null);
  const [hasEntered, setHasEntered] = useState(false);
  const [opener] = useState(captureStudioOpener);
  const kindRef = useRef(kind);
  kindRef.current = kind;
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const isClosing = closingKind === kind;

  const requestClose = useCallback(() => setClosingKind(kindRef.current), []);

  useEffect(() => () => restoreStudioOpener({ opener, kind: kindRef.current }), [opener]);

  useEffect(() => {
    if (!isClosing) {
      return;
    }
    const timer = setTimeout(() => onCloseRef.current(), STUDIO_EXIT_MS);
    return () => clearTimeout(timer);
  }, [isClosing]);

  const leave = useCallback(() => {
    const up = studioUpSlot.current();
    if (up !== null) {
      up();
      return;
    }
    if (canLeave) {
      requestClose();
    }
  }, [requestClose, canLeave]);

  useEscapeLayer(leave, !isClosing && (chrome?.isEscapeEnabled ?? true));

  const meta = STUDIO_META[kind];
  const isOuterUnderTrail = useContext(UnderTrailContext);
  const isDrawerHost = placement === 'cell' && hasSidePanelOf({ kind });
  const isPanelInShell = isDrawerHost && !isBoxed;
  const handle = useMemo<StudioFrameHandle>(
    () => ({
      setChrome,
      requestClose,
      setDrawer: isDrawerHost ? setDrawerSpec : null,
    }),
    [requestClose, isDrawerHost],
  );
  const title = chrome?.title ?? meta.title;
  const accessory = chrome?.accessory ?? null;
  const isBandClose = meta.close === 'back';
  const isBandDrawn = isBandClose || accessory !== null;
  const isUnderTrail = isBandDrawn || isOuterUnderTrail;

  const motion = isClosing ? 'motion-safe:animate-studio-out' : 'motion-safe:animate-studio-in';
  const isSplit = meta.page !== null && PAGE_FRAME[meta.page] === 'split';
  const bandNode = isBandDrawn ? (
    <StudioBand
      label={title}
      width={chrome?.page === undefined ? meta.tier : PAGE_MEASURE[chrome.page]}
      isClosable={isBandClose}
      accessory={accessory}
      onClose={requestClose}
    />
  ) : null;

  const framed = (
    <>
      {isSplit ? null : bandNode}
      <div
        className={cn(
          'relative flex min-h-0 min-w-0 flex-1 bg-background',
          placement === 'cover' && SHEET_CLASSES.flush,
          placement === 'cover' && 'has-[[data-studio-rail]]:border-y-0',
        )}
      >
        <Suspense
          fallback={
            <UnderTrailContext.Provider value={isBandClose}>
              <StudioSkeleton
                skeleton={meta.skeleton}
                page={meta.page}
                isBandInDetail={isSplit && isBandClose}
                title={meta.title}
                railWidthPx={readStudioRailWidth({
                  surface: kind,
                  railWidth: 'railWidth' in meta ? meta.railWidth : 'standard',
                })}
              />
            </UnderTrailContext.Provider>
          }
        >
          <StudioBandContext.Provider value={isSplit ? bandNode : null}>
            <UnderTrailContext.Provider value={isUnderTrail}>{children}</UnderTrailContext.Provider>
          </StudioBandContext.Provider>
        </Suspense>
      </div>
    </>
  );

  const panel =
    drawerSpec?.node == null ? null : (
      <div
        data-studio-motion={isClosing ? 'out' : hasEntered ? 'settled' : 'in'}
        className={cn('flex min-h-0 min-w-0 flex-1 flex-col', (isClosing || !hasEntered) && motion)}
      >
        <UnderTrailContext.Provider value={isUnderTrail}>
          {drawerSpec.node}
        </UnderTrailContext.Provider>
      </div>
    );
  const detailKind = `studio-${kind}`;
  const cellSpec = isPanelInShell ? null : drawerSpec;
  const [owner] = useState(() => ({}));
  useLayoutEffect(() => {
    pageDetailSlot.put({
      owner,
      spec:
        isPanelInShell && drawerSpec !== null ? { ...drawerSpec, node: panel, detailKind } : null,
    });
  });
  useLayoutEffect(() => () => pageDetailSlot.leave({ owner }), [owner]);

  return (
    <StudioFrameContext.Provider value={handle}>
      <div
        data-studio-frame=""
        data-studio-overlay=""
        data-studio={kind}
        data-studio-title={title}
        data-studio-placement={placement}
        className={cn(
          'relative flex h-full w-full min-h-0 flex-col',
          placement === 'cover' ? 'bg-canvas' : 'bg-background',
          !isDrawerHost && motion,
        )}
      >
        {isDrawerHost ? (
          <DrawerColumn
            main={
              <div className="flex min-h-0 min-w-0 flex-1">
                <div
                  data-studio-motion={isClosing ? 'out' : 'in'}
                  className={cn('flex min-h-0 min-w-0 flex-1 flex-col', motion)}
                  onAnimationEnd={(event) => {
                    if (event.target === event.currentTarget) {
                      setHasEntered(true);
                    }
                  }}
                >
                  {framed}
                </div>
              </div>
            }
            drawer={null}
            detail={isPanelInShell ? null : panel}
            ariaLabel={cellSpec?.ariaLabel ?? 'Page side panel'}
            resizeLabel="Resize side panel"
            {...(cellSpec?.resizeLabel !== undefined && {
              detailResizeLabel: cellSpec.resizeLabel,
            })}
            {...(cellSpec?.drawerKey !== undefined && { detailKey: cellSpec.drawerKey })}
            {...(cellSpec?.drawerRef !== undefined && { drawerRef: cellSpec.drawerRef })}
            {...(cellSpec?.sizing !== undefined && { detailSizing: cellSpec.sizing })}
            detailKind={detailKind}
          />
        ) : (
          framed
        )}
      </div>
    </StudioFrameContext.Provider>
  );
};
