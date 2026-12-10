import type { WorkspaceId } from '@goodboy/types';
import type { InboxProvider } from '../../../features/inbox/types';
import type { NewTaskRow } from '../../../features/inbox/newTaskRow';
import { arrivedKeysOf, noteFirstSeen } from '../../../features/inbox/taskArrivals';
import { readTaskArrivals, writeTaskArrivals } from '../../../features/inbox/taskArrivalsStorage';
import type { SliceDeps } from '../../slice-types';

type NotedRecord = {
  readonly key: string;
  readonly isForMe: boolean;
  readonly row: NewTaskRow;
};

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly isLoading: boolean;
  readonly failed: ReadonlyArray<InboxProvider>;
  readonly records: ReadonlyArray<NotedRecord>;
};

type SameKeysParams = {
  readonly left: ReadonlyArray<string>;
  readonly right: ReadonlyArray<string>;
};

type SameRowsParams = {
  readonly left: ReadonlyArray<NewTaskRow>;
  readonly right: ReadonlyArray<NewTaskRow>;
};

const sameKeys = ({ left, right }: SameKeysParams): boolean =>
  left.length === right.length && left.every((key, index) => key === right[index]);

const sameRows = ({ left, right }: SameRowsParams): boolean =>
  left.length === right.length &&
  left.every((row, index) => {
    const other = right[index];
    return (
      other !== undefined &&
      row.key === other.key &&
      row.title === other.title &&
      row.identifier === other.identifier &&
      row.context === other.context &&
      row.isError === other.isError &&
      row.isOpenable === other.isOpenable
    );
  });

export const noteTaskRecords = ({ set, get }: SliceDeps) => {
  return ({ workspaceId, isLoading, failed, records }: Params): void => {
    const state = get();
    const before = state.taskArrivals[workspaceId] ?? readTaskArrivals({ workspaceId });
    const arrivals = noteFirstSeen({
      arrivals: before,
      keys: records.map((record) => record.key),
      now: Date.now(),
    });
    const newKeys = arrivedKeysOf({
      arrivals,
      keys: records.filter((record) => record.isForMe).map((record) => record.key),
      since: arrivals.seenAt,
    });
    const rowByKey = new Map(records.map((record) => [record.key, record.row]));
    const newRows = newKeys.flatMap((key) => {
      const row = rowByKey.get(key);
      return row === undefined ? [] : [row];
    });
    const hasNewLedger = arrivals !== state.taskArrivals[workspaceId];
    const hasNewKeys = !sameKeys({ left: newKeys, right: state.taskNewKeys[workspaceId] ?? [] });
    const hasNewRows = !sameRows({ left: newRows, right: state.taskNewRows[workspaceId] ?? [] });
    const hasNewLoading = (state.taskFeedLoading[workspaceId] ?? true) !== isLoading;
    const hasNewFailed = !sameKeys({
      left: failed,
      right: state.taskFeedFailed[workspaceId] ?? [],
    });
    if (!hasNewLedger && !hasNewKeys && !hasNewRows && !hasNewLoading && !hasNewFailed) {
      return;
    }
    if (arrivals !== before) {
      writeTaskArrivals({ workspaceId, arrivals });
    }
    set((current) => ({
      taskArrivals: { ...current.taskArrivals, [workspaceId]: arrivals },
      taskNewKeys: { ...current.taskNewKeys, [workspaceId]: newKeys },
      taskFeedLoading: { ...current.taskFeedLoading, [workspaceId]: isLoading },
      taskFeedFailed: { ...current.taskFeedFailed, [workspaceId]: failed },
      taskNewRows: { ...current.taskNewRows, [workspaceId]: newRows },
    }));
  };
};
