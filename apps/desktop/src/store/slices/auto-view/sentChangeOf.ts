import { isUserPayload } from '@goodboy/core/auto';
import type { AutoOutboxRow, AutoTree } from '@goodboy/db';
import type { AutoSentChange } from './state';

type Params = {
  readonly tree: AutoTree;
  readonly rows: ReadonlyArray<AutoOutboxRow>;
};

type OpenParams = {
  readonly tree: AutoTree;
  readonly row: AutoOutboxRow;
};

const isUnread = ({ tree, row }: OpenParams): boolean =>
  row.kind === 'user' &&
  row.generation === tree.generation &&
  (row.state === 'pending' ||
    row.state === 'claimed' ||
    (row.state === 'accepted' &&
      row.acceptedRunId !== null &&
      row.acceptedRunId === tree.activeRunId));

export const sentChangeOf = ({ tree, rows }: Params): AutoSentChange | null => {
  const changes = rows.flatMap((row): ReadonlyArray<Readonly<{ at: number } & AutoSentChange>> => {
    if (!isUnread({ tree, row }) || !isUserPayload(row.payload)) {
      return [];
    }
    const { explicitChange, waitingPlan } = row.payload.facts;
    if (explicitChange != null) {
      const { artifactId, baseRevision } = explicitChange;
      return [{ at: row.createdAt, artifactId, revision: baseRevision, isChange: true }];
    }
    if (waitingPlan == null) {
      return [];
    }
    const { artifactId, revision } = waitingPlan;
    return [{ at: row.createdAt, artifactId, revision, isChange: false }];
  });
  const latest = [...changes].sort((a, b) => b.at - a.at)[0];
  if (latest === undefined) {
    return null;
  }
  const { artifactId, revision, isChange } = latest;
  return { artifactId, revision, isChange };
};
