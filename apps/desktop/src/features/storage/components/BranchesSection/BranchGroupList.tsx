import { Band, SkeletonRow } from '@goodboy/ui';
import type { BranchTab, ClassifiedBranch } from '../../branches/classifyBranch';
import { BRANCH_TAB_EMPTY_COPY } from './BRANCH_TAB_EMPTY_COPY';
import type { BranchProjectGroup } from './BranchProjectGroup';
import { branchSelectKey } from './branchSelectKey';
import { BranchRow } from './BranchRow';

type ToggleParams = {
  readonly key: string;
  readonly isRange: boolean;
};

type DeleteParams = {
  readonly group: BranchProjectGroup;
  readonly entry: ClassifiedBranch;
};

type Props = {
  readonly groups: ReadonlyArray<BranchProjectGroup>;
  readonly tab: BranchTab;
  readonly isLoading: boolean;
  readonly isBusy: boolean;
  readonly selected: ReadonlySet<string>;
  readonly onToggle: (params: ToggleParams) => void;
  readonly onDelete: (params: DeleteParams) => Promise<void>;
};

export const BranchGroupList = ({
  groups,
  tab,
  isLoading,
  isBusy,
  selected,
  onToggle,
  onDelete,
}: Props) => (
  <Band variant="card">
    {groups.length === 0 && isLoading ? (
      <SkeletonRow label="Checking branches" />
    ) : groups.length === 0 ? (
      <p className="px-2 py-2 text-meta text-muted-foreground">{BRANCH_TAB_EMPTY_COPY[tab]}</p>
    ) : (
      <div className="flex flex-col">
        {groups.map((group) =>
          group.scan?.status === 'failed' ? (
            <p key={group.project.id} className="px-2 py-1 text-meta text-danger">
              {group.scan.message}
            </p>
          ) : (
            <ul key={group.project.id} className="flex flex-col">
              {group.entries.map((entry) => {
                const key = branchSelectKey({
                  projectId: group.project.id,
                  branch: entry.branch.name,
                });
                return (
                  <BranchRow
                    key={key}
                    entry={entry}
                    selectId={key}
                    base={group.project.baseBranch ?? 'main'}
                    projectName={group.project.name}
                    isSelected={selected.has(key)}
                    isBusy={isBusy}
                    onToggle={({ isRange }) => onToggle({ key, isRange })}
                    onDelete={() => onDelete({ group, entry })}
                  />
                );
              })}
            </ul>
          ),
        )}
      </div>
    )}
  </Band>
);
