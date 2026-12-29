import type { IntegrationDraft, SessionId } from '@goodboy/types';
import { loadUnsettledSlackDrafts, settleSlackDraft } from './drafts';
import { isSlackDraftThere } from './isSlackDraftThere';

const CLAIM_LIVES_MS = 120_000;

type SettledParams = {
  readonly sessionId: SessionId;
};

type Params = {
  readonly onSettled: (params: SettledParams) => void;
};

type DraftParams = {
  readonly draft: IntegrationDraft;
};

const waitForClaimEnd = async ({ draft }: DraftParams): Promise<void> => {
  const left = Date.parse(draft.updatedAt) + CLAIM_LIVES_MS - Date.now();
  if (left <= 0) {
    return;
  }
  await new Promise<void>((resolve) => {
    setTimeout(resolve, Math.min(left, CLAIM_LIVES_MS));
  });
};

const isStillUnsettled = async ({ draft }: DraftParams): Promise<boolean> =>
  (await loadUnsettledSlackDrafts()).some(
    ({ id, updatedAt }) => id === draft.id && updatedAt === draft.updatedAt,
  );

const isFoundInSlack = async ({ draft }: DraftParams): Promise<boolean> => {
  const sinceTs = draft.target.sinceTs;
  if (sinceTs === undefined) {
    return false;
  }
  try {
    return await isSlackDraftThere({ draft, body: draft.body, sinceTs });
  } catch (error: unknown) {
    console.warn('looking for a Slack reply failed', error);
    return false;
  }
};

export const checkSentSlackDrafts = async ({ onSettled }: Params): Promise<void> => {
  const drafts = await loadUnsettledSlackDrafts();
  await Promise.all(
    drafts.map(async (draft) => {
      await waitForClaimEnd({ draft });
      if (!(await isStillUnsettled({ draft }))) {
        return;
      }
      const isThere = await isFoundInSlack({ draft });
      const isSettled = await settleSlackDraft({
        draftId: draft.id,
        claimedAt: Date.parse(draft.updatedAt),
        ending: isThere ? 'sent' : 'unknown',
      });
      if (isSettled) {
        onSettled({ sessionId: draft.sessionId });
      }
    }),
  );
};
