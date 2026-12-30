import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { filledTextOf } from '../../../shared/utils/filledTextOf';
import { INBOX_PROVIDERS, type InboxKind } from '../../inbox/types';
import type { StudioTarget, TargetStudio } from './studioTarget';

type ValueParams = {
  readonly value: unknown;
};

const INBOX_KINDS = ['issue', 'pr', 'mr', 'error'] as const satisfies ReadonlyArray<InboxKind>;

const teamStudioOf = ({ value }: ValueParams): TargetStudio | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const channelId = 'channelId' in value ? filledTextOf({ value: value.channelId }) : null;
  const threadTs = 'threadTs' in value ? filledTextOf({ value: value.threadTs }) : null;
  return channelId === null || threadTs === null
    ? null
    : { kind: 'team', thread: { channelId, threadTs } };
};

const inboxStudioOf = ({ value }: ValueParams): TargetStudio | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const provider = 'provider' in value ? value.provider : null;
  const kind = 'kind' in value ? value.kind : null;
  const sessionId = 'sessionId' in value ? filledTextOf({ value: value.sessionId }) : null;
  return {
    kind: 'inbox',
    focus: {
      provider: INBOX_PROVIDERS.find((known) => known === provider) ?? null,
      kind: INBOX_KINDS.find((known) => known === kind) ?? null,
      recordKey: 'recordKey' in value ? filledTextOf({ value: value.recordKey }) : null,
      sessionId: sessionId === null ? null : brandId<SessionId>({ value: sessionId }),
    },
  };
};

const studioOf = ({ value }: ValueParams): TargetStudio | null => {
  if (typeof value !== 'object' || value === null || !('kind' in value)) {
    return null;
  }
  if (value.kind === 'team') {
    return teamStudioOf({ value: 'thread' in value ? value.thread : null });
  }
  return value.kind === 'inbox'
    ? inboxStudioOf({ value: 'focus' in value ? value.focus : null })
    : null;
};

export const studioTargetOf = ({ value }: ValueParams): StudioTarget | null => {
  if (typeof value !== 'object' || value === null || !('studio' in value)) {
    return null;
  }
  const workspaceId = 'workspaceId' in value ? filledTextOf({ value: value.workspaceId }) : null;
  const studio = studioOf({ value: value.studio });
  return workspaceId === null || studio === null
    ? null
    : { workspaceId: brandId<WorkspaceId>({ value: workspaceId }), studio };
};
