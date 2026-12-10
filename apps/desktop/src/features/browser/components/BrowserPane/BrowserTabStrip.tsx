import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Plus } from '@goodboy/ui/icons';
import { IconButton, ScrollFade } from '@goodboy/ui';
import { useShallow } from 'zustand/react/shallow';
import { useAppStore } from '../../../../store';
import { useElementWidth } from '../../../../shared/hooks/useElementWidth';
import { ObjectMenuArea } from '../../../actions/ObjectMenuArea';
import type { CommandField } from '../../hooks/useCommandField';
import type { BrowserPageGroup, BrowserPaneModel } from '../../types';
import { BrowserAddressPill } from './BrowserAddressPill';
import { BrowserTabChip } from './BrowserTabChip';
import { BrowserTabGroupLabel } from './BrowserTabGroupLabel';
import { browserTabFormOf } from './browserTabFormOf';
import {
  browserStripGroupsOf,
  type BrowserStripGroups,
  type StripGroup,
  type StripTab,
} from './browserStripGroupsOf';
import { browserTabTargetOf } from './browserTabTargetOf';

type FoldedParams = {
  readonly folded: ReadonlySet<string>;
};

type Props = {
  readonly model: BrowserPaneModel;
  readonly field: CommandField;
  readonly page?: BrowserStripGroups;
  readonly isNarrow: boolean;
};

type TabNodeParams = {
  readonly item: StripTab;
};

type GroupNodeParams = {
  readonly group: StripGroup;
  readonly hasSeparator: boolean;
};

type FoldParams = {
  readonly key: string;
};

type ChipCountParams = {
  readonly groups: ReadonlyArray<StripGroup>;
  readonly folded: ReadonlySet<string>;
};

const NO_GROUPS: ReadonlyArray<BrowserPageGroup> = [];

const NO_FOLDED: ReadonlySet<string> = new Set();

const chipCountOf = ({ groups, folded }: ChipCountParams): number =>
  groups.reduce(
    (total, group) =>
      folded.has(group.key) ? total : total + group.tabs.filter((item) => !item.isShown).length,
    0,
  );

const GROUP_DIVIDER = (
  <span role="separator" aria-orientation="vertical" className="h-4 w-px shrink-0 bg-border-soft" />
);

export const BrowserTabStrip = ({ model, field, page, isNarrow }: Props) => {
  const [paneFolded, setPaneFolded] = useState<ReadonlySet<string>>(() => new Set());
  const folded = page?.folded ?? paneFolded;
  const setFolded = ({ folded: next }: FoldedParams): void => {
    if (page === undefined) {
      setPaneFolded(next);
      return;
    }
    page.onFoldedChange({ folded: next });
  };
  const viewport = useRef<HTMLDivElement | null>(null);
  const { ref: stripRef, width: stripWidth } = useElementWidth();
  const pageGroups = page?.groups ?? NO_GROUPS;
  const bindings = useAppStore(
    useShallow((state) => pageGroups.map((group) => state.browserLiveTabs[group.sessionId])),
  );
  const shownId = model.shown?.tab.id ?? null;
  const all = browserStripGroupsOf({ model, page, bindings });
  const pinGroups = all.filter((group) => group.isPins);
  const tabGroups = all.filter((group) => !group.isPins);
  const isPaged = page !== undefined;
  const hasTabs = tabGroups.some((group) => isPaged || group.tabs.length > 0);
  const separatorCount = hasTabs
    ? tabGroups.filter((_, index) => index > 0 || pinGroups.length > 0).length
    : 0;
  const labelCount = isPaged ? tabGroups.filter((group) => group.label !== null).length : 0;
  const form = browserTabFormOf({
    widthPx: stripWidth,
    pinCount: chipCountOf({ groups: pinGroups, folded: NO_FOLDED }),
    tabCount: chipCountOf({ groups: tabGroups, folded }),
    groupCount: separatorCount + labelCount,
    isFieldShown: field.isFieldShown,
  });

  useEffect(() => {
    const target = field.isFieldShown
      ? field.fieldRef.current
      : viewport.current?.querySelector('[data-browser-tab="active"]');
    target?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [shownId, field.isFieldShown, field.fieldRef]);

  const toggle = ({ key }: FoldParams): void => {
    const next = new Set(folded);
    if (next.has(key)) {
      next.delete(key);
      setFolded({ folded: next });
      return;
    }
    next.add(key);
    setFolded({ folded: next });
  };

  const tabNode = ({ item }: TabNodeParams): ReactNode => {
    return (
      <ObjectMenuArea
        key={item.tab.id}
        target={browserTabTargetOf({ model, tab: item.tab })}
        anchorKey={`browser-tab:${item.tab.id}`}
      >
        {item.isShown ? (
          <BrowserAddressPill
            model={model}
            field={field}
            isNarrow={isNarrow}
            onClose={item.onClose}
          />
        ) : (
          <BrowserTabChip
            label={item.label}
            form={form}
            url={item.tab.url}
            isPin={item.isPin}
            isAsleep={item.isAsleep}
            onSelect={item.onSelect}
          />
        )}
      </ObjectMenuArea>
    );
  };

  const groupNode = ({ group, hasSeparator }: GroupNodeParams): ReactNode => {
    const isFolded = folded.has(group.key);
    const canFold = isPaged && !group.isPins && group.label !== null;
    const shownTabs = isFolded ? group.tabs.filter((item) => item.isShown) : group.tabs;
    return (
      <div
        key={group.key}
        role="group"
        aria-label={group.label ?? undefined}
        data-browser-group={group.isPins ? 'pins' : 'session'}
        className="contents"
      >
        {hasSeparator ? GROUP_DIVIDER : null}
        {canFold && group.label !== null ? (
          <BrowserTabGroupLabel
            label={group.label}
            count={group.tabs.length}
            isFolded={isFolded}
            onToggle={() => toggle({ key: group.key })}
          />
        ) : null}
        {shownTabs.map((item) => tabNode({ item }))}
      </div>
    );
  };

  return (
    <div className="flex h-full min-w-0 flex-1 items-center gap-0.5">
      <div ref={stripRef} data-browser-strip={form} className="h-full min-w-0 flex-1">
        <ScrollFade
          orientation="horizontal"
          viewportRef={viewport}
          className="h-full w-full"
          viewportClassName="flex items-center gap-0.5"
        >
          <nav aria-label="Browser tabs" className="contents">
            {pinGroups.map((group) => groupNode({ group, hasSeparator: false }))}
            {tabGroups.map((group, index) =>
              groupNode({
                group,
                hasSeparator: hasTabs && (index > 0 || pinGroups.length > 0),
              }),
            )}
            {model.shown === null ? <BrowserAddressPill model={model} field={field} /> : null}
          </nav>
        </ScrollFade>
      </div>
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
