import type { NotificationAction } from '@goodboy/db';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { registerActionRetry, type ActionRetry } from './actionRetries';
import { ERROR_CLAUSE_TEXT, type ErrorRecovery } from './errorRecovery';
import { isErrorRepeatAllowed } from './errorRepeatLimit';
import { notificationKeyOf } from './notificationKeyOf';
import { stopFolderWriter } from '../folder-writes/stopFolderWriter';
import { stopWriterLabel } from '../folder-writes/stopWriterLabel';
import { writerInError } from '../folder-writes/writerInError';
import type { GetFn } from './types';

const REPORT_ERROR_BODY_LIMIT = 600;

export type ReportErrorParams = {
  title: string;
  error: unknown;
  severity?: 'error' | 'warning';
  sessionId?: SessionId;
  workspaceId?: WorkspaceId;
  recovery: ErrorRecovery;
  coalesceKey?: string;
  retry?: ActionRetry;
  retryLabel?: string;
  stays?: string;
  isRepeating?: boolean;
  isRead?: boolean;
  onStored?: () => void;
};

type TruncateParams = {
  readonly text: string;
};

const truncateBody = ({ text }: TruncateParams): string =>
  text.length > REPORT_ERROR_BODY_LIMIT ? `${text.slice(0, REPORT_ERROR_BODY_LIMIT - 1)}…` : text;

type BodyParams = {
  readonly text: string;
  readonly recovery: ErrorRecovery;
  readonly stays: string | undefined;
};

const errorBodyOf = ({ text, recovery, stays }: BodyParams): string | null => {
  const cause = text === '' ? '' : truncateBody({ text });
  const clause = stays ?? (recovery.clause === undefined ? '' : ERROR_CLAUSE_TEXT[recovery.clause]);
  const body = [cause, clause].filter((part) => part !== '').join('\n');
  return body === '' ? null : body;
};

type FactoryParams = {
  readonly get: GetFn;
};

export const reportError = ({ get }: FactoryParams) => {
  return async ({
    title,
    error,
    severity = 'error',
    recovery,
    retry: ownRetry,
    retryLabel: ownLabel,
    stays,
    coalesceKey,
    isRepeating,
    isRead,
    onStored,
    ...target
  }: ReportErrorParams) => {
    if (
      isRepeating === true &&
      !isErrorRepeatAllowed({
        key: notificationKeyOf({ kind: 'error', severity, title, ...target }),
      })
    ) {
      return;
    }
    const writer = ownRetry === undefined ? writerInError({ error }) : null;
    const retry = writer === null ? ownRetry : () => stopFolderWriter({ get, writer });
    const retryLabel = writer === null ? ownLabel : stopWriterLabel({ writer });
    const key =
      coalesceKey ??
      (retry === undefined
        ? undefined
        : notificationKeyOf({ kind: 'error', severity, title, ...target }));
    const text = formatError(error).trim();
    const action: NotificationAction | undefined =
      retry === undefined
        ? recovery.action
        : {
            kind: 'retry-action',
            retryId: registerActionRetry({
              retry,
              ...(key === undefined ? {} : { retryId: key }),
            }),
            ...(retryLabel === undefined ? {} : { label: retryLabel }),
          };
    await get().emitNotification({
      kind: 'error',
      severity,
      title,
      body: errorBodyOf({ text, recovery, stays }),
      ...(action !== undefined && { action }),
      ...(key === undefined ? {} : { coalesceKey: key }),
      ...(isRead === undefined ? {} : { isRead }),
      ...(onStored === undefined ? {} : { onStored }),
      ...target,
    });
  };
};
