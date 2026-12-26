import { useEffect, useId, useMemo, useState, type KeyboardEvent, type ReactNode } from 'react';
import { TriangleAlert, Search } from '@goodboy/ui/icons';
import {
  Divider,
  EmptyLine,
  ICON_SIZE,
  Kbd,
  PopoverPin,
  SegmentedTabs,
  SkeletonRow,
} from '@goodboy/ui';
import type { SessionExternalTaskProvider } from '@goodboy/types';
import { IntegrationGlyph } from '../../../../shared/components/IntegrationGlyph';
import type { LaunchExternalTask } from '../../../inbox/launchSpecFor';

import { LinkWorkOptions } from './LinkWorkOptions';
import { linkOptionIdOf } from './linkOptionIdOf';
import { linkedKeyStyleOf } from './linkedKeyStyleOf';
import { LinkScopePreview } from './LinkScopePreview';
import { relationFor, type LinkChoice } from './linkScope';
import { starIdentityOfTask, starKey } from '../../../integrations/starred/starredIssueOf';
import {
  LINK_WORK_PROVIDER_LABEL,
  linkWorkView,
  type LinkedKeys,
  type LinkWorkItem,
  type LinkWorkRow,
  type LinkWorkSource,
} from './linkWorkRows';

type Props = {
  readonly query: string;
  readonly onQueryChange: (query: string) => void;
  readonly items: ReadonlyArray<LinkWorkItem>;
  readonly lookedUp: ReadonlyArray<LinkWorkItem>;
  readonly linkedKeys: LinkedKeys;
  readonly starredKeys: ReadonlySet<string>;
  readonly sources: ReadonlyArray<SessionExternalTaskProvider>;
  readonly initialSource?: SessionExternalTaskProvider;
  readonly isLoading: boolean;
  readonly isLinking: boolean;
  readonly error: string | null;
  readonly lead?: ReactNode;
  readonly leadKeys?: ReadonlyArray<string>;
  readonly isLeadFirst?: boolean;
  readonly onLink: (task: LaunchExternalTask, choice: LinkChoice) => void;
  readonly onStar: (task: LaunchExternalTask) => void;
  readonly onClose: () => void;
};

const NONE_ACTIVE = -1;

const NO_KEYS: ReadonlyArray<string> = [];

const LIST_FORMAT = new Intl.ListFormat('en', { type: 'disjunction' });

const KEY_HINTS = [
  ['↑↓', 'move'],
  ['Enter', 'link'],
  ['Esc', 'close'],
] as const;

const ALL_TRACKERS = LIST_FORMAT.format(Object.values(LINK_WORK_PROVIDER_LABEL));

const placeholderOf = ({
  sources,
}: {
  readonly sources: ReadonlyArray<SessionExternalTaskProvider>;
}): string =>
  sources.length === 0
    ? 'Paste a link to an issue'
    : `Search ${LIST_FORMAT.format(sources.map((source) => LINK_WORK_PROVIDER_LABEL[source]))} or paste a link`;

export const LinkWorkPicker = ({
  query,
  onQueryChange,
  items,
  lookedUp,
  linkedKeys,
  starredKeys,
  sources,
  initialSource,
  isLoading,
  isLinking,
  error,
  lead,
  leadKeys = NO_KEYS,
  isLeadFirst = false,
  onLink,
  onStar,
  onClose,
}: Props) => {
  const listId = useId();
  const [pickedSource, setSource] = useState<LinkWorkSource | null>(null);
  const source: LinkWorkSource =
    pickedSource ??
    (initialSource !== undefined && sources.includes(initialSource) ? initialSource : 'all');
  const isQueryEmpty = query.trim() === '';
  const restIndex = isLeadFirst && isQueryEmpty ? NONE_ACTIVE : 0;
  const [activeIndex, setActiveIndex] = useState(restIndex);
  const [isClosing, setIsClosing] = useState(true);
  const view = useMemo(
    () => linkWorkView({ query, source, items, lookedUp, linkedKeys }),
    [query, source, items, lookedUp, linkedKeys],
  );
  const rows = view.kind === 'unknownLink' ? [] : view.rows;
  const active = rows[Math.min(activeIndex, rows.length - 1)] ?? null;

  useEffect(() => {
    setActiveIndex(restIndex);
  }, [query, restIndex, source]);

  const isStarred = (row: LinkWorkRow): boolean => {
    const identity = starIdentityOfTask({ task: row.task });
    return identity !== null && starredKeys.has(starKey(identity));
  };

  const link = (row: LinkWorkRow | null): void => {
    if (row === null || isLinking || row.isLinked) {
      return;
    }
    onLink(row.task, { relation: relationFor({ isClosing }) });
  };

  const star = (row: LinkWorkRow | null): void => {
    if (row === null || isLinking) {
      return;
    }
    onStar(row.task);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>): void => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault();
        setActiveIndex((index) => (rows.length === 0 ? 0 : (index + 1) % rows.length));
        return;
      case 'ArrowUp':
        event.preventDefault();
        setActiveIndex((index) =>
          rows.length === 0 ? 0 : (Math.max(index, 0) - 1 + rows.length) % rows.length,
        );
        return;
      case 'Enter':
        event.preventDefault();
        link(active);
        return;
      default:
        return;
    }
  };

  const sourceOptions = [
    { value: 'all', label: 'All' },
    ...sources.map((provider) => ({
      value: provider,
      label: LINK_WORK_PROVIDER_LABEL[provider],
      glyph: <IntegrationGlyph provider={provider} size="xs" />,
    })),
  ];
  const sourceName = source === 'all' ? ALL_TRACKERS : LINK_WORK_PROVIDER_LABEL[source];

  return (
    <>
      <PopoverPin edge="start">
        <div className="flex items-center gap-tight px-3 py-2">
          <Search size={ICON_SIZE.control} aria-hidden className="shrink-0 text-faint-foreground" />
          <input
            autoFocus
            value={query}
            role="combobox"
            aria-label="Search work to link"
            aria-expanded
            aria-controls={listId}
            aria-activedescendant={
              active === null ? undefined : linkOptionIdOf({ listId, key: active.key })
            }
            aria-autocomplete="list"
            autoComplete="off"
            spellCheck={false}
            disabled={isLinking}
            placeholder={placeholderOf({ sources })}
            onChange={(event) => onQueryChange(event.target.value)}
            onKeyDown={onKeyDown}
            className="min-w-0 flex-1 bg-transparent text-body text-foreground outline-none placeholder:text-faint-foreground"
          />
        </div>
        {sources.length > 1 && view.kind === 'list' ? (
          <div className="flex px-2 pb-2">
            <SegmentedTabs
              size="sm"
              ariaLabel="Filter by source"
              options={sourceOptions}
              value={source}
              onChange={(next) =>
                setSource(
                  next === 'all'
                    ? 'all'
                    : (sources.find((candidate) => candidate === next) ?? 'all'),
                )
              }
            />
          </div>
        ) : null}
        <Divider />
      </PopoverPin>
      <div
        style={linkedKeyStyleOf({
          keys: [...(isQueryEmpty ? leadKeys : NO_KEYS), ...rows.map((row) => row.task.identifier)],
        })}
        className="flex flex-col gap-1 p-1"
      >
        {lead === undefined ? null : <div hidden={!isQueryEmpty}>{lead}</div>}
        {view.kind === 'unknownLink' ? (
          <p className="px-3 py-2 text-meta text-muted-foreground">
            {`Supported links: ${Object.values(LINK_WORK_PROVIDER_LABEL).join(', ')}.`}
          </p>
        ) : rows.length === 0 && isLoading ? (
          <SkeletonRow label="Loading your tasks" />
        ) : rows.length === 0 && isQueryEmpty ? (
          <EmptyLine className="justify-center px-3 py-default text-center">
            Paste a link or search
          </EmptyLine>
        ) : rows.length === 0 ? (
          <p className="flex flex-col items-center gap-0.5 px-3 py-default text-center text-meta text-muted-foreground">
            <span>{`Nothing in ${sourceName} matches.`}</span>
            <span className="text-faint-foreground">Paste a link to attach anything else.</span>
          </p>
        ) : (
          <LinkWorkOptions
            listId={listId}
            rows={rows}
            activeKey={active?.key ?? null}
            onPoint={setActiveIndex}
            onPick={(row) => link(row)}
          />
        )}
      </div>
      <PopoverPin edge="end">
        {active === null ? null : (
          <LinkScopePreview
            provider={active.task.provider}
            identifier={active.task.identifier}
            isClosing={isClosing}
            isLinking={isLinking}
            isDuplicate={active.isLinked}
            canStar={starIdentityOfTask({ task: active.task }) !== null}
            isStarred={isStarred(active)}
            onStar={() => star(active)}
            onToggleClosing={() => setIsClosing((current) => !current)}
            onLink={() => link(active)}
            onCancel={onClose}
          />
        )}
        {error !== null ? (
          <p role="alert" className="flex items-center gap-1 px-3 py-2 text-meta text-danger">
            <TriangleAlert size={ICON_SIZE.row} aria-hidden className="shrink-0" />
            {error}
          </p>
        ) : null}
        <Divider />
        <div className="flex items-center gap-default bg-muted px-3 py-2 text-meta text-faint-foreground">
          {KEY_HINTS.map(([key, word]) => (
            <span key={word} className="flex items-center gap-tight">
              <Kbd look="cap">{key}</Kbd>
              {word}
            </span>
          ))}
        </div>
      </PopoverPin>
    </>
  );
};
