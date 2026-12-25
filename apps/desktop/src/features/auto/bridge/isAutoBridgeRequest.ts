import { isUserOrigin } from '@goodboy/core/auto';
import type { AutoBridgeCall, AutoBridgeRequest } from './autoBridgeProtocol';
import { isRecord } from '@goodboy/types/helpers';

const PUBLISH_ACTS = ['confirm', 'decline', 'retry', 'put_back'] as const;

const isText = (value: unknown): value is string => typeof value === 'string' && value !== '';

const isTurn = (value: unknown): boolean =>
  isRecord(value) &&
  isText(value['agentId']) &&
  isText(value['sessionId']) &&
  isText(value['workspaceId']) &&
  typeof value['text'] === 'string' &&
  (value['images'] === undefined || Array.isArray(value['images'])) &&
  (value['permissionOnceAllows'] === undefined || Array.isArray(value['permissionOnceAllows'])) &&
  (value['deliveryId'] === undefined || isText(value['deliveryId'])) &&
  (value['focusArtifactId'] === undefined || isText(value['focusArtifactId'])) &&
  (value['origin'] === undefined || isUserOrigin({ value: value['origin'] })) &&
  (value['userText'] === undefined || typeof value['userText'] === 'string');

const isCall = (value: unknown): value is AutoBridgeCall => {
  if (!isRecord(value)) {
    return false;
  }
  const kind = value['kind'];
  if (kind === 'stop' || kind === 'retry') {
    return isText(value['treeId']);
  }
  if (kind === 'sendNow' || kind === 'withdraw') {
    return isText(value['treeId']) && isText(value['rowId']);
  }
  if (kind === 'rerunChecks') {
    return isText(value['delegationId']);
  }
  if (kind === 'publish') {
    const ids = value['delegationIds'];
    return (
      PUBLISH_ACTS.some((act) => act === value['act']) &&
      (value['isRemembered'] === undefined || typeof value['isRemembered'] === 'boolean') &&
      Array.isArray(ids) &&
      ids.length > 0 &&
      ids.every(isText)
    );
  }
  if (kind === 'userTurn') {
    return isText(value['messageId']) && isTurn(value['turn']);
  }
  if (kind === 'childTurn') {
    const turn = value['turn'];
    return (
      isRecord(turn) &&
      isText(turn['agentId']) &&
      isText(turn['sessionId']) &&
      typeof turn['text'] === 'string' &&
      (turn['from'] === 'user' || turn['from'] === 'auto-message') &&
      typeof turn['hasFiles'] === 'boolean' &&
      typeof turn['isBusy'] === 'boolean' &&
      (turn['deliveryId'] === null || isText(turn['deliveryId'])) &&
      Array.isArray(turn['permissionOnceAllows']) &&
      turn['permissionOnceAllows'].every(isText) &&
      typeof turn['isPermissionAnswer'] === 'boolean'
    );
  }
  if (kind === 'decision') {
    return (
      isText(value['delegationId']) &&
      (value['decision'] === 'confirm' || value['decision'] === 'decline') &&
      (value['hint'] === undefined || typeof value['hint'] === 'string') &&
      (value['tabId'] === undefined || isText(value['tabId'])) &&
      (value['site'] === undefined || isText(value['site']))
    );
  }
  if (kind === 'answerAsk') {
    return isText(value['askId']) && (value['answer'] === 'allow' || value['answer'] === 'decline');
  }
  return false;
};

export const isAutoBridgeRequest = (value: unknown): value is AutoBridgeRequest =>
  isRecord(value) && isText(value['id']) && isCall(value['call']);
