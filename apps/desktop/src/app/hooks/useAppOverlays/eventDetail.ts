import {
  isProviderName,
  type PlanId,
  type ProviderLifecycleAction,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
import type { ImpactScope } from '../../../features/impact/lib';
import {
  INBOX_KINDS,
  INBOX_PROVIDERS,
  type InboxKind,
  type InboxProvider,
} from '../../../features/inbox/types';
import type { SettingsStudioScope } from '../../../features/settings/settingsFocus';
import type { StudioPlace } from '../../../store';
import { isProviderId } from '@goodboy/types/helpers';

type EventValueParams = {
  readonly event: Event;
  readonly key: string;
};

export const eventValue = ({ event, key }: EventValueParams): unknown => {
  if (!(event instanceof CustomEvent)) {
    return undefined;
  }
  const detail: unknown = event.detail;
  if (typeof detail !== 'object' || detail === null) {
    return undefined;
  }
  return Reflect.get(detail, key);
};

const isSessionId = (value: unknown): value is SessionId => typeof value === 'string';

export const isPlanId = (value: unknown): value is PlanId => typeof value === 'string';

export const isWorkspaceId = (value: unknown): value is WorkspaceId => typeof value === 'string';

const isProviderLifecycleAction = (value: unknown): value is ProviderLifecycleAction =>
  value === 'install' || value === 'login' || value === 'logout' || value === 'update';

const isInboxProvider = (value: unknown): value is InboxProvider =>
  typeof value === 'string' && INBOX_PROVIDERS.some((provider) => provider === value);

const isInboxKind = (value: unknown): value is InboxKind =>
  typeof value === 'string' && INBOX_KINDS.some((kind) => kind === value);

const isSettingsScope = (value: unknown): value is SettingsStudioScope =>
  value === 'home' || value === 'app' || value === 'workspace';

const readImpactScope = (value: unknown): ImpactScope | null => {
  if (typeof value !== 'object' || value === null) {
    return null;
  }
  const kind: unknown = Reflect.get(value, 'kind');
  if (kind === 'overview' || kind === 'spend' || kind === 'agents') {
    return { kind };
  }
  if (kind === 'shipped' || kind === 'flow') {
    return { kind: 'overview' };
  }
  if (kind === 'efficiency') {
    return { kind: 'spend' };
  }
  const provider: unknown = Reflect.get(value, 'provider');
  if (kind === 'provider' && isProviderName(provider)) {
    return { kind: 'provider', provider };
  }
  const sessionId: unknown = Reflect.get(value, 'sessionId');
  if (kind === 'session' && isSessionId(sessionId)) {
    return { kind: 'session', sessionId };
  }
  return null;
};

export const eventSessionId = (event: Event): SessionId | null => {
  const sessionId = eventValue({ event, key: 'sessionId' });
  return isSessionId(sessionId) && sessionId !== '' ? sessionId : null;
};

type OverlayParams = {
  readonly event: Event;
};

const connectionsOverlayFromEvent = ({ event }: OverlayParams): StudioPlace => {
  const tool = eventValue({ event, key: 'tool' });
  const section = eventValue({ event, key: 'section' });
  const provider =
    eventValue({ event, key: 'provider' }) ?? eventValue({ event, key: 'providerId' });
  const action = eventValue({ event, key: 'action' });
  if (isProviderId(provider)) {
    return {
      kind: 'connections',
      focus: {
        kind: 'provider',
        provider,
        ...(isProviderLifecycleAction(action) && { action }),
        ...(typeof section === 'string' && { section }),
      },
    };
  }
  return {
    kind: 'connections',
    focus: isInboxProvider(tool) ? { kind: 'tool', tool } : null,
  };
};

export const settingsOverlayFromEvent = (event: Event): StudioPlace => {
  const scope = eventValue({ event, key: 'scope' });
  if (scope === 'providers' || scope === 'tools') {
    return connectionsOverlayFromEvent({ event });
  }
  const section = eventValue({ event, key: 'section' });
  const flow = eventValue({ event, key: 'flow' });
  const row = eventValue({ event, key: 'row' });
  return {
    kind: 'settings',
    focus: {
      scope: isSettingsScope(scope) ? scope : 'home',
      section: typeof section === 'string' ? section : undefined,
      flow: flow === 'copy' || flow === 'restore' ? flow : undefined,
      ...(typeof row === 'string' && { row }),
    },
  };
};

export const inboxOverlayFromEvent = (event: Event): StudioPlace => {
  const provider = eventValue({ event, key: 'provider' });
  const kind = eventValue({ event, key: 'kind' });
  const recordKey = eventValue({ event, key: 'recordKey' });
  return {
    kind: 'inbox',
    focus: {
      provider: isInboxProvider(provider) ? provider : null,
      kind: isInboxKind(kind) ? kind : null,
      recordKey: typeof recordKey === 'string' ? recordKey : null,
      sessionId: eventSessionId(event),
    },
  };
};

export const impactOverlayFromEvent = (event: Event): StudioPlace => {
  const scope = eventValue({ event, key: 'scope' });
  return { kind: 'impact', scope: readImpactScope(scope) };
};
