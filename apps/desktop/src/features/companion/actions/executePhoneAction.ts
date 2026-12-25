import type { ActionOutcome } from '../contract/actions';
import type { AppStore } from '../../../store/store';
import { beginAction, endAction, isInFlight, recordOutcome, replayOf } from './actionLedger';
import { takeRateSlot } from './actionLimits';
import { isRecordedRefusal, outcomeOf, plainRefusal } from './guardedOutcome';
import type { HandlerResult, StartPorts } from './handlerTypes';
import { mergePrChecked } from './mergePrChecked';
import { mergeTrainAction } from './mergeTrainAction';
import {
  createChatActionIdOf,
  mergePrActionIdOf,
  sendChatActionIdOf,
  startActionIdOf,
  stopTrainActionIdOf,
  trainActionIdOf,
} from './phoneActionIds';
import type { PhoneAction } from './parsePhoneAction';
import { createPhoneChat } from './createPhoneChat';
import { sendPhoneChatMessage } from './sendPhoneChatMessage';
import { startSession } from './startSession';
import { stopTrain } from './stopTrain';

type ExpectParams = {
  readonly action: PhoneAction;
};

const expectedActionIdOf = ({ action }: ExpectParams): string => {
  switch (action.kind) {
    case 'mergePr':
      return mergePrActionIdOf({ prNumber: action.prNumber, headSha: action.expectedHeadSha });
    case 'mergeTrain':
      return trainActionIdOf({ workspaceId: action.workspaceId, entries: action.entries });
    case 'stopTrain':
      return stopTrainActionIdOf({ trainId: action.trainId });
    case 'sendChatMessage':
      return sendChatActionIdOf({ chatId: action.chatId, version: action.seenVersion });
    case 'createChat':
      return createChatActionIdOf({ workspaceId: action.workspaceId });
    case 'startSession':
      return startActionIdOf({ workspaceId: action.workspaceId });
    default: {
      const unexpected: never = action;
      throw new Error(`unsupported phone action: ${String(unexpected)}`);
    }
  }
};

type RunParams = {
  readonly action: PhoneAction;
  readonly getStore: () => AppStore;
  readonly ports: StartPorts;
  readonly now: number;
};

const runHandler = ({ action, getStore, ports, now }: RunParams): Promise<HandlerResult> => {
  switch (action.kind) {
    case 'mergePr':
      return mergePrChecked({ action, getStore });
    case 'mergeTrain':
      return mergeTrainAction({ action, getStore });
    case 'stopTrain':
      return stopTrain({ action, getStore });
    case 'sendChatMessage':
      return sendPhoneChatMessage({ action, getStore });
    case 'createChat':
      return createPhoneChat({ action, getStore });
    case 'startSession':
      return startSession({ action, getStore, ports, now });
    default: {
      const unexpected: never = action;
      throw new Error(`unsupported phone action: ${String(unexpected)}`);
    }
  }
};

type ExecuteParams = {
  readonly action: PhoneAction;
  readonly getStore: () => AppStore;
  readonly ports: StartPorts;
  readonly now?: number;
};

export const executePhoneAction = async ({
  action,
  getStore,
  ports,
  now = Date.now(),
}: ExecuteParams): Promise<ActionOutcome> => {
  const replay = replayOf({ actionId: action.actionId });
  if (replay !== null) {
    return replay;
  }
  if (isInFlight({ actionId: action.actionId })) {
    return plainRefusal({
      action,
      code: 'duplicate-in-flight',
      message: 'This action is already running on your Mac.',
    });
  }
  if (expectedActionIdOf({ action }) !== action.actionId) {
    return plainRefusal({
      action,
      code: 'unknown-target',
      message: 'Your Mac did not offer this action. Refresh and try again.',
    });
  }
  if (!takeRateSlot({ kind: action.kind, now })) {
    return plainRefusal({
      action,
      code: 'rate-limited',
      message: 'Too many requests. Wait a moment and try again.',
    });
  }
  beginAction({ actionId: action.actionId });
  try {
    const outcome = outcomeOf({
      action,
      result: await runHandler({ action, getStore, ports, now }),
    });
    const isFinal =
      outcome.result === 'done' || (outcome.refusal !== null && isRecordedRefusal(outcome.refusal));
    if (isFinal) {
      recordOutcome({ outcome });
    }
    return outcome;
  } catch (error) {
    console.error(`[bridge] ${action.kind} crashed`, error);
    return outcomeOf({
      action,
      result: { kind: 'failed', error: 'The action failed on your Mac.' },
    });
  } finally {
    endAction({ actionId: action.actionId });
  }
};
