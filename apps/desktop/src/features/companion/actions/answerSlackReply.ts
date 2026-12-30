import { isSlackDraftUnsure } from '../../integrations/slack/isSlackDraftUnsure';
import { slackDraftTargetOf } from '../../integrations/slack/slackDraftTargetOf';
import { slackRefusalOf } from '../../integrations/slack/slackRefusalOf';
import type { HandlerParams, HandlerResult } from './handlerTypes';
import type { DecideActionOf } from './decideAction';
import { doneResult, failedResult, refusedResult } from './handlerResults';
import { slackDraftVersionOf } from './versions';
import { sessionIdOf } from './ids';

const LOOK_ON_THE_MAC = 'It may have been sent. Look at it on your Mac.';

export const answerSlackReply = async ({
  action,
  getStore,
}: HandlerParams<DecideActionOf<'answerSlackReply'>>): Promise<HandlerResult> => {
  const sessionId = sessionIdOf({ value: action.sessionId });
  const store = getStore();
  const draft = (store.sessionSlackDrafts[sessionId] ?? []).find(
    (candidate) => candidate.id === action.draftId,
  );
  if (draft === undefined) {
    return refusedResult({ code: 'already-decided', message: 'Decided on your Mac.' });
  }
  if (isSlackDraftUnsure({ draft })) {
    return refusedResult({ code: 'already-decided', message: LOOK_ON_THE_MAC });
  }
  if (slackDraftVersionOf({ draft }) !== action.seenVersion) {
    return refusedResult({
      code: 'version-changed',
      message: 'The draft changed while you read it.',
      changes: [{ label: 'Draft', was: action.text, now: draft.body }],
    });
  }
  try {
    if (action.verdict === 'discard') {
      const isDiscarded = await store.discardSessionSlackDraft({ draft });
      return isDiscarded
        ? doneResult()
        : refusedResult({ code: 'already-decided', message: 'Already answered.' });
    }
    const target = slackDraftTargetOf({ draft });
    if (target === null) {
      return refusedResult({ code: 'unknown-target', message: 'This draft has no Slack thread.' });
    }
    if (target.kind === 'reaction' && action.verb !== draft.verb) {
      return refusedResult({
        code: 'unknown-target',
        message: 'This is a reaction. Add it on your Mac.',
      });
    }
    const typed = target.kind === 'reaction' ? '' : action.text.trim();
    const outcome = await store.sendSessionSlackDraft({
      draft,
      body: typed === '' ? draft.body : typed,
    });
    if (outcome.kind === 'sent') {
      return doneResult();
    }
    if (outcome.kind === 'taken') {
      return refusedResult({ code: 'already-decided', message: 'Already answered.' });
    }
    if (outcome.kind === 'unknown') {
      return failedResult({ error: `Slack didn't answer. ${LOOK_ON_THE_MAC}` });
    }
    const act = target.kind === 'reaction' ? 'react' : 'reply';
    return failedResult({ error: slackRefusalOf({ error: outcome.error, act }).text });
  } catch (error) {
    console.error('[bridge] answerSlackReply failed', error);
    return failedResult({ error: "Couldn't answer the draft. Look at it on your Mac." });
  }
};
