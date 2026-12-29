import type { IntegrationDraft } from '@goodboy/types';
import { claimSlackDraft, reclaimSlackDraft, settleSlackDraft } from './drafts';
import { isSlackDraftThere } from './isSlackDraftThere';
import { isSlackDraftUnsure } from './isSlackDraftUnsure';
import { isSlackRefusal } from './isSlackRefusal';
import { postSlackDraft } from './postSlackDraft';
import { slackDraftSinceOf } from './slackDraftSinceOf';
import { slackDraftTargetOf, type SlackDraftTarget } from './slackDraftTargetOf';

const POST_WINDOW_MS = 60_000;

export type SlackSendOutcome =
  | { readonly kind: 'sent' }
  | { readonly kind: 'taken' }
  | { readonly kind: 'kept'; readonly error: unknown }
  | { readonly kind: 'unknown'; readonly error: unknown };

export type SlackSendResult = {
  readonly outcome: SlackSendOutcome;
  readonly isSettled: boolean;
};

type Claim = {
  readonly claimedAt: number;
  readonly sinceTs: string;
};

type ClaimParams = {
  readonly draft: IntegrationDraft;
  readonly target: SlackDraftTarget;
  readonly body: string;
};

const claimOf = async ({ draft, target, body }: ClaimParams): Promise<Claim | null> => {
  const known = draft.target.sinceTs;
  if (isSlackDraftUnsure({ draft }) && known !== undefined) {
    const claimedAt = await reclaimSlackDraft({ draft });
    return claimedAt === null ? null : { claimedAt, sinceTs: known };
  }
  const sinceTs = await slackDraftSinceOf({ workspaceId: draft.workspaceId, target });
  const claimedAt = await claimSlackDraft({ draft, body, sinceTs });
  return claimedAt === null ? null : { claimedAt, sinceTs };
};

type AttemptParams = ClaimParams & {
  readonly claim: Claim;
  readonly isSigned: boolean;
  readonly isAgain: boolean;
};

const postAndLook = async ({
  draft,
  target,
  body,
  claim,
  isSigned,
  isAgain,
}: AttemptParams): Promise<SlackSendOutcome> => {
  const { claimedAt, sinceTs } = claim;
  if (isAgain) {
    try {
      if (await isSlackDraftThere({ draft, body, sinceTs })) {
        return { kind: 'sent' };
      }
    } catch (error: unknown) {
      return { kind: 'unknown', error };
    }
    if (Date.now() - claimedAt > POST_WINDOW_MS) {
      return { kind: 'unknown', error: new Error('looking in Slack took too long') };
    }
  }
  try {
    await postSlackDraft({ workspaceId: draft.workspaceId, target, body, isSigned });
    return { kind: 'sent' };
  } catch (error: unknown) {
    if (isSlackRefusal({ error })) {
      return { kind: isAgain ? 'unknown' : 'kept', error };
    }
    const isThere = await isSlackDraftThere({ draft, body, sinceTs }).catch((failure: unknown) => {
      console.warn('looking for a Slack reply failed', failure);
      return false;
    });
    return isThere ? { kind: 'sent' } : { kind: 'unknown', error };
  }
};

const ENDINGS = {
  sent: 'sent',
  kept: 'refused',
  unknown: 'unknown',
} as const;

type Params = {
  readonly draft: IntegrationDraft;
  readonly body: string;
  readonly isSigned: boolean;
};

export const sendSlackDraft = async ({
  draft,
  body: typed,
  isSigned,
}: Params): Promise<SlackSendResult> => {
  const target = slackDraftTargetOf({ draft });
  if (target === null) {
    const error = new Error('this draft has no place in Slack');
    return { outcome: { kind: 'kept', error }, isSettled: true };
  }
  const isAgain = isSlackDraftUnsure({ draft });
  const body = isAgain ? draft.body : typed;
  let claim: Claim | null = null;
  try {
    claim = await claimOf({ draft, target, body });
  } catch (error: unknown) {
    return { outcome: { kind: isAgain ? 'unknown' : 'kept', error }, isSettled: true };
  }
  if (claim === null) {
    return { outcome: { kind: 'taken' }, isSettled: true };
  }
  const outcome = await postAndLook({ draft, target, body, claim, isSigned, isAgain });
  if (outcome.kind === 'taken') {
    return { outcome, isSettled: true };
  }
  try {
    await settleSlackDraft({
      draftId: draft.id,
      claimedAt: claim.claimedAt,
      ending: ENDINGS[outcome.kind],
    });
    return { outcome, isSettled: true };
  } catch (error: unknown) {
    console.error('writing how a Slack draft ended failed', error);
    return { outcome, isSettled: false };
  }
};
