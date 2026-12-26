import type { AutoArtifactLedgerRow } from '@goodboy/db';
import type { AutoTreeView } from '../../../store/slices/auto-view/state';
import { planAuthorOf } from './planAuthorOf';

type Params = {
  readonly view: AutoTreeView;
  readonly row: AutoArtifactLedgerRow;
  readonly revision?: number;
};

export const planAskedAtOf = ({ view, row, revision = row.revision }: Params): number =>
  planAuthorOf({ view, row, revision })?.settledAt ??
  (revision === row.revision ? row.updatedAt : row.artifact.createdAt);
