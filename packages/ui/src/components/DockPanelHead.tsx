import {
  useCallback,
  useContext,
  useMemo,
  useState,
  useLayoutEffect,
  useRef,
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
} from 'react';
import { cn } from '../cn';
import { FOCUS_RING } from '../focusRing';
import { DockDragContext } from '../dockDragContext';
import { DockPanelMenuContext } from '../dockPanelMenuContext';
import { DockTabsContext } from '../dockTabsContext';
import { X } from '../icons';
import type { IconGlyph } from '../icons';
import { ICON_SIZE } from '../iconSize';
import { useDockGrip } from '../useDockGrip';
import { useDockPanelEntries } from '../useDockPanelEntries';
import { tabFormOf } from '../tabFormOf';
import { useBoxWidth } from '../useBoxWidth';
import { useIsNarrow } from '../useIsNarrow';
import type { DrawerPage } from './DrawerFrame';
import { DockPanelMore } from './DockPanelMore';
import { DrawerHeadKeys } from './DrawerHeadKeys';
import { IconButton } from './IconButton';
import { ScrollFade } from './ScrollFade';
import { SegmentedTabs } from './SegmentedTabs';

const NARROW_HEAD_PX = 360;

const ADD_SLOT_PX = 36;

type PressParams = {
  readonly event: PointerEvent<HTMLElement>;
};

type LiftKeyParams = {
  readonly event: KeyboardEvent<HTMLElement>;
};

export type TitleSlotParams = {
  readonly isInHead: boolean;
};

const LIFT_KEYS: ReadonlyArray<string> = ['Enter', ' '];

type Props = {
  readonly title: string;
  readonly titleContent?: ReactNode;
  readonly icon?: IconGlyph;
  readonly iconClassName?: string;
  readonly count?: ReactNode;
  readonly actions?: ReactNode;
  readonly menu?: ReactNode;
  readonly page?: DrawerPage;
  readonly onTitleSlot?: (params: TitleSlotParams) => void;
  readonly onClose: () => void;
};

export const DockPanelHead = ({
  title,
  titleContent,
  icon: Icon,
  iconClassName,
  count,
  actions,
  menu,
  page,
  onTitleSlot,
  onClose,
}: Props) => {
  const grip = useDockGrip();
  const row = useIsNarrow({ below: NARROW_HEAD_PX });
  const source = useContext(DockDragContext);
  const tabs = useContext(DockTabsContext);
  const strip = useRef<HTMLDivElement | null>(null);
  const box = useBoxWidth();
  const boxRef = box.ref;
  const setStrip = useCallback(
    (node: HTMLDivElement | null) => {
      strip.current = node;
      boxRef(node);
    },
    [boxRef],
  );
  const tabForm = tabFormOf({
    widthPx: box.width,
    pinCount: 0,
    tabCount: tabs?.options.length ?? 0,
    groupCount: 0,
    reservedPx: ADD_SLOT_PX,
  });
  const entries = useDockPanelEntries();
  const [claimCount, setClaimCount] = useState(0);
  const claimMenu = useCallback(() => {
    setClaimCount((count) => count + 1);
    return () => setClaimCount((count) => count - 1);
  }, []);
  const panelMenu = useMemo(() => ({ entries, claim: claimMenu }), [entries, claimMenu]);
  const claim = tabs?.claim;
  const takeFocus = tabs?.takeFocus;
  const paneKey = tabs?.paneKey;
  const isTitleSlot = tabs === null && !row.isNarrow;
  const isClosedByTab =
    tabs?.options.find((option) => option.value === tabs.shown)?.onClose !== undefined;

  useLayoutEffect(() => {
    onTitleSlot?.({ isInHead: isTitleSlot });
  }, [onTitleSlot, isTitleSlot]);

  useLayoutEffect(() => {
    if (claim === undefined || takeFocus === undefined || paneKey === undefined) {
      return;
    }
    const release = claim({ paneKey });
    if (takeFocus({ paneKey })) {
      strip.current?.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]')?.focus();
    }
    return release;
  }, [claim, takeFocus, paneKey]);

  const press = ({ event }: PressParams): void => {
    const { target } = event;
    if (!(target instanceof Element)) {
      return;
    }
    const tab = target.closest('[data-dock-tab]');
    if (tab !== null && event.currentTarget.contains(tab)) {
      const key = tab.getAttribute('data-dock-tab');
      if (key !== null) {
        source?.onStartPanel?.({ event, key });
      }
      return;
    }
    grip.press({ event });
  };

  const liftOnKey = ({ event }: LiftKeyParams): void => {
    const { target } = event;
    if (source?.onLift === undefined || event.repeat || !LIFT_KEYS.includes(event.key)) {
      return;
    }
    if (target === event.currentTarget) {
      event.preventDefault();
      source.onLift({ element: event.currentTarget });
      return;
    }
    const tab =
      target instanceof Element && event.shiftKey ? target.closest('[data-dock-tab]') : null;
    const key = tab?.getAttribute('data-dock-tab') ?? null;
    if (key !== null) {
      event.preventDefault();
      source.onLift({ element: event.currentTarget, key });
    }
  };

  return (
    <div
      ref={row.ref}
      data-dock-panel-head=""
      data-drawer-header-row=""
      data-head-folded={row.isNarrow ? '' : undefined}
      data-dock-drag-source={grip.canDrag ? '' : undefined}
      role={grip.canLift ? 'group' : undefined}
      aria-label={grip.canLift ? `Move ${title}` : undefined}
      tabIndex={grip.canLift ? 0 : undefined}
      onPointerDown={grip.canDrag ? (event) => press({ event }) : undefined}
      onKeyDown={grip.canLift ? (event) => liftOnKey({ event }) : undefined}
      className={cn(
        '@container flex h-10 min-w-0 shrink-0 items-center gap-2 px-2 pt-2',
        grip.canLift && cn('rounded-frame focus-visible:ring-inset', FOCUS_RING),
        grip.canDrag && 'cursor-grab touch-none select-none',
      )}
    >
      {tabs === null ? (
        <div
          className={cn(
            'flex flex-1 items-center gap-2 pl-2',
            titleContent != null ? 'min-w-min' : 'min-w-0',
          )}
        >
          {Icon == null ? null : (
            <Icon
              size={ICON_SIZE.control}
              aria-hidden
              className={cn('shrink-0 text-faint-foreground', iconClassName)}
            />
          )}
          {titleContent != null ? (
            <div className="flex min-w-min flex-1 items-center text-heading text-foreground">
              {titleContent}
            </div>
          ) : (
            <h2
              className={cn(
                'min-w-0 truncate text-heading text-foreground',
                count != null && 'shrink-0',
              )}
            >
              {title}
            </h2>
          )}
          {count != null ? (
            <span className="block min-w-0 shrink-[4] truncate text-meta tabular-nums text-muted-foreground">
              {count}
            </span>
          ) : null}
        </div>
      ) : (
        <div
          ref={setStrip}
          data-dock-cell-tabs=""
          data-dock-tab-form={tabForm}
          className="flex min-w-0 flex-1 items-center"
        >
          <ScrollFade
            orientation="horizontal"
            className="min-w-0 shrink"
            viewportClassName="flex items-center"
          >
            <SegmentedTabs
              size="xs"
              ariaLabel="Panels"
              value={tabs.shown}
              options={tabs.options.map((option) => ({
                ...option,
                handleKey: option.value,
                isIconOnly:
                  tabForm !== 'titles' && option.icon !== undefined && option.node === undefined,
              }))}
              onChange={(key) => tabs.onSelect({ key })}
            />
          </ScrollFade>
          {tabs.add}
        </div>
      )}
      <div
        className={cn(
          'flex items-center gap-1',
          titleContent != null ? 'min-w-0 shrink' : 'shrink-0',
        )}
      >
        {actions}
        <DockPanelMenuContext.Provider value={panelMenu}>{menu}</DockPanelMenuContext.Provider>
        {claimCount === 0 && entries.length > 0 ? <DockPanelMore entries={entries} /> : null}
        <DrawerHeadKeys page={page} />
        {isClosedByTab ? null : (
          <IconButton icon={X} label="Close" variant="ghost" onClick={onClose} />
        )}
      </div>
    </div>
  );
};
