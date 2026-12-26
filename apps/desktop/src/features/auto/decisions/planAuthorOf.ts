import type { AutoArtifactLedgerRow, AutoDelegation } from '@goodboy/db';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';

type Params = {
  readonly view: AutoTreeView;
  readonly row: AutoArtifactLedgerRow;
  readonly revision?: number;
};

export const planAuthorOf = ({
  view,
  row,
  revision = row.revision,
}: Params): AutoDelegation | null =>
  view.delegations.find((delegation) =>
    revision === 1
      ? delegation.id === row.artifact.ownerDelegationId
      : delegation.reviseOf === row.artifact.artifactId &&
        delegation.baseRevision === revision - 1 &&
        delegation.outcome === 'completed',
  ) ?? null;
