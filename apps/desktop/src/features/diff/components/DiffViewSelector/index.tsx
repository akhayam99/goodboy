import { useMemo, useRef, useState, type KeyboardEvent } from 'react';
import {
  AnchoredPopover,
  cn,
  FOCUS_RING,
  ICON_SIZE,
  PopoverPin,
  SearchField,
  useDropdown,
} from '@goodboy/ui';
import { ChevronDown } from '@goodboy/ui/icons';
import type { BranchCommit, DiffView, WorktreeStatus } from '@goodboy/types';
import { useNow } from '../../../../shared/hooks/useNow';
import { NAMES } from '../../../../shared/utils/names';
import { AppMenuList } from '../../../actions/AppMenuList';
import type { ExploreGroup } from '../../FilesMode/exploreGroupsOf';
import { baseWordOf } from './baseWordOf';
import { compareEntriesOf } from './compareEntriesOf';

type Props = {
  readonly view: DiffView;
  readonly onChange: (next: DiffView) => void;
  readonly commits: ReadonlyArray<BranchCommit>;
  readonly status: WorktreeStatus | null;
  readonly baseBranch: string | null;
  readonly fileCount: number | null;
  readonly branches: ReadonlyArray<ExploreGroup>;
  readonly onCopyPatch: (() => void) | null;
};

type LabelParams = Pick<Props, 'view' | 'baseBranch'>;

const MENU_LABEL = 'What the changes are compared with';
const SEARCH_FROM_COMMITS = 10;
const SHORT_SHA_LENGTH = 7;

const labelOf = ({ view, baseBranch }: LabelParams): string => {
  if (view.kind === 'branch') {
    return `Against ${baseWordOf({ baseBranch })}`;
  }
  return view.kind === 'working'
    ? 'Not committed'
    : `Commit ${view.sha.slice(0, SHORT_SHA_LENGTH)}`;
};

export const DiffViewSelector = ({
  view,
  onChange,
  commits,
  status,
  baseBranch,
  fileCount,
  branches,
  onCopyPatch,
}: Props) => {
  const now = useNow(30_000);
  const [query, setQuery] = useState('');
  const bodyRef = useRef<HTMLDivElement | null>(null);
  const dropdown = useDropdown({
    expectedHeight: 400,
    expectedWidth: 320,
    width: 'w-80 max-w-[calc(100vw-2rem)]',
  });
  const hasSearch = commits.length >= SEARCH_FROM_COMMITS;
  const entries = useMemo(
    () =>
      compareEntriesOf({
        view,
        commits,
        query,
        baseBranch,
        status,
        fileCount,
        branches,
        now,
        onView: onChange,
        onCopyPatch,
      }),
    [baseBranch, branches, commits, fileCount, now, onChange, onCopyPatch, query, status, view],
  );
  const toList = (event: KeyboardEvent<HTMLInputElement>): void => {
    if (event.key !== 'ArrowDown' && event.key !== 'Enter') {
      return;
    }
    event.preventDefault();
    const first = bodyRef.current?.querySelector<HTMLElement>('[role^="menuitem"]') ?? null;
    if (event.key === 'Enter') {
      first?.click();
      return;
    }
    first?.focus();
  };
  return (
    <AnchoredPopover
      dropdown={dropdown}
      anchorClassName="min-w-0"
      trigger={
        <button
          type="button"
          onClick={() => {
            setQuery('');
            dropdown.toggle();
          }}
          aria-haspopup="menu"
          aria-expanded={dropdown.open}
          data-diff-scope=""
          className={cn(
            'inline-flex h-7 min-w-0 items-center gap-tight rounded-full px-2 text-ui text-foreground hover:bg-hover',
            FOCUS_RING,
            dropdown.open && 'bg-hover',
          )}
        >
          <span className="min-w-0 truncate">{labelOf({ view, baseBranch })}</span>
          <ChevronDown
            size={ICON_SIZE.row}
            aria-hidden
            className="shrink-0 text-faint-foreground"
          />
        </button>
      }
    >
      {hasSearch ? (
        <PopoverPin edge="start" className="flex p-2">
          <SearchField
            autoFocus
            value={query}
            onChange={setQuery}
            onKeyDown={toList}
            placeholder={NAMES.searchCommits}
            ariaLabel={NAMES.searchCommits}
          />
        </PopoverPin>
      ) : null}
      <div ref={bodyRef} className="flex flex-col">
        <AppMenuList
          label={MENU_LABEL}
          entries={entries}
          onClose={dropdown.close}
          isAutoFocus={!hasSearch}
        />
      </div>
    </AnchoredPopover>
  );
};
