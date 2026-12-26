import { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown } from '@goodboy/ui/icons';
import {
  AnchoredPopover,
  Chip,
  cn,
  ICON_SIZE,
  PopoverPin,
  SearchField,
  tintClasses,
  Tooltip,
  TruncatedText,
  useDropdown,
  FOCUS_RING,
  SelectableRow,
} from '@goodboy/ui';
import type { BranchCommit, DiffView, WorktreeStatus } from '@goodboy/types';
import { PickerSection } from '../../../../shared/components/RoutingPicker/PickerSection';
import { NAMES } from '../../../../shared/utils/names';
import { formatAdaptiveAge } from '../../../../shared/utils/time/formatAdaptiveAge';

import { useNow } from '../../../../shared/hooks/useNow';
import type { ChangesPlace } from '../../hooks/useChangesPlace';
import { branchCommitsLabel } from '../../lib/branchCommitsLabel';
import { baseWordOf } from './baseWordOf';
import { CommitListCap } from './CommitListCap';
import { diffViewSectionsOf, type PickableRow } from './diffViewSectionsOf';

type Props = {
  readonly place?: ChangesPlace;
  readonly view: DiffView;
  readonly onChange: (next: DiffView) => void;
  readonly commits: ReadonlyArray<BranchCommit>;
  readonly status: WorktreeStatus | null;
  readonly baseBranch?: string | null;
  readonly loading?: boolean;
  readonly commitTotal?: number | null;
};

type ViewLabelParams = {
  readonly view: DiffView;
  readonly commits: ReadonlyArray<BranchCommit>;
  readonly baseBranch: string | null;
};

type ViewEqualsParams = {
  readonly left: DiffView;
  readonly right: DiffView;
};

type NextFocusIndexParams = {
  readonly currentIndex: number;
  readonly direction: 1 | -1;
  readonly optionCount: number;
};

type PickRowParams = {
  readonly row: PickableRow;
};

const NO_PLACE: ChangesPlace = { project: '', branches: [] };

const SCOPE_LABEL: Record<'working' | 'unstaged' | 'staged' | 'all', string> = {
  working: 'Working tree',
  unstaged: 'Unstaged only',
  staged: 'Staged only',
  all: 'Working tree',
};

const viewLabel = ({ view, commits, baseBranch }: ViewLabelParams): string => {
  if (view.kind === 'working') {
    return SCOPE_LABEL[view.scope];
  }

  if (view.kind === 'commit') {
    const commit = commits.find((candidate) => candidate.sha === view.sha);
    if (commit != null) {
      return `Commit ${commit.shortSha}`;
    }

    return `Commit ${view.sha.slice(0, 7)}`;
  }

  return `Compared with ${baseWordOf({ baseBranch })}`;
};

const viewEquals = ({ left, right }: ViewEqualsParams): boolean => {
  if (left.kind !== right.kind) {
    return false;
  }

  if (left.kind === 'working' && right.kind === 'working') {
    return left.scope === right.scope;
  }

  if (left.kind === 'commit' && right.kind === 'commit') {
    return left.sha === right.sha;
  }

  return true;
};

const nextFocusIndex = ({ currentIndex, direction, optionCount }: NextFocusIndexParams): number => {
  if (optionCount === 0) {
    return -1;
  }

  if (currentIndex < 0) {
    return direction === 1 ? 0 : optionCount - 1;
  }

  const nextIndex = currentIndex + direction;
  return Math.max(0, Math.min(optionCount - 1, nextIndex));
};

export const DiffViewSelector = ({
  place = NO_PLACE,
  view,
  onChange,
  commits,
  status,
  baseBranch = null,
  loading,
  commitTotal = null,
}: Props) => {
  const now = useNow(30_000);
  const dropdown = useDropdown({
    expectedHeight: 440,
    expectedWidth: 440,
    width: 'w-[440px] max-w-[calc(100vw-2rem)]',
  });
  const { open, close, toggle } = dropdown;
  const [query, setQuery] = useState('');
  const [focusIndex, setFocusIndex] = useState(-1);
  const searchRef = useRef<HTMLInputElement>(null);
  const hasQuery = query.trim().length > 0;

  const sections = useMemo(
    () => diffViewSectionsOf({ commits, query, baseBranch, status, branches: place.branches }),
    [baseBranch, commits, place.branches, query, status],
  );

  const hasCommitMatch = useMemo(
    () =>
      sections.some((section) =>
        section.rows.some((row) => row.kind === 'option' && row.commit != null),
      ),
    [sections],
  );

  const options = useMemo(
    () =>
      sections.flatMap((section) =>
        section.rows.filter((row): row is PickableRow => row.kind !== 'placeholder'),
      ),
    [sections],
  );

  useEffect(() => {
    if (!open) {
      return;
    }

    setQuery('');
    setFocusIndex(-1);
    const focusTimer = window.setTimeout(() => searchRef.current?.focus(), 0);
    return () => window.clearTimeout(focusTimer);
  }, [open]);

  const pickRow = ({ row }: PickRowParams) => {
    close();
    if (row.kind === 'branch') {
      row.onSelect();
      return;
    }
    onChange(row.view);
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setFocusIndex((currentIndex) =>
        nextFocusIndex({ currentIndex, direction: 1, optionCount: options.length }),
      );
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setFocusIndex((currentIndex) =>
        nextFocusIndex({ currentIndex, direction: -1, optionCount: options.length }),
      );
      return;
    }

    if (event.key === 'Enter') {
      event.preventDefault();
      const focusedOption = options[focusIndex];
      if (focusedOption != null) {
        pickRow({ row: focusedOption });
      }
      return;
    }

    if (event.key === 'Escape') {
      event.preventDefault();
      close();
    }
  };

  const label = viewLabel({ view, commits, baseBranch });
  const countLabel =
    view.kind === 'branch'
      ? branchCommitsLabel({ listed: commits.length, total: commitTotal })
      : null;
  let optionIndex = -1;

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel="Diff view"
      className="flex flex-col bg-subtle"
      bodyClassName="max-h-[400px]"
      trigger={
        <Tooltip
          content={place.branches.length > 0 ? 'Change branch or diff view' : 'Change diff view'}
          isSuppressed={open}
          anchorClassName="min-w-0"
        >
          <button
            type="button"
            onClick={toggle}
            aria-haspopup="dialog"
            aria-expanded={open}
            className={cn(
              'inline-flex min-w-0 items-center gap-2 rounded-full px-2 py-1 text-meta text-muted-foreground hover:bg-hover hover:text-foreground',
              FOCUS_RING,
            )}
          >
            {place.project === '' ? null : (
              <span className="min-w-0 truncate text-foreground">{`${place.project} `}</span>
            )}
            <span className="shrink-0">{label}</span>
            {loading ? (
              <span className="text-faint-foreground">…</span>
            ) : countLabel === null ? null : (
              <span className="shrink-0 text-faint-foreground tabular-nums">· {countLabel}</span>
            )}
            <ChevronDown
              size={ICON_SIZE.row}
              aria-hidden
              className="shrink-0 text-faint-foreground"
            />
          </button>
        </Tooltip>
      }
    >
      <PopoverPin edge="start" className="flex p-2">
        <SearchField
          inputRef={searchRef}
          value={query}
          onChange={(next) => {
            setQuery(next);
            setFocusIndex(-1);
          }}
          onKeyDown={handleKeyDown}
          placeholder={NAMES.searchCommits}
          ariaLabel={NAMES.searchCommits}
        />
      </PopoverPin>
      <div className="flex flex-col gap-0.5 py-1" onKeyDown={handleKeyDown}>
        {sections.map((section) => (
          <PickerSection key={section.label} label={section.label} hint={section.hint}>
            <div className="flex flex-col gap-0.5 px-1">
              {section.rows.map((row) => {
                if (row.kind === 'placeholder') {
                  return (
                    <span
                      key={`${section.label}-${row.label}`}
                      className="px-2 py-1 text-meta italic text-faint-foreground"
                    >
                      {row.label}
                    </span>
                  );
                }

                optionIndex += 1;
                const currentOptionIndex = optionIndex;
                const isActive =
                  row.kind === 'branch'
                    ? row.isCurrent
                    : viewEquals({ left: view, right: row.view });
                const isFocused = currentOptionIndex === focusIndex;
                return (
                  <div
                    key={`${section.label}-${row.label}-${currentOptionIndex}`}
                    onMouseEnter={() => setFocusIndex(currentOptionIndex)}
                  >
                    <SelectableRow
                      selected={isActive}
                      isPressed={isActive}
                      onClick={() => pickRow({ row })}
                      className={cn(
                        'items-center gap-2 px-2 py-2 text-meta text-foreground',
                        isFocused && !isActive && 'bg-hover',
                      )}
                    >
                      <span
                        aria-hidden
                        className={cn(
                          'size-1.5 shrink-0 rounded-full ring-1 ring-inset',
                          isActive
                            ? cn('bg-primary-solid', tintClasses('primary').ringStrong)
                            : 'bg-transparent ring-transparent',
                        )}
                      />
                      {row.kind === 'option' && row.commit != null ? (
                        <>
                          <span className="shrink-0 font-mono text-meta text-muted-foreground">
                            {row.commit.shortSha}
                          </span>
                          <TruncatedText className="min-w-0 flex-1 truncate">
                            {row.commit.subject}
                          </TruncatedText>
                          {row.commit.pushed && (
                            <Chip
                              tone="neutral"
                              kind="state"
                              bordered={false}
                              label="pushed"
                              className="shrink-0"
                            />
                          )}
                          <span className="shrink-0 text-meta text-faint-foreground">
                            {formatAdaptiveAge({ at: row.commit.timestamp * 1000, now })}
                          </span>
                        </>
                      ) : (
                        <span className="min-w-0 flex-1 truncate">{row.label}</span>
                      )}
                    </SelectableRow>
                  </div>
                );
              })}
            </div>
          </PickerSection>
        ))}
        <CommitListCap listed={commits.length} total={commitTotal} />
        {hasQuery && !hasCommitMatch ? (
          <span className="px-4 py-1 text-meta italic text-faint-foreground">no commits match</span>
        ) : null}
      </div>
    </AnchoredPopover>
  );
};
