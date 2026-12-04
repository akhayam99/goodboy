import {
  isUserPayload,
  reviewRefusalOf,
  reviewWorkOf,
  storedUserOriginOf,
  storedUserTextOf,
} from '@goodboy/core/auto';
import { listAutoDelegations, listAutoOutbox, type AutoTree } from '@goodboy/db';
import type { AgentVerbContext } from './verbContext';

const REVIEW_WORD = /\breview(?:s|ed|er|ers|ing)?\b/i;

type RefusalParams = {
  readonly ctx: AgentVerbContext;
  readonly tree: AutoTree;
  readonly isBatchWithWriter: boolean;
};

export const reviewGateRefusalOf = async ({
  ctx,
  tree,
  isBatchWithWriter,
}: RefusalParams): Promise<string | null> => {
  const rows = await listAutoDelegations({ db: ctx.db, treeId: tree.id });
  const work = reviewWorkOf({
    delegations: rows.map((row) => ({
      role: row.role,
      outcome: row.outcome,
      request: row.request,
      result: row.result,
      createdAt: row.createdAt,
      settledAt: row.settledAt,
    })),
    isBatchWithWriter,
  });
  if (work === null) {
    return null;
  }
  const lastReview = Math.max(
    0,
    ...rows.filter((row) => row.role === 'reviewer').map((row) => row.createdAt),
  );
  const outbox = await listAutoOutbox({ db: ctx.db, treeId: tree.id, kinds: ['user'] });
  const isRequested = outbox.some((row) => {
    const origin = storedUserOriginOf({ value: row.payload });
    const text = storedUserTextOf({ value: row.payload });
    return (
      row.createdAt > lastReview &&
      (origin === null || origin === 'operator') &&
      isUserPayload(row.payload) &&
      REVIEW_WORD.test(text ?? row.payload.text)
    );
  });
  return isRequested ? null : reviewRefusalOf({ work });
};
