import type { KeyboardEvent, ReactNode } from 'react';
import { Plus } from '@goodboy/ui/icons';
import { IconButton, cn, pinFitOf, tabFitOf } from '@goodboy/ui';
import { useElementWidth } from '../../../../shared/hooks/useElementWidth';
import { ObjectMenuArea } from '../../../actions/ObjectMenuArea';
import { useBrowserPage } from '../../hooks/useBrowserPage';
import { tabListCountOf } from '../../tabListCountOf';
import type { BrowserPaneModel } from '../../types';
import { ALL_TABS_BUTTON_PX } from './allTabsButtonPx';
import { BrowserAllTabsButton } from './BrowserAllTabsButton';
import { BrowserTabChip } from './BrowserTabChip';
import { BrowserTabOverflow } from './BrowserTabOverflow';
import { browserStripGroupsOf, type StripGroup, type StripTab } from './browserStripGroupsOf';
import { browserTabTargetOf } from './browserTabTargetOf';

type Props = {
  readonly model: BrowserPaneModel;
  readonly scope: string | null;
  readonly placement: 'head' | 'row';
};

type TabNodeParams = {
  readonly item: StripTab;
};

type GroupNodeParams = {
  readonly group: StripGroup;
  readonly hasSeparator: boolean;
};

type ArrowParams = {
  readonly event: KeyboardEvent<HTMLElement>;
};

type VisibleParams = {
  readonly tabs: ReadonlyArray<StripTab>;
  readonly visibleCount: number;
};

const NEW_TAB_PX = 30;
const SEPARATOR_PX = 9;

const GROUP_DIVIDER = (
  <span role="separator" aria-orientation="vertical" className="h-4 w-px shrink-0 bg-border-soft" />
);

const visibleOf = ({ tabs, visibleCount }: VisibleParams): ReadonlyArray<StripTab> => {
  const hasShown = tabs.some((item) => item.isShown);
  const otherCount = hasShown ? visibleCount - 1 : visibleCount;
  const others = tabs.filter((item) => !item.isShown).slice(0, Math.max(otherCount, 0));
  const keep = new Set(others.map((item) => item.tab.id));
  return tabs.filter((item) => item.isShown || keep.has(item.tab.id));
};

const moveByArrow = ({ event }: ArrowParams): void => {
  const step = event.key === 'ArrowRight' ? 1 : event.key === 'ArrowLeft' ? -1 : 0;
  if (step === 0) {
    return;
  }
  const buttons = Array.from(
    event.currentTarget.querySelectorAll<HTMLElement>('[data-browser-tab-select]'),
  );
  const index = buttons.findIndex((button) => button === document.activeElement);
  const next = buttons[index + step];
  if (index < 0 || next === undefined) {
    return;
  }
  event.preventDefault();
  next.focus();
};

export const BrowserTabStrip = ({ model, scope, placement }: Props) => {
  const { ref: stripRef, width: stripWidth } = useElementWidth();
  const page = useBrowserPage({ sessionId: model.sessionId, isReload: false });
  const count = tabListCountOf({ groups: page.groups, sessionId: model.sessionId });
  const all = browserStripGroupsOf({ model });
  const pinGroups = all.filter((group) => group.isPins);
  const sessionTabs = all.filter((group) => !group.isPins).flatMap((group) => group.tabs);
  const allPins = pinGroups.flatMap((group) => group.tabs);
  const hasShownTab = model.isDrafting || sessionTabs.some((item) => item.isShown);
  const reservedPx =
    (model.shown === null ? 0 : NEW_TAB_PX) +
    (allPins.length > 0 && sessionTabs.length > 0 ? SEPARATOR_PX : 0) +
    (count.hasOthers ? ALL_TABS_BUTTON_PX : 0);
  const shownPins = visibleOf({
    tabs: allPins,
    visibleCount: pinFitOf({
      widthPx: stripWidth,
      pinCount: allPins.length,
      hasShownTab,
      reservedPx,
    }),
  });
  const shownPinIds = new Set(shownPins.map((item) => item.tab.id));
  const hiddenPins = allPins.filter((item) => !shownPinIds.has(item.tab.id));
  const pinCount = shownPins.length;
  const fit = tabFitOf({
    widthPx: stripWidth,
    pinCount,
    tabCount: sessionTabs.length + (model.isDrafting ? 1 : 0),
    hasShownTab,
    reservedPx,
  });
  const shownTabs = visibleOf({
    tabs: sessionTabs,
    visibleCount: fit.visibleCount - (model.isDrafting ? 1 : 0),
  });
  const shownIds = new Set(shownTabs.map((item) => item.tab.id));
  const hiddenTabs = [...hiddenPins, ...sessionTabs.filter((item) => !shownIds.has(item.tab.id))];
  const tabGroups = all
    .filter((group) => !group.isPins)
    .map((group): StripGroup => ({
      ...group,
      tabs: group.tabs.filter((item) => shownIds.has(item.tab.id)),
    }));
  const hasTabs = shownTabs.length > 0;

  const tabNode = ({ item }: TabNodeParams): ReactNode => (
    <ObjectMenuArea
      key={item.tab.id}
      target={browserTabTargetOf({ model, tab: item.tab, isPin: item.isPin })}
      anchorKey={`browser-tab:${item.tab.id}`}
    >
      <BrowserTabChip
        label={item.label}
        url={item.tab.url}
        isPin={item.isPin}
        isAsleep={item.isAsleep}
        isClosed={item.isClosed}
        turnText={item.turnText}
        isShown={item.isShown}
        fromLabel={item.fromLabel}
        onSelect={item.onSelect}
        onClose={item.onClose}
      />
    </ObjectMenuArea>
  );

  const groupNode = ({ group, hasSeparator }: GroupNodeParams): ReactNode => (
    <div
      key={group.key}
      role="group"
      aria-label={group.label ?? undefined}
      data-browser-group={group.isPins ? 'pins' : 'session'}
      className="contents"
    >
      {hasSeparator ? GROUP_DIVIDER : null}
      {group.tabs.map((item) => tabNode({ item }))}
    </div>
  );

  return (
    <div
      ref={stripRef}
      data-browser-strip={placement}
      className={cn(
        'flex h-7 min-w-0 items-center gap-0.5 text-ui',
        placement === 'head' ? 'w-full flex-1' : 'flex-[3_1_0%]',
      )}
    >
      {scope === null ? null : <span className="sr-only">{`Browser of ${scope}`}</span>}
      <nav
        aria-label="Browser tabs"
        onKeyDown={(event) => moveByArrow({ event })}
        className="flex min-w-0 items-center gap-0.5 overflow-hidden"
      >
        {pinGroups.map((group) =>
          groupNode({
            group: { ...group, tabs: group.tabs.filter((item) => shownPinIds.has(item.tab.id)) },
            hasSeparator: false,
          }),
        )}
        {tabGroups.map((group, index) =>
          groupNode({ group, hasSeparator: hasTabs && (index > 0 || pinGroups.length > 0) }),
        )}
        {model.isDrafting ? (
          <BrowserTabChip
            label="New tab"
            url=""
            isPin={false}
            isAsleep={false}
            isClosed={false}
            isShown
            onSelect={model.startDraft}
          />
        ) : null}
      </nav>
      {count.hasOthers ? (
        <BrowserAllTabsButton model={model} total={count.total} />
      ) : hiddenTabs.length > 0 ? (
        <BrowserTabOverflow tabs={hiddenTabs} />
      ) : null}
      {model.shown === null ? null : (
        <IconButton
          icon={Plus}
          label="New tab"
          shortcut="browser.newTab"
          tooltipSide="top"
          onClick={model.startDraft}
        />
      )}
    </div>
  );
};
