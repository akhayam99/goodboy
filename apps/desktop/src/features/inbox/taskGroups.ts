import { integrationLabel } from '../../shared/utils/integrationLabel';
import { isForMeRecord } from './isForMeRecord';
import { orderInboxRecords } from './orderInboxRecords';
import type { InboxProvider, InboxRecord, InboxState } from './types';
import { NAMES } from '../../shared/utils/names';

export type TaskGroupBy = 'people' | 'source' | 'status' | 'project' | 'none';

export const TASK_GROUP_BYS: ReadonlyArray<TaskGroupBy> = [
  'people',
  'source',
  'status',
  'project',
  'none',
];

export const TASK_GROUP_BY_LABEL = {
  people: 'People',
  source: 'Source',
  status: 'Status',
  project: NAMES.project,
  none: 'None',
} satisfies Record<TaskGroupBy, string>;

export type TaskGroup = {
  readonly key: string;
  readonly label: string;
  readonly name: string;
  readonly provider: InboxProvider | null;
  readonly records: ReadonlyArray<InboxRecord>;
};

type Params = {
  readonly records: ReadonlyArray<InboxRecord>;
  readonly groupBy: TaskGroupBy;
  readonly projectNames: Readonly<Record<string, string>>;
};

type Bucket = {
  readonly key: string;
  readonly label: string;
  readonly name: string;
  readonly provider: InboxProvider | null;
  readonly rank: number;
};

const STATE_RANK = {
  alert: 0,
  active: 1,
  open: 2,
  done: 3,
} satisfies Record<InboxState, number>;

const NO_PROJECT_KEY = 'project:none';

type PlainParams = {
  readonly key: string;
  readonly label: string;
  readonly rank: number;
};

const plainBucket = ({ key, label, rank }: PlainParams): Bucket => ({
  key,
  label,
  name: label,
  provider: null,
  rank,
});

type BucketParams = {
  readonly record: InboxRecord;
  readonly groupBy: TaskGroupBy;
  readonly projectNames: Readonly<Record<string, string>>;
};

const bucketOf = ({ record, groupBy, projectNames }: BucketParams): Bucket => {
  switch (groupBy) {
    case 'people':
      return isForMeRecord({ record, isStarred: false })
        ? plainBucket({ key: 'people:you', label: 'For you', rank: 0 })
        : plainBucket({ key: 'people:others', label: 'Others in your projects', rank: 1 });
    case 'source':
      return plainBucket({
        key: `source:${record.provider}`,
        label: integrationLabel({ provider: record.provider }),
        rank: 0,
      });
    case 'status':
      return {
        key: `status:${record.provider}:${record.stateLabel}`,
        label: record.stateLabel,
        name: `${integrationLabel({ provider: record.provider })}, ${record.stateLabel}`,
        provider: record.provider,
        rank: STATE_RANK[record.state],
      };
    case 'project': {
      const projectId = (record.projectIds ?? []).find((id) => projectNames[id] !== undefined);
      if (projectId === undefined) {
        return plainBucket({ key: NO_PROJECT_KEY, label: NAMES.noProject, rank: 1 });
      }
      return plainBucket({
        key: `project:${projectId}`,
        label: projectNames[projectId] ?? '',
        rank: 0,
      });
    }
    case 'none':
      return plainBucket({ key: 'none', label: 'All tasks', rank: 0 });
    default: {
      const exhaustive: never = groupBy;
      return exhaustive;
    }
  }
};

export const taskGroupsOf = ({
  records,
  groupBy,
  projectNames,
}: Params): ReadonlyArray<TaskGroup> => {
  const buckets = new Map<string, { readonly bucket: Bucket; readonly records: InboxRecord[] }>();
  for (const record of records) {
    const bucket = bucketOf({ record, groupBy, projectNames });
    const entry = buckets.get(bucket.key);
    if (entry === undefined) {
      buckets.set(bucket.key, { bucket, records: [record] });
      continue;
    }
    entry.records.push(record);
  }
  return [...buckets.values()]
    .sort(
      (left, right) =>
        left.bucket.rank - right.bucket.rank ||
        right.records.length - left.records.length ||
        left.bucket.name.localeCompare(right.bucket.name),
    )
    .map((entry) => ({
      key: entry.bucket.key,
      label: entry.bucket.label,
      name: entry.bucket.name,
      provider: entry.bucket.provider,
      records: orderInboxRecords({ records: entry.records, isByStep: groupBy === 'people' }),
    }));
};
