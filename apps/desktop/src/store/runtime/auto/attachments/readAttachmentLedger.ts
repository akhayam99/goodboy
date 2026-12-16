import { attachmentsCitedIn } from '@goodboy/core/auto';
import {
  listAutoOutbox,
  listResolvedAutoAttachments,
  type AutoDelegation,
  type AutoOutboxRow,
  type AutoTree,
  type Database,
} from '@goodboy/db';
import type { MessageAttachment } from '@goodboy/types';
import { readLeadPlan } from '../plan/readLeadPlan';
import { userImagesOf } from '../userImagesOf';

export type AttachmentLedger = Readonly<{
  candidates: ReadonlyArray<MessageAttachment>;
  resolvedIds: ReadonlySet<string>;
  plannedIds: ReadonlySet<string>;
  stepText: string | null;
}>;

type Params = {
  readonly db: Database;
  readonly tree: AutoTree;
  readonly delegation?: AutoDelegation | null;
  readonly extraRows?: ReadonlyArray<AutoOutboxRow>;
};

export const readAttachmentLedger = async ({
  db,
  tree,
  delegation = null,
  extraRows = [],
}: Params): Promise<AttachmentLedger> => {
  const accepted = await listAutoOutbox({ db, treeId: tree.id, states: ['accepted'] });
  const rows = [...accepted, ...extraRows].filter(
    (row) =>
      row.kind === 'user' &&
      row.generation === tree.generation &&
      (delegation === null || row.createdAt <= delegation.createdAt),
  );
  const candidates = userImagesOf({
    rows: [...rows].sort((left, right) => left.createdAt - right.createdAt),
  });
  const resolvedIds = await listResolvedAutoAttachments({ db, treeId: tree.id });
  const record = await readLeadPlan({ db, tree });
  if (record === null || record.approval !== 'approved') {
    return { candidates, resolvedIds, plannedIds: new Set(), stepText: null };
  }
  const stepId = delegation?.request['step'];
  const step =
    typeof stepId === 'string' && typeof delegation?.request['planRevision'] === 'number'
      ? record.plan.steps.find((candidate) => candidate.id === stepId)
      : undefined;
  const planText = [
    record.plan.approach,
    ...record.plan.steps.map((entry) => `${entry.title}\n${entry.task}`),
  ].join('\n');
  return {
    candidates,
    resolvedIds,
    plannedIds: new Set(
      attachmentsCitedIn({ candidates, text: planText }).map((attachment) => attachment.id),
    ),
    stepText: step === undefined ? null : `${step.title}\n${step.task}`,
  };
};
