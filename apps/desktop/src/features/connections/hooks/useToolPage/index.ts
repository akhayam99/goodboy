import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatError } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import type { IntegrationGlyphProvider } from '../../../../shared/components/IntegrationGlyph';
import { integrationLabel } from '../../../../shared/utils/integrationLabel';
import { useAppStore } from '../../../../store';
import { selectIntegrationKeyCheck } from '../../../../store/slices/integrations/selectIntegrationKeyCheck';
import type { KeyBinding } from '../../../../store/slices/integrations/verifyKey';
import { isGithubConnected } from '../../../integrations/github/isGithubConnected';
import { useGithubConnection } from '../../../integrations/github/useGithubConnection';
import { integrationTargetOf } from '../../../integrations/integrationTargetOf';
import { toolEndsAtOf } from '../../model/toolEndsAtOf';
import { toolStateOf } from '../../model/toolStateOf';

type PageFailure = {
  readonly pageKey: string;
  readonly message: string;
};

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly tool: IntegrationGlyphProvider;
};

export const useToolPage = ({ workspaceId, tool }: Params) => {
  const binding = useAppStore((state) =>
    (state.workspaceIntegrations[workspaceId] ?? []).find(
      (candidate): candidate is KeyBinding =>
        candidate.provider === tool &&
        candidate.provider !== 'github' &&
        candidate.projectId === null,
    ),
  );
  const credentialId = binding?.credentialId ?? null;
  const keyCheck = useAppStore((state) => selectIntegrationKeyCheck({ state, credentialId }));
  const checkIntegrationKey = useAppStore((state) => state.checkIntegrationKey);
  const disconnectIntegration = useAppStore((state) => state.disconnectIntegration);
  const refreshGithubStatus = useAppStore((state) => state.refreshGithubStatus);
  const globalGithub = useAppStore((state) => state.githubStatus);
  const github = useGithubConnection({ workspaceId });
  const pageKey = `${workspaceId}:${tool}:${credentialId ?? ''}`;
  const [failed, setFailed] = useState<PageFailure | null>(null);
  const [checkingKey, setCheckingKey] = useState<string | null>(null);
  const inFlight = useRef<string | null>(null);
  const checkError = failed?.pageKey === pageKey ? failed.message : null;
  const isChecking = checkingKey === pageKey;

  const isGithub = tool === 'github';
  const isConnected = isGithub
    ? isGithubConnected({ statuses: [github.status, globalGithub] })
    : binding !== undefined;
  const toolState = toolStateOf({
    isConnected,
    hasKey: !isGithub,
    keyCheck,
    endsAt: toolEndsAtOf({ binding }),
    nowMs: Date.now(),
  });
  const refreshGithub = github.refresh;

  const verify = useCallback(async (): Promise<void> => {
    if (isGithub) {
      await refreshGithubStatus();
      refreshGithub();
      return;
    }
    if (credentialId === null) {
      return;
    }
    setFailed(null);
    try {
      await checkIntegrationKey({ workspaceId, credentialId });
    } catch (error) {
      setFailed({ pageKey, message: formatError(error) });
    }
  }, [
    isGithub,
    workspaceId,
    credentialId,
    pageKey,
    checkIntegrationKey,
    refreshGithubStatus,
    refreshGithub,
  ]);

  const check = useCallback(async (): Promise<void> => {
    if (inFlight.current === pageKey) {
      return;
    }
    inFlight.current = pageKey;
    setCheckingKey(pageKey);
    try {
      await verify();
    } finally {
      if (inFlight.current === pageKey) {
        inFlight.current = null;
        setCheckingKey(null);
      }
    }
  }, [pageKey, verify]);

  useEffect(() => {
    if (isGithub || credentialId === null) {
      return;
    }
    void check();
  }, [isGithub, credentialId, check]);

  const target = useMemo(
    () =>
      integrationTargetOf({
        workspaceId,
        provider: tool,
        isConnected,
        onCheck: check,
        onDisconnect: async () => {
          if (tool === 'github') {
            return;
          }
          await disconnectIntegration({ workspaceId, provider: tool });
        },
      }),
    [workspaceId, tool, isConnected, check, disconnectIntegration],
  );

  return {
    label: integrationLabel({ provider: tool }),
    binding: binding ?? null,
    isGithub,
    isConnected,
    toolState,
    keyCheck,
    checkError,
    isChecking,
    github,
    target,
    check,
  };
};
