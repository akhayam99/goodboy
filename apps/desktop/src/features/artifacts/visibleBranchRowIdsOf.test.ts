import { describe, expect, it } from 'vitest';
import { brandId, type ArtifactId } from '@goodboy/types';
import type { ArtifactBranchGroup, ArtifactBranchView, ArtifactListRow } from './artifactListRows';
import { visibleBranchRowIdsOf } from './visibleBranchRowIdsOf';

type RowParams = {
  readonly id: string;
  readonly group: ArtifactListRow['group'];
};

const rowOf = ({ id, group }: RowParams): ArtifactListRow => ({
  id,
  target: { kind: 'artifact', artifactId: brandId<ArtifactId>({ value: id }) },
  kind: 'plan',
  title: id,
  state: null,
  group,
  at: null,
  deletedAt: null,
  partCount: 0,
  parts: [],
  runBy: null,
  isPlanRunning: false,
  isFaint: false,
});

const groupOf = ({
  key,
  rows,
}: {
  readonly key: string;
  readonly rows: ReadonlyArray<ArtifactListRow>;
}) =>
  ({
    key,
    head: { kind: 'none' },
    items: rows.map((row) => ({ row, branches: [] })),
  }) satisfies ArtifactBranchGroup;

describe('visibleBranchRowIdsOf', () => {
  const view: ArtifactBranchView = {
    groups: [
      groupOf({
        key: 'feat',
        rows: [rowOf({ id: 'live', group: 'ready' }), rowOf({ id: 'used', group: 'consumed' })],
      }),
      groupOf({ key: 'old', rows: [rowOf({ id: 'only-used', group: 'consumed' })] }),
    ],
    deleted: [],
  };

  it('leaves out the used rows of a folded group', () => {
    expect(visibleBranchRowIdsOf({ view, openGroups: new Set() })).toEqual(
      new Set(['live', 'only-used']),
    );
  });

  it('brings them back once the group is open', () => {
    expect(visibleBranchRowIdsOf({ view, openGroups: new Set(['feat']) })).toEqual(
      new Set(['live', 'used', 'only-used']),
    );
  });
});
