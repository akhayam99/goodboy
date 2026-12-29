import { askReader } from '../../../shared/platform/askReader';
import { onceLimitsOf } from '../../../store/slices/permissions/onceLimitsOf';
import { READS_ONLY, onceRefusalOf } from '../../../store/slices/permissions/onceRefusalOf';
import { openPermissionAsksOf } from '../../permissions/openPermissionAsksOf';
import type { HandlerParams, HandlerResult } from './handlerTypes';
import type { DecideActionOf } from './decideAction';
import { doneResult, failedResult, refusedResult } from './handlerResults';
import { isAgentOfSession } from './targets';
import type { AppStore } from '../../../store/store';
import { tagPhoneRule } from './tagPhoneRule';
import { redeliverPermission } from './redeliverPermission';
import {
  dropUndelivered,
  saveUndelivered,
  undeliveredOf,
  type UndeliveredPermission,
} from './undeliveredPermissions';
import { phoneRequestOf } from '../projections/phoneRequestOf';
import { runFolderOf } from '../projections/runFolderOf';
import { isKeptChange } from './isKeptChange';
import { safeTextOf } from '../projections/safeTextOf';
import { permissionHashOf } from './versions';
import { sessionIdOf, agentIdOf } from './ids';

type DeliverParams = {
  readonly store: AppStore;
  readonly pending: UndeliveredPermission;
};

const NOT_WHOLE = "Look at it on your Mac. The phone can't show it exactly as it runs.";

const NOT_SAVABLE =
  "This request can't be always allowed. Allow it once, or answer it on your Mac.";

const deliverPending = async ({ store, pending }: DeliverParams): Promise<HandlerResult> => {
  try {
    await redeliverPermission({ store, pending });
  } catch (error) {
    console.error('[bridge] answerPermission redelivery failed', error);
    return failedResult({ error: "Couldn't answer the request." });
  }
  dropUndelivered({ toolUseId: pending.toolUseId });
  return doneResult();
};

export const answerPermission = async ({
  action,
  getStore,
  phoneId = null,
}: HandlerParams<DecideActionOf<'answerPermission'>>): Promise<HandlerResult> => {
  const sessionId = sessionIdOf({ value: action.sessionId });
  const agentId = agentIdOf({ value: action.agentId });
  if (!isAgentOfSession({ store: getStore(), sessionId, agentId })) {
    return refusedResult({ code: 'unknown-target', message: "This agent isn't on your Mac." });
  }
  if (getStore().transcripts[agentId] === undefined) {
    try {
      await getStore().loadAgentTranscript(sessionId, agentId, { isSelecting: false });
    } catch (error) {
      console.error('[bridge] answerPermission transcript failed', error);
      return failedResult({ error: "Couldn't read the request." });
    }
  }
  const store = getStore();
  const events = store.transcripts[agentId] ?? [];
  const ask = openPermissionAsksOf({ events, turnState: store.agentTurnState[agentId] }).find(
    (candidate) => candidate.toolUseId === action.requestId,
  );
  if (ask === undefined) {
    const isDecided = events.some(
      (event) => event.kind === 'permission_decision' && event.toolUseId === action.requestId,
    );
    const pending = undeliveredOf({ toolUseId: action.requestId });
    if (isDecided && pending !== null && pending.verdict === action.verdict) {
      return deliverPending({ store, pending });
    }
    return isDecided
      ? refusedResult({ code: 'already-decided', message: 'Decided on your Mac.' })
      : refusedResult({ code: 'unknown-target', message: "This request isn't on your Mac." });
  }
  const folder = runFolderOf({ state: store, sessionId, agentId });
  const limits = onceLimitsOf({ state: store, sessionId, agentId, runId: ask.runId });
  const hash = permissionHashOf({
    toolName: ask.toolName,
    input: ask.input,
    folder: folder?.path,
    limits,
  });
  if (hash !== action.seenInputHash) {
    return refusedResult({
      code: 'version-changed',
      message: 'The request changed while you read it.',
      changes: [{ label: ask.toolName, was: 'as you read it', now: 'a different input' }],
    });
  }
  const target = {
    sessionId,
    agentId,
    toolUseId: ask.toolUseId,
    toolName: ask.toolName,
    runId: ask.runId,
  };
  const rule = askReader().prefixRuleFor({ toolName: ask.toolName, input: ask.input });
  const isWhole = phoneRequestOf({
    toolName: ask.toolName,
    input: ask.input,
    folder,
    limits,
  }).isWhole;
  const isAllowed =
    action.verdict === 'deny' ||
    (isWhole && (await isKeptChange({ toolName: ask.toolName, input: ask.input, folder })));
  const unread = isAllowed ? null : NOT_WHOLE;
  const isStillOpen = openPermissionAsksOf({
    events: getStore().transcripts[agentId] ?? [],
    turnState: getStore().agentTurnState[agentId],
  }).some((candidate) => candidate.toolUseId === ask.toolUseId);
  if (!isStillOpen) {
    return refusedResult({ code: 'already-decided', message: 'Decided on your Mac.' });
  }
  const isRuleExact =
    askReader().commandToolOf({ toolName: ask.toolName }) === null ||
    safeTextOf({ text: rule.label, max: 160 }) === rule.label;
  const onceRefusal = onceRefusalOf({ state: store, ...target, input: ask.input });
  const refusal = {
    allow: onceRefusal ?? unread,
    allowAlways:
      onceRefusal === READS_ONLY
        ? READS_ONLY
        : rule.isSavable
          ? isRuleExact
            ? unread
            : NOT_WHOLE
          : NOT_SAVABLE,
    deny: null,
  }[action.verdict];
  if (refusal !== null) {
    return refusedResult({ code: 'not-permitted', message: refusal });
  }
  try {
    if (action.verdict === 'allow') {
      await store.allowAndContinue({ ...target, input: ask.input });
      return doneResult();
    }
    if (action.verdict === 'allowAlways') {
      const ruleId = await store.allowWithRule({
        ...target,
        scope: 'workspace',
        pattern: rule.pattern,
      });
      await tagPhoneRule({ phoneId, ruleId });
      return doneResult();
    }
    await store.denyWithReason({ ...target, reason: '' });
  } catch (error) {
    console.error('[bridge] answerPermission failed', error);
    const isRecorded = (getStore().transcripts[agentId] ?? []).some(
      (event) => event.kind === 'permission_decision' && event.toolUseId === ask.toolUseId,
    );
    if (isRecorded) {
      saveUndelivered({ pending: { ...target, input: ask.input, verdict: action.verdict } });
    }
    return failedResult({ error: "Couldn't answer the request." });
  }
  return doneResult();
};
