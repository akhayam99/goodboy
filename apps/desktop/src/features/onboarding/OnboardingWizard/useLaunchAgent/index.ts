import { useCallback, useEffect, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { AgentRow } from '../agentRowOf';
import {
  fillWorkspaceAgent,
  loadDefaultAgent,
  putAgentFirst,
  saveDefaultAgent,
} from '../defaultAgent';
import { defaultAgentOf } from '../defaultAgentOf';
import { useAgentRows } from '../useAgentRows';

const PATIENCE_MS = 5_000;

type Params = {
  readonly workspaceId: WorkspaceId | null;
};

type SavedParams = {
  readonly providerId: ProviderId | null;
};

type ChooseParams = {
  readonly providerId: ProviderId;
};

export type LaunchAgent = {
  readonly isLooking: boolean;
  readonly rows: ReadonlyArray<AgentRow>;
  readonly ready: ReadonlyArray<ProviderId>;
  readonly agentId: ProviderId | null;
  readonly error: string | null;
  readonly choose: (params: ChooseParams) => Promise<void>;
};

export const useLaunchAgent = ({ workspaceId }: Params): LaunchAgent => {
  const { rows, ready } = useAgentRows();
  const policy = useAppStore((state) =>
    workspaceId === null ? null : (state.workspaceOverrides[workspaceId]?.providerPool ?? null),
  );
  const defaultProviderId = useAppStore((state) =>
    workspaceId === null
      ? null
      : (state.workspaceOverrides[workspaceId]?.defaultProviderId ?? null),
  );
  const [saved, setSaved] = useState<ProviderId | null | undefined>(undefined);
  const [held, setHeld] = useState<ProviderId | null>(null);
  const [isPatienceOver, setIsPatienceOver] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let isDisposed = false;
    const apply = ({ providerId }: SavedParams) => {
      if (!isDisposed) {
        setSaved(providerId);
      }
    };
    void loadDefaultAgent().then(
      (providerId) => apply({ providerId }),
      () => apply({ providerId: null }),
    );
    const timer = window.setTimeout(() => setIsPatienceOver(true), PATIENCE_MS);
    return () => {
      isDisposed = true;
      window.clearTimeout(timer);
    };
  }, []);

  const isAnswered = rows.every((row) => row.state !== 'looking') || isPatienceOver;
  const isKnown = held !== null && ready.includes(held);
  const isLooking = !isKnown && (saved === undefined || !isAnswered);
  const agentId = isLooking
    ? null
    : defaultAgentOf({ held, saved: saved ?? null, policy, defaultProviderId, ready });

  useEffect(() => {
    if (agentId !== null) {
      setHeld(agentId);
    }
  }, [agentId]);

  const isUnset = policy === null && defaultProviderId === null;
  useEffect(() => {
    if (workspaceId === null || agentId === null || !isUnset) {
      return;
    }
    void fillWorkspaceAgent({ workspaceId, providerId: agentId }).catch((cause: unknown) =>
      setError(formatError(cause)),
    );
  }, [agentId, isUnset, workspaceId]);

  const choose = useCallback(
    async ({ providerId }: ChooseParams): Promise<void> => {
      setError(null);
      try {
        await saveDefaultAgent({ providerId });
        if (workspaceId !== null) {
          await putAgentFirst({ workspaceId, providerId });
        }
        setHeld(providerId);
      } catch (cause) {
        setError(formatError(cause));
      }
    },
    [workspaceId],
  );

  return { isLooking, rows, ready, agentId, error, choose };
};
