import { attachmentsForChildOf, type AttachmentSelection } from '@goodboy/core/auto';
import type { AutoDelegation, AutoTree, Database } from '@goodboy/db';
import { readAttachmentLedger } from './readAttachmentLedger';

type Params = {
  readonly db: Database;
  readonly tree: AutoTree;
  readonly delegation: AutoDelegation;
};

type NamesParams = {
  readonly request: Readonly<Record<string, unknown>>;
};

const attachmentNamesOf = ({ request }: NamesParams): ReadonlyArray<string> | null => {
  const names = request['attachments'];
  return Array.isArray(names)
    ? names.filter((name): name is string => typeof name === 'string')
    : null;
};

export const childAttachmentsOf = async ({
  db,
  tree,
  delegation,
}: Params): Promise<AttachmentSelection> => {
  const ledger = await readAttachmentLedger({ db, tree, delegation });
  return attachmentsForChildOf({
    candidates: ledger.candidates,
    resolvedIds: ledger.resolvedIds,
    plannedIds: ledger.plannedIds,
    names: attachmentNamesOf({ request: delegation.request }),
    stepText: ledger.stepText,
  });
};
