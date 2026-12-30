import { emit, listen, type UnlistenFn } from '@tauri-apps/api/event';
import { isTauriRuntime } from './isTauriRuntime';

const PENDING_TTL_MS = 30_000;

export type WindowTarget = {
  readonly workspaceId: string | null;
};

type ValueParams = {
  readonly value: unknown;
};

type ChannelParams<Target extends WindowTarget> = {
  readonly name: string;
  readonly targetOf: (params: ValueParams) => Target | null;
};

type SendParams<Target> = {
  readonly target: Target;
};

type TakeParams = {
  readonly workspaceId: string;
  readonly now: number;
};

type ListenParams = {
  readonly onSent: () => void;
};

type Pending<Target> = {
  readonly target: Target;
  readonly at: number;
};

export type TargetChannel<Target extends WindowTarget> = {
  readonly send: (params: SendParams<Target>) => Promise<void>;
  readonly take: (params: TakeParams) => Target | null;
  readonly listen: (params: ListenParams) => Promise<UnlistenFn>;
};

export const createTargetChannel = <Target extends WindowTarget>({
  name,
  targetOf,
}: ChannelParams<Target>): TargetChannel<Target> => {
  const clearPending = (): void => {
    try {
      globalThis.localStorage?.removeItem(name);
    } catch {
      return;
    }
  };

  const readPending = (): Pending<Target> | null => {
    try {
      const value: unknown = JSON.parse(globalThis.localStorage?.getItem(name) ?? 'null');
      if (typeof value !== 'object' || value === null || !('target' in value) || !('at' in value)) {
        return null;
      }
      const target = targetOf({ value: value.target });
      return target === null || typeof value.at !== 'number' ? null : { target, at: value.at };
    } catch {
      return null;
    }
  };

  return {
    send: async ({ target }) => {
      try {
        const pending = { target, at: Date.now() } satisfies Pending<Target>;
        globalThis.localStorage?.setItem(name, JSON.stringify(pending));
      } catch {
        clearPending();
      }
      if (isTauriRuntime()) {
        await emit(name);
      }
    },
    take: ({ workspaceId, now }) => {
      const pending = readPending();
      if (pending === null || pending.target.workspaceId !== workspaceId) {
        return null;
      }
      clearPending();
      return now - pending.at <= PENDING_TTL_MS ? pending.target : null;
    },
    listen: async ({ onSent }) => {
      if (!isTauriRuntime()) {
        return () => undefined;
      }
      return listen<unknown>(name, onSent);
    },
  };
};
