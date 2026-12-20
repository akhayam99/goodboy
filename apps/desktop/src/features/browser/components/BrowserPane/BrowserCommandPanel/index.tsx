import { useEffect, useLayoutEffect, useMemo } from 'react';
import {
  AnchoredLayer,
  Eyebrow,
  FLOATING_SURFACE,
  ScrollFade,
  SegmentedTabs,
  cn,
} from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';
import { isSubmitChord } from '../../../../../shared/keyboard/isSubmitChord';
import { useAppStore } from '../../../../../store';
import type { BrowserVisit } from '../../../../../store/slices/browser-visits/types';
import { closeCommandTab } from '../../../closeCommandTab';
import { commandRowsOf } from '../../../commandRowsOf';
import type { CommandField } from '../../../hooks/useCommandField';
import { useBrowserPage } from '../../../hooks/useBrowserPage';
import { runCommandRow } from '../../../runCommandRow';
import { tabListRowsOf } from '../../../tabListRowsOf';
import type {
  BrowserPaneModel,
  BrowserTabListScope,
  CommandGroup,
  CommandRow,
} from '../../../types';
import { BrowserCommandRow } from './BrowserCommandRow';

type Props = {
  readonly model: BrowserPaneModel;
  readonly field: CommandField;
};

type IndexParams = {
  readonly index: number;
};

type TabIdParams = {
  readonly tabId: string;
};

type RunParams = {
  readonly row: CommandRow;
  readonly isAlternate: boolean;
};

const isElsewhere = ({ tabId }: TabIdParams): boolean =>
  useAppStore.getState().browserElsewhereTabs[tabId] === true;

const NO_VISITS: ReadonlyArray<BrowserVisit> = [];
const NO_MATCH = 'No tab or address matches';
const NO_TABS = 'No browser tabs yet';
const SCOPE_OPTIONS = [
  { value: 'session', label: 'This session' },
  { value: 'all', label: 'All' },
] as const satisfies ReadonlyArray<{ readonly value: BrowserTabListScope; readonly label: string }>;
const NO_GROUPS: ReadonlyArray<CommandGroup> = [];
const NO_SESSIONS: ReadonlyArray<SessionId> = [];

export const BrowserCommandPanel = ({ model, field }: Props) => {
  const { sessionId } = model;
  const page = useBrowserPage({ sessionId });
  const visits = useAppStore((state) => state.browserVisits[sessionId] ?? NO_VISITS);
  const { titleOf } = model;
  const isList = field.isListing && field.query.trim() === '';
  const hereCount = page.groups
    .filter((group) => group.sessionId === sessionId && !group.isPins)
    .reduce((total, group) => total + group.tabs.length, 0);
  const scope: BrowserTabListScope = field.scopeChoice ?? (hereCount > 1 ? 'session' : 'all');
  const { isAsleep, isClosed } = model;
  const typed = useMemo(
    () =>
      commandRowsOf({
        text: field.query,
        groups: page.groups,
        visits,
        sessionId,
        isElsewhere,
        titleOf,
      }),
    [field.query, page.groups, visits, sessionId, titleOf],
  );
  const listed = useMemo(
    () =>
      isList
        ? tabListRowsOf({
            groups: page.groups,
            sessionId,
            scope,
            titleOf,
            isAsleep,
            isClosed,
            isElsewhere,
          })
        : NO_GROUPS,
    [isList, page.groups, sessionId, scope, titleOf, isAsleep, isClosed],
  );
  const groups = isList ? listed : typed.groups;
  const hasNoMatch = isList ? false : typed.hasNoMatch;
  const rows = useMemo(
    (): ReadonlyArray<CommandRow> => groups.flatMap((group) => group.rows),
    [groups],
  );
  const starts = useMemo(
    () =>
      groups.map((_, index) =>
        groups.slice(0, index).reduce((sum, group) => sum + group.rows.length, 0),
      ),
    [groups],
  );
  const { setActiveId } = field;
  const highlight = Math.min(field.highlight, Math.max(rows.length - 1, 0));
  const optionId = ({ index }: IndexParams): string => `${field.listId}-${index}`;
  const activeId = rows.length === 0 ? null : optionId({ index: highlight });

  useEffect(() => {
    void useAppStore.getState().loadBrowserVisits({ sessionId });
  }, [sessionId]);

  const listedSessions = useMemo(
    () => (isList ? Array.from(new Set(page.groups.map((group) => group.sessionId))) : NO_SESSIONS),
    [isList, page.groups],
  );
  useEffect(() => {
    for (const owner of listedSessions) {
      void useAppStore.getState().loadBrowserLends({ sessionId: owner });
    }
  }, [listedSessions]);

  useEffect(() => {
    setActiveId({ id: activeId });
    if (activeId !== null) {
      document.getElementById(activeId)?.scrollIntoView?.({ block: 'nearest' });
    }
  }, [activeId, setActiveId]);

  const run = ({ row, isAlternate }: RunParams): void => {
    void runCommandRow({ row, isAlternate, model, onDone: field.close });
  };

  useLayoutEffect(() => {
    field.runRef.current = ({ isAlternate }) => {
      const row = rows[highlight];
      if (row === undefined) {
        return;
      }
      run({ row, isAlternate });
    };
    field.keysRef.current = (event) => {
      if (isSubmitChord(event)) {
        event.preventDefault();
        field.runRef.current?.({ isAlternate: true });
        return;
      }
      if (event.key === 'Delete' && event.shiftKey) {
        const row = rows[highlight];
        if (row !== undefined && row.kind === 'tab' && row.canClose) {
          event.preventDefault();
          void closeCommandTab({ row, model });
        }
        return;
      }
      if (isList && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
        event.preventDefault();
        field.setScope({ scope: event.key === 'ArrowLeft' ? 'session' : 'all' });
        return;
      }
      if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') {
        return;
      }
      event.preventDefault();
      if (rows.length === 0) {
        return;
      }
      const step = event.key === 'ArrowDown' ? 1 : -1;
      field.setHighlight({ index: (highlight + step + rows.length) % rows.length });
    };
    return () => {
      field.runRef.current = null;
      field.keysRef.current = null;
    };
  });

  if (!hasNoMatch && groups.length === 0 && !isList) {
    return null;
  }

  return (
    <AnchoredLayer side="bottom" isAnchorWidth className="flex flex-col">
      <div data-dropdown-portal="" data-browser-suggestions="" className="flex min-h-0 flex-col">
        <div className={cn(FLOATING_SURFACE, 'flex min-h-0 flex-col overflow-hidden')}>
          {isList ? (
            <div
              className="flex items-center justify-end p-1"
              onMouseDown={(event) => event.preventDefault()}
            >
              <SegmentedTabs
                options={SCOPE_OPTIONS}
                value={scope}
                onChange={(value) => field.setScope({ scope: value })}
                size="xs"
                ariaLabel="Tabs to list"
              />
            </div>
          ) : null}
          {hasNoMatch || (isList && groups.length === 0) ? (
            <p role="status" className="px-3 py-2 text-meta text-muted-foreground">
              {isList ? NO_TABS : NO_MATCH}
            </p>
          ) : (
            <ScrollFade
              className="flex max-h-80 min-h-0 flex-col"
              fadeFrom="floating"
              isPageScroller={false}
            >
              <ul
                id={field.listId}
                role="listbox"
                aria-label="Suggestions"
                className="flex flex-col gap-1 p-1"
              >
                {groups.map((group, groupIndex) => {
                  const start = starts[groupIndex] ?? 0;
                  return (
                    <li key={group.key} role="presentation" className="flex flex-col gap-1">
                      <Eyebrow label={group.label} className="px-2" />
                      <ul role="group" aria-label={group.label} className="flex flex-col">
                        {group.rows.map((row, index) => (
                          <BrowserCommandRow
                            key={row.key}
                            row={row}
                            id={optionId({ index: start + index })}
                            isSelected={start + index === highlight}
                            onHover={() => field.setHighlight({ index: start + index })}
                            onRun={() => run({ row, isAlternate: false })}
                            onClose={
                              row.kind === 'tab'
                                ? () => void closeCommandTab({ row, model })
                                : undefined
                            }
                          />
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ul>
            </ScrollFade>
          )}
        </div>
      </div>
    </AnchoredLayer>
  );
};
