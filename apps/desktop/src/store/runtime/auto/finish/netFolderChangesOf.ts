import type { FolderTurnManifest } from '../../../../features/file-versions/fileVersions';

type TurnChange = FolderTurnManifest['changes'][number];

export type NetFolderChange = Readonly<{
  path: string;
  change: TurnChange['change'];
  firstRunId: string;
  lastRunId: string;
}>;

type Params = Readonly<{
  turns: ReadonlyArray<FolderTurnManifest>;
}>;

type Edge = Readonly<{ change: TurnChange; runId: string }>;

type SpanParams = Readonly<{ first: Edge; last: Edge }>;

const netKindOf = ({ first, last }: SpanParams): TurnChange['change'] | null => {
  const wasThere = first.change.change !== 'added';
  const isThere = last.change.change !== 'deleted';
  if (!wasThere && !isThere) {
    return null;
  }
  if (!wasThere) {
    return 'added';
  }
  if (!isThere) {
    return 'deleted';
  }
  const isSame =
    first.change.beforeHash !== null && first.change.beforeHash === last.change.afterHash;
  return isSame ? null : 'modified';
};

export const netFolderChangesOf = ({ turns }: Params): ReadonlyArray<NetFolderChange> => {
  const spans = new Map<string, SpanParams>();
  const oldestFirst = [...turns].sort((left, right) => left.finishedAtMs - right.finishedAtMs);
  for (const turn of oldestFirst) {
    for (const change of turn.changes) {
      const edge = { change, runId: turn.runId };
      const known = spans.get(change.relativePath);
      spans.set(change.relativePath, { first: known?.first ?? edge, last: edge });
    }
  }
  return [...spans.entries()]
    .flatMap(([path, { first, last }]): ReadonlyArray<NetFolderChange> => {
      const change = netKindOf({ first, last });
      return change === null
        ? []
        : [{ path, change, firstRunId: first.runId, lastRunId: last.runId }];
    })
    .sort((left, right) => left.path.localeCompare(right.path));
};
