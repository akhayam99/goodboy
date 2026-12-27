import { useMemo } from 'react';
import { SearchField, SegmentedTabs, type SegmentedTabOption } from '@goodboy/ui';
import type { AgentId, SessionDecision } from '@goodboy/types';
import type { DecisionChangesSince } from '../../../../store/slices/contextDrawer/decisionChangesSince';
import { ClosedDecisionRow } from './ClosedDecisionRow';
import { ContextExpander } from './ContextExpander';
import { closedDecisionByline } from './decisionByline';
import { decisionMarkOf } from './decisionMarkOf';
import { isRemovedByYou } from './isRemovedByYou';
import { matchesClosedSearch } from './matchesClosedSearch';

export type ClosedFilter = 'removed' | 'replaced';

type NumberParams = {
  readonly number: number;
};

type Props = {
  readonly rows: ReadonlyArray<SessionDecision>;
  readonly changes: DecisionChangesSince;
  readonly agentNames: ReadonlyMap<AgentId, string>;
  readonly highlighted: ReadonlySet<number>;
  readonly isLocked: boolean;
  readonly isOpen: boolean;
  readonly filter: ClosedFilter;
  readonly query: string;
  readonly rowRefOf: (params: NumberParams) => (element: HTMLDivElement | null) => void;
  readonly onToggle: () => void;
  readonly onFilter: (filter: ClosedFilter) => void;
  readonly onSearch: (query: string) => void;
  readonly onJump: (params: NumberParams) => void;
  readonly onRestore: (params: NumberParams) => void;
};

export const ClosedDecisions = ({
  rows,
  changes,
  agentNames,
  highlighted,
  isLocked,
  isOpen,
  filter,
  query,
  rowRefOf,
  onToggle,
  onFilter,
  onSearch,
  onJump,
  onRestore,
}: Props) => {
  const removedCount = useMemo(() => rows.filter((row) => isRemovedByYou({ row })).length, [rows]);
  const hasBothKinds = removedCount > 0 && removedCount < rows.length;
  const shown = useMemo(
    () =>
      rows.filter(
        (row) =>
          (!hasBothKinds || isRemovedByYou({ row }) === (filter === 'removed')) &&
          matchesClosedSearch({ row, query }),
      ),
    [filter, hasBothKinds, query, rows],
  );
  const options: ReadonlyArray<SegmentedTabOption<ClosedFilter>> = [
    { value: 'removed', label: 'Withdrawn by you', badge: String(removedCount) },
    { value: 'replaced', label: 'Replaced', badge: String(rows.length - removedCount) },
  ];

  return (
    <div className="flex flex-col gap-1">
      <ContextExpander
        label={
          changes.removed.length > 0 ? 'Replaced and withdrawn, some new' : 'Replaced and withdrawn'
        }
        count={rows.length}
        isOpen={isOpen}
        onToggle={onToggle}
      />
      {isOpen ? (
        <div className="flex flex-col gap-tight">
          <div className="flex flex-wrap items-center gap-tight">
            <SearchField
              ariaLabel="Search decisions"
              placeholder="Search decisions"
              value={query}
              onChange={onSearch}
              className="min-w-40 flex-1"
            />
            {hasBothKinds ? (
              <SegmentedTabs
                size="xs"
                ariaLabel="Show"
                options={options}
                value={filter}
                onChange={onFilter}
              />
            ) : null}
          </div>
          <div className="flex flex-col gap-0.5">
            {shown.length === 0 ? (
              <p className="text-meta text-faint-foreground">{`Nothing matches "${query}"`}</p>
            ) : (
              shown.map((row) => (
                <ClosedDecisionRow
                  key={row.id}
                  number={row.number}
                  isHighlighted={highlighted.has(row.number)}
                  rowRef={rowRefOf({ number: row.number })}
                  text={row.text}
                  mark={decisionMarkOf({ row, changes })}
                  reason={row.reason}
                  byline={closedDecisionByline({ decision: row, agentNames })}
                  isLocked={isLocked}
                  onJump={(number) => onJump({ number })}
                  onRestore={
                    isRemovedByYou({ row }) ? () => onRestore({ number: row.number }) : null
                  }
                />
              ))
            )}
          </div>
        </div>
      ) : null}
    </div>
  );
};
