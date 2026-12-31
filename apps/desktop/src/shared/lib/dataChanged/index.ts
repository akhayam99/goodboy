import { emit, listen, type UnlistenFn } from '@tauri-apps/api/event';
import type { AgentId, ProjectId, SessionId, WorkspaceId } from '@goodboy/types';
import type { RepoPull } from '../../../store/slices/repo-divergence/state';
import { isTauriRuntime } from '../isTauriRuntime';

const DATA_CHANGED_EVENT = 'goodboy:data-changed';

const ORIGIN = globalThis.crypto?.randomUUID?.() ?? `window-${Math.random().toString(36).slice(2)}`;

export type WorkspaceDataKey =
  | 'auto.level'
  | 'auto.levelNotice'
  | 'overrides'
  | 'profile'
  | 'permissionDefault'
  | 'home.layout'
  | 'session.language'
  | 'calendar.span'
  | 'notes'
  | 'reach.merging'
  | 'reach.pullRequest';

export type SessionFactKind = 'open-question' | 'slack-draft' | 'agent-seen' | 'run-state';

type DataChange =
  | {
      readonly kind: 'setting';
      readonly key: string;
      readonly sessionId?: undefined;
      readonly agentId?: undefined;
      readonly workspaceId?: undefined;
      readonly projectId?: undefined;
      readonly pull?: undefined;
    }
  | {
      readonly kind: 'agent-turn' | 'browser-step';
      readonly key?: undefined;
      readonly sessionId: SessionId;
      readonly agentId: AgentId;
      readonly workspaceId?: undefined;
      readonly projectId?: undefined;
      readonly pull?: undefined;
    }
  | {
      readonly kind: 'workspace';
      readonly key: WorkspaceDataKey;
      readonly sessionId?: undefined;
      readonly agentId?: undefined;
      readonly workspaceId: WorkspaceId;
      readonly projectId?: undefined;
      readonly pull?: undefined;
    }
  | {
      readonly kind: SessionFactKind;
      readonly key?: undefined;
      readonly sessionId: SessionId;
      readonly agentId?: undefined;
      readonly workspaceId?: undefined;
      readonly projectId?: undefined;
      readonly pull?: undefined;
    }
  | {
      readonly kind: 'team';
      readonly key?: undefined;
      readonly sessionId?: undefined;
      readonly agentId?: undefined;
      readonly workspaceId?: undefined;
      readonly projectId?: undefined;
      readonly pull?: undefined;
    }
  | {
      readonly kind: 'repo-pull';
      readonly key?: undefined;
      readonly sessionId?: undefined;
      readonly agentId?: undefined;
      readonly workspaceId?: undefined;
      readonly projectId: ProjectId;
      readonly pull: RepoPull | null;
    };

type Announcement = DataChange & {
  readonly origin: string;
};

type AnnounceParams = {
  readonly change: DataChange;
};

type ListenParams = {
  readonly onChange: (change: DataChange) => void;
};

export const announceDataChanged = ({ change }: AnnounceParams): Promise<void> => {
  if (!isTauriRuntime()) {
    return Promise.resolve();
  }
  const announcement: Announcement = { ...change, origin: ORIGIN };
  return emit(DATA_CHANGED_EVENT, announcement);
};

export const listenDataChanged = async ({ onChange }: ListenParams): Promise<UnlistenFn> => {
  if (!isTauriRuntime()) {
    return () => undefined;
  }
  return listen<Announcement>(DATA_CHANGED_EVENT, (event) => {
    const { origin, ...change } = event.payload;
    if (origin === ORIGIN) {
      return;
    }
    onChange(change);
  });
};
