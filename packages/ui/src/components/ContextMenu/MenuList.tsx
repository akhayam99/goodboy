import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react';
import { MenuConfirmView } from './MenuConfirmView';
import { MenuExpandedPanels, type Expanded } from './MenuExpandedPanels';
import { MenuRadioGroup } from './MenuRadioGroup';
import { MenuRow } from './MenuRow';
import { Skeleton } from '../Skeleton';
import { confirmingEntryOf } from './confirmingEntryOf';
import { hasSubmenu } from './hasSubmenu';
import { menuShapeOf } from './menuShapeOf';
import { nextTypeahead } from './nextTypeahead';
import {
  focusFirstMenuItem,
  isMenuNavigationKey,
  isTypeaheadKey,
  moveMenuFocus,
  typeaheadMenuFocus,
} from './menuKeys';
import type { MenuEntry, MenuItemEntry } from './menuTypes';

type Props = {
  readonly label: string;
  readonly entries: ReadonlyArray<MenuEntry>;
  readonly onClose: () => void;
  readonly isAutoFocus?: boolean;
};

type RowParams = {
  readonly entry: MenuItemEntry;
};

export const MenuList = ({ label, entries, onClose, isAutoFocus = true }: Props) => {
  const listRef = useRef<HTMLDivElement>(null);
  const [confirmKey, setConfirmKey] = useState<string | null>(null);
  const [expanded, setExpanded] = useState<Expanded | null>(null);
  const typeahead = useRef({ query: '', at: 0 });
  const rowRefs = useRef(new Map<string, HTMLButtonElement>());

  const { items, hasRules, hasIcons } = menuShapeOf({ entries });
  const confirming = confirmingEntryOf({ items, key: confirmKey });
  const confirm = confirming?.confirm ?? null;
  const expandedEntry = items.find((entry) => entry.key === expanded?.key) ?? null;

  useLayoutEffect(() => {
    if (!isAutoFocus || listRef.current === null || confirm !== null) {
      return;
    }
    focusFirstMenuItem({ container: listRef.current });
  }, [isAutoFocus, confirm]);

  useEffect(() => {
    if (confirmKey !== null && confirming === null) {
      setConfirmKey(null);
    }
  }, [confirmKey, confirming]);

  const select = async ({
    entry,
    choice,
  }: {
    readonly entry: MenuItemEntry;
    readonly choice: string | null;
  }) => {
    if (entry.confirm != null) {
      setExpanded(null);
      setConfirmKey(entry.key);
      return;
    }
    if (entry.shouldStayOpen !== true) {
      onClose();
    }
    await entry.onSelect(choice);
  };

  const activate = (entry: MenuItemEntry) => {
    if (entry.blockedReason != null || entry.isDisabled === true) {
      return;
    }
    if (hasSubmenu({ entry })) {
      const anchor = rowRefs.current.get(entry.key);
      if (anchor !== undefined) {
        setExpanded({ key: entry.key, anchor, child: null });
      }
      return;
    }
    if (entry.confirm != null) {
      setExpanded(null);
      setConfirmKey(entry.key);
      return;
    }
    void select({ entry, choice: null });
  };

  const closeSubmenu = () => {
    const key = expanded?.key ?? null;
    setExpanded(null);
    if (key !== null) {
      rowRefs.current.get(key)?.focus();
    }
  };

  const closeChildChoices = () => {
    if (expanded === null) {
      return;
    }
    setExpanded({ ...expanded, child: null });
    expanded.child?.anchor.focus();
  };

  const onListKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const container = listRef.current;
    if (container === null) {
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      if (confirmKey !== null) {
        setConfirmKey(null);
        return;
      }
      onClose();
      return;
    }
    if (confirmKey !== null) {
      return;
    }
    if (event.key === 'Tab') {
      event.preventDefault();
      onClose();
      return;
    }
    if (isMenuNavigationKey(event.key)) {
      event.preventDefault();
      moveMenuFocus({ container, key: event.key });
      return;
    }
    if (!isTypeaheadKey(event)) {
      return;
    }
    typeahead.current = nextTypeahead({ previous: typeahead.current, key: event.key });
    if (typeaheadMenuFocus({ container, query: typeahead.current.query })) {
      event.preventDefault();
    }
  };

  const onRowKeyDown = ({
    event,
    entry,
  }: {
    readonly event: KeyboardEvent<HTMLButtonElement>;
    readonly entry: MenuItemEntry;
  }) => {
    if (event.key === 'ArrowRight' && hasSubmenu({ entry })) {
      event.preventDefault();
      activate(entry);
    }
  };

  const renderRow = ({ entry }: RowParams) => (
    <MenuRow
      key={entry.key}
      entry={entry}
      hasIcon={hasIcons}
      isExpanded={expanded?.key === entry.key}
      rowRef={(node) => {
        if (node === null) {
          rowRefs.current.delete(entry.key);
          return;
        }
        rowRefs.current.set(entry.key, node);
      }}
      onActivate={() => activate(entry)}
      onHover={() => {
        if (expanded !== null && expanded.key !== entry.key) {
          setExpanded(null);
        }
      }}
      onKeyDown={(event) => onRowKeyDown({ event, entry })}
    />
  );

  if (confirming !== null && confirm !== null) {
    return (
      <MenuConfirmView
        entry={confirming}
        confirm={confirm}
        listRef={listRef}
        onKeyDown={onListKeyDown}
        onCancel={() => setConfirmKey(null)}
        onClose={onClose}
      />
    );
  }

  return (
    <div
      ref={listRef}
      role="menu"
      aria-label={label}
      data-menu-panel
      onKeyDown={onListKeyDown}
      className="flex min-w-50 flex-col p-1"
    >
      {entries.map((entry) => {
        if (entry.kind === 'separator') {
          if (!hasRules) {
            return null;
          }
          return <div key={entry.key} role="separator" className="my-1 h-px bg-border-soft" />;
        }
        if (entry.kind === 'skeleton') {
          return (
            <div
              key={entry.key}
              role="presentation"
              aria-hidden
              className="flex items-center px-2 py-2"
            >
              <Skeleton className="h-5 w-28" />
            </div>
          );
        }
        if (entry.kind === 'header') {
          return (
            <div
              key={entry.key}
              role="presentation"
              className="truncate px-2 pt-2 pb-0.5 text-meta text-faint-foreground"
            >
              {entry.label}
            </div>
          );
        }
        if (entry.kind === 'radio') {
          return (
            <MenuRadioGroup
              key={entry.key}
              entry={entry}
              onChoose={(choice) => {
                if (entry.shouldStayOpen !== true) {
                  onClose();
                }
                void entry.onSelect(choice);
              }}
            />
          );
        }
        if (entry.kind === 'group') {
          return (
            <div key={entry.key} role="group" aria-label={entry.label} className="flex flex-col">
              <div
                role="presentation"
                className="truncate px-2 pt-2 pb-0.5 text-meta text-faint-foreground"
              >
                {entry.label}
              </div>
              {entry.items.map((item) => renderRow({ entry: item }))}
            </div>
          );
        }
        return renderRow({ entry });
      })}
      {expanded !== null && expandedEntry !== null ? (
        <MenuExpandedPanels
          expanded={expanded}
          entry={expandedEntry}
          onSelect={(params) => void select(params)}
          onOpenChild={(child) => setExpanded({ ...expanded, child })}
          onCloseChild={closeChildChoices}
          onBack={closeSubmenu}
          onClose={onClose}
        />
      ) : null}
    </div>
  );
};
