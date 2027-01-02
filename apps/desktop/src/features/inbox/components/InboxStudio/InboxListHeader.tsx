import { ISSUE_SEARCH_PLACEHOLDER } from '../../../integrations/issueCode/lookupCopy';
import type { ReactNode, RefObject } from 'react';
import { X } from '@goodboy/ui/icons';
import { Chip, ICON_SIZE, KbdPill, SearchField, SegmentedTabs } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import type { TaskGroupBy } from '../../taskGroups';
import type { TaskScope } from '../../taskListViewStorage';
import { FilterButton } from '../../../../shared/components/FilterButton';
import { TasksGroupByMenu } from './TasksGroupByMenu';

type Props = {
  readonly query: string;
  readonly onQueryChange: (value: string) => void;
  readonly searchRef: RefObject<HTMLInputElement | null>;
  readonly sessionLabel: string | null;
  readonly onClearSession: () => void;
  readonly scope: TaskScope;
  readonly onScopeChange: (scope: TaskScope) => void;
  readonly groupBy: TaskGroupBy;
  readonly onGroupBy: (groupBy: TaskGroupBy) => void;
  readonly activeFilterCount: number;
  readonly facets: ReactNode;
};

const SCOPE_OPTIONS = [
  { value: 'for-me', label: 'For you' },
  { value: 'all', label: 'All' },
] as const satisfies ReadonlyArray<{ readonly value: TaskScope; readonly label: string }>;

export const InboxListHeader = ({
  query,
  onQueryChange,
  searchRef,
  sessionLabel,
  onClearSession,
  scope,
  onScopeChange,
  groupBy,
  onGroupBy,
  activeFilterCount,
  facets,
}: Props) => (
  <>
    <SegmentedTabs
      size="xs"
      ariaLabel="Whose tasks"
      options={SCOPE_OPTIONS}
      value={scope}
      onChange={onScopeChange}
    />
    <div data-task-search="" className="flex max-w-60 min-w-0 grow-4 basis-24">
      <SearchField
        inputRef={searchRef}
        value={query}
        onChange={onQueryChange}
        onKeyDown={(event) => {
          if (event.key !== 'Escape') {
            return;
          }
          event.preventDefault();
          if (query === '') {
            event.currentTarget.blur();
            return;
          }
          onQueryChange('');
        }}
        placeholder={ISSUE_SEARCH_PLACEHOLDER}
        ariaLabel="Search tasks"
        autoComplete="off"
        hint={<KbdPill>{shortcutGlyphs('list.search')}</KbdPill>}
        className="min-w-0 flex-1"
      />
    </div>
    {sessionLabel != null ? (
      <Chip
        kind="state"
        as="button"
        tone="primary"
        emphasis="strong"
        icon={<CONCEPT_ICONS.sessions size={ICON_SIZE.row} aria-hidden className="shrink-0" />}
        label={<span className="max-w-48 truncate">{`Session: ${sessionLabel}`}</span>}
        trailing={<X size={ICON_SIZE.row} aria-hidden className="shrink-0" />}
        ariaLabel={`Clear the session filter: ${sessionLabel}`}
        onClick={onClearSession}
      />
    ) : null}
    <div data-task-view-controls="" className="flex shrink-0 grow items-center justify-end gap-2">
      <FilterButton
        popoverLabel="Task filters"
        activeCount={activeFilterCount}
        facets={facets}
        popoverHeight={520}
      />
      <TasksGroupByMenu groupBy={groupBy} onGroupBy={onGroupBy} />
    </div>
  </>
);
