import {
  brandId,
  isEffortLevel,
  type AgentId,
  type AutoDelegationId,
  type AutoTreeId,
  type MessageAttachment,
  type ModelSelection,
  type MountId,
  type MountTargetSnapshot,
  type SessionId,
  type TurnProviderOverride,
} from '@goodboy/types';
import { isRecord } from '@goodboy/types/helpers';
import { providerIdOf } from '../../../shared/utils/providerIdOf';
import type { SendTurnInput } from '../turn/types';
import type { LimitStop } from './state';
import { LIMIT_STOP_PAYLOAD_VERSION } from './writeLimitStopPayload';

type ValueParams = {
  readonly value: unknown;
};

type Origin = NonNullable<SendTurnInput['origin']>;

type Retry = NonNullable<SendTurnInput['retry']>;

type AutoChild = NonNullable<LimitStop['autoChild']>;

const ORIGINS: ReadonlyArray<Origin> = ['operator', 'workflow', 'mount-continuation', 'delegation'];

class UnreadablePayload extends Error {}

const storedTextOf = ({ value }: ValueParams): string => {
  if (typeof value !== 'string' || value === '') {
    throw new UnreadablePayload('a text is missing');
  }
  return value;
};

const contentOf = ({ value }: ValueParams): string => {
  if (typeof value !== 'string') {
    throw new UnreadablePayload('the message is missing');
  }
  return value;
};

const storedPartOf = ({ value }: ValueParams): Readonly<Record<string, unknown>> => {
  if (!isRecord(value)) {
    throw new UnreadablePayload('a part is missing');
  }
  return value;
};

const providerOf = ({ value }: ValueParams) => {
  const provider = providerIdOf({ value: storedTextOf({ value }) });
  if (provider === null) {
    throw new UnreadablePayload('the provider is unknown');
  }
  return provider;
};

const storedOriginOf = ({ value }: ValueParams): Origin => {
  const origin = ORIGINS.find((candidate) => candidate === value);
  if (origin === undefined) {
    throw new UnreadablePayload('the origin is unknown');
  }
  return origin;
};

const selectionOf = ({ value }: ValueParams): ModelSelection => {
  const record = storedPartOf({ value });
  const toggles = isRecord(record.toggles) ? record.toggles : null;
  return {
    key: storedTextOf({ value: record.key }),
    ...(typeof record.effort === 'string' &&
      isEffortLevel(record.effort) && { effort: record.effort }),
    ...(typeof record.variant === 'string' && { variant: record.variant }),
    ...(toggles !== null && {
      toggles: {
        ...(typeof toggles.thinking === 'boolean' && { thinking: toggles.thinking }),
        ...(typeof toggles.fast === 'boolean' && { fast: toggles.fast }),
      },
    }),
  };
};

const overrideOf = ({ value }: ValueParams): TurnProviderOverride => {
  const record = storedPartOf({ value });
  return {
    providerId: providerOf({ value: record.providerId }),
    ...(typeof record.model === 'string' && { model: record.model }),
    ...(record.selection !== undefined && { selection: selectionOf({ value: record.selection }) }),
    ...(typeof record.explicit === 'boolean' && { explicit: record.explicit }),
  };
};

const mountTargetOf = ({ value }: ValueParams): MountTargetSnapshot => {
  const record = storedPartOf({ value });
  if (typeof record.mountRevision !== 'number') {
    throw new UnreadablePayload('the branch revision is missing');
  }
  return {
    mountId: brandId<MountId>({ value: storedTextOf({ value: record.mountId }) }),
    mountRevision: record.mountRevision,
    worktreePath: storedTextOf({ value: record.worktreePath }),
  };
};

const attachmentOf = ({ value }: ValueParams): MessageAttachment => {
  const record = storedPartOf({ value });
  return {
    id: storedTextOf({ value: record.id }),
    kind: record.kind === 'image' ? 'image' : 'file',
    fileName: storedTextOf({ value: record.fileName }),
    mimeType: typeof record.mimeType === 'string' ? record.mimeType : '',
    relPath: storedTextOf({ value: record.relPath }),
    ...(typeof record.dir === 'string' && { dir: record.dir }),
  };
};

const retryOf = ({ value }: ValueParams): Retry => {
  const record = storedPartOf({ value });
  const refs = Array.isArray(record.attachmentRefs) ? record.attachmentRefs : [];
  return {
    attempt: 0,
    provider: providerOf({ value: record.provider }),
    model: storedTextOf({ value: record.model }),
    attachmentRefs: refs.map((ref: unknown) => attachmentOf({ value: ref })),
    ...(record.isSessionLost === true && { isSessionLost: true }),
  };
};

const autoChildOf = ({ value }: ValueParams): AutoChild => {
  const record = storedPartOf({ value });
  return {
    delegationId: brandId<AutoDelegationId>({
      value: storedTextOf({ value: record.delegationId }),
    }),
    treeId: brandId<AutoTreeId>({ value: storedTextOf({ value: record.treeId }) }),
  };
};

type Params = {
  readonly payload: string;
};

type LimitStopPayload = Pick<LimitStop, 'input' | 'autoChild'>;

const parsedPayloadOf = ({ payload }: Params): LimitStopPayload => {
  const record = storedPartOf({ value: JSON.parse(payload) });
  if (record.v !== LIMIT_STOP_PAYLOAD_VERSION) {
    throw new UnreadablePayload('the version is unknown');
  }
  const input = storedPartOf({ value: record.input });
  return {
    input: {
      sessionId: brandId<SessionId>({ value: storedTextOf({ value: input.sessionId }) }),
      agentId: brandId<AgentId>({ value: storedTextOf({ value: input.agentId }) }),
      content: contentOf({ value: input.content }),
      ...(input.ownText !== undefined && { ownText: contentOf({ value: input.ownText }) }),
      ...(input.confinedRole !== undefined && {
        confinedRole: storedTextOf({ value: input.confinedRole }),
      }),
      ...(input.origin !== undefined && { origin: storedOriginOf({ value: input.origin }) }),
      ...(input.override !== undefined && { override: overrideOf({ value: input.override }) }),
      ...(input.mountTarget !== undefined && {
        mountTarget: mountTargetOf({ value: input.mountTarget }),
      }),
      retry: retryOf({ value: input.retry }),
    },
    ...(record.autoChild !== null && { autoChild: autoChildOf({ value: record.autoChild }) }),
  };
};

export const readLimitStopPayload = ({ payload }: Params): LimitStopPayload | null => {
  try {
    return parsedPayloadOf({ payload });
  } catch (error) {
    console.warn('a stored continue could not be read', error);
    return null;
  }
};
