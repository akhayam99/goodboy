import { MERGE_REACH_METHODS, MERGE_REACH_VALUES } from '@goodboy/core/auto';
import type { PrMergeMethod, WorkspaceId } from '@goodboy/types';
import { Band, ChoiceCards, SegmentedTabs } from '@goodboy/ui';
import { NAMES } from '../../../../../shared/utils/names';
import { useMergeReach } from '../../../hooks/useMergeReach';
import { MERGE_REACH_COPY } from '../../../mergeReachCopy';
import { PullRequestFromRow } from '../PullRequestFromRow';
import { SettingRow } from '../SettingRow';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const LABEL = NAMES.pullRequestsAndMerging;

const METHOD_LABEL = {
  squash: 'Squash',
  merge: 'Merge commit',
  rebase: 'Rebase',
} as const satisfies Readonly<Record<PrMergeMethod, string>>;

const MERGING_OPTIONS = MERGE_REACH_VALUES.map((value) => ({
  value,
  label: MERGE_REACH_COPY[value].label,
  hint: MERGE_REACH_COPY[value].hint,
}));

const METHOD_OPTIONS = MERGE_REACH_METHODS.map((value) => ({
  value,
  label: METHOD_LABEL[value],
}));

export const MergeReachSection = ({ workspaceId }: Props) => {
  const save = useMergeReach({ workspaceId });
  const { merging, method } = save.value;

  return (
    <Band inset="content" label={LABEL} headingLevel={2} ariaLabel={LABEL}>
      <PullRequestFromRow workspaceId={workspaceId} />
      <SettingRow label="Merging" layout="stacked" save={save}>
        <ChoiceCards
          ariaLabel="Merging"
          className="sm:grid-cols-1"
          isHintWrapped
          options={MERGING_OPTIONS}
          value={merging}
          onChange={(next) => void save.save({ value: { merging: next, method } })}
        />
      </SettingRow>
      {merging === 'green' && (
        <SettingRow label="Merge method" layout="stacked">
          <SegmentedTabs
            ariaLabel="Merge method"
            size="sm"
            value={method}
            options={METHOD_OPTIONS}
            onChange={(next) => void save.save({ value: { merging, method: next } })}
          />
        </SettingRow>
      )}
    </Band>
  );
};
