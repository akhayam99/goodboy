import { useEffect, useRef, type ReactNode } from 'react';
import { Plus } from '@goodboy/ui/icons';
import { IconButton, ScrollFade, tabFormOf } from '@goodboy/ui';
import { useElementWidth } from '../../../../shared/hooks/useElementWidth';
import { ObjectMenuArea } from '../../../actions/ObjectMenuArea';
import type { CommandField } from '../../hooks/useCommandField';
import type { BrowserPaneModel } from '../../types';
import { BrowserAddressPill } from './BrowserAddressPill';
import { BrowserTabChip } from './BrowserTabChip';
import { browserStripGroupsOf, type StripGroup, type StripTab } from './browserStripGroupsOf';
import { browserTabTargetOf } from './browserTabTargetOf';

type Props = {
  readonly model: BrowserPaneModel;
  readonly field: CommandField;
  readonly isNarrow: boolean;
};

type TabNodeParams = {
  readonly item: StripTab;
};

type GroupNodeParams = {
  readonly group: StripGroup;
  readonly hasSeparator: boolean;
};

type ChipCountParams = {
  readonly groups: ReadonlyArray<StripGroup>;
};

const PILL_MIN_PX = 160;
const FIELD_ROOM_PX = 288;

const chipCountOf = ({ groups }: ChipCountParams): number =>
  groups.reduce((total, group) => total + group.tabs.filter((item) => !item.isShown).length, 0);

const GROUP_DIVIDER = (
  <span role="separator" aria-orientation="vertical" className="h-4 w-px shrink-0 bg-border-soft" />
);

export const BrowserTabStrip = ({ model, field, isNarrow }: Props) => {
  const viewport = useRef<HTMLDivElement | null>(null);
  const { ref: stripRef, width: stripWidth } = useElementWidth();
  const shownId = model.shown?.tab.id ?? null;
  const all = browserStripGroupsOf({ model });
  const pinGroups = all.filter((group) => group.isPins);
  const tabGroups = all.filter((group) => !group.isPins);
  const hasTabs = tabGroups.some((group) => group.tabs.length > 0);
  const separatorCount = hasTabs
    ? tabGroups.filter((_, index) => index > 0 || pinGroups.length > 0).length
    : 0;
  const form = tabFormOf({
    widthPx: stripWidth,
    pinCount: chipCountOf({ groups: pinGroups }),
    tabCount: chipCountOf({ groups: tabGroups }),
    groupCount: separatorCount,
    reservedPx: field.isFieldShown ? FIELD_ROOM_PX : PILL_MIN_PX,
  });

  useEffect(() => {
    const target = field.isFieldShown
      ? field.fieldRef.current
      : viewport.current?.querySelector('[data-browser-tab="active"]');
    target?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }, [shownId, field.isFieldShown, field.fieldRef]);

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
            isClosed={item.isClosed}
            onSelect={item.onSelect}
          />
        )}
      </ObjectMenuArea>
    );
  };

  const groupNode = ({ group, hasSeparator }: GroupNodeParams): ReactNode => {
    return (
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
