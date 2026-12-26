import { useCallback, useEffect, useRef, useState } from 'react';
import type { GhTokenStatus, WorkspaceId } from '@goodboy/types';
import { copyToClipboard, formatError } from '@goodboy/ui';
import { toCommandError } from '../../../../shared/lib/invokeCommand';
import { useAppStore } from '../../../../store';
import {
  ghAccountProof,
  ghInstall,
  ghInstallWay,
  ghSignInCancel,
  ghSignInStart,
  ghSignInWait,
  type GithubRight,
} from '../../../integrations/github/signIn';
import { openLink } from '../../../open/openLink';
import type { GithubPhase } from '../../githubPhase';
import { githubProofOf } from '../../githubProofOf';

const LONG_WAIT_MS = 120_000;
const DONE_REST_MS = 1500;

type Params = {
  readonly workspaceId: WorkspaceId | null;
  readonly repo: string | null;
  readonly right: GithubRight | null;
  readonly shouldAskAtOnce: boolean;
  readonly isRepoNeeded: boolean;
  readonly onDone: () => void;
};

type BeginParams = {
  readonly right: GithubRight | null;
};

type StatusParams = {
  readonly workspaceId: WorkspaceId | null;
};

const freshStatus = async ({ workspaceId }: StatusParams): Promise<GhTokenStatus | null> => {
  await useAppStore.getState().refreshGithubConnection({ workspaceId });
  const state = useAppStore.getState();
  return workspaceId === null
    ? state.githubStatus
    : (state.githubWorkspaceStatus[workspaceId] ?? null);
};

export const useGithubSignIn = ({
  workspaceId,
  repo,
  right,
  shouldAskAtOnce,
  isRepoNeeded,
  onDone,
}: Params) => {
  const [phase, setPhase] = useState<GithubPhase>({ kind: 'looking' });
  const attempt = useRef(0);
  const openRun = useRef<string | null>(null);
  const live = useRef({ repo, onDone, shouldAskAtOnce, isRepoNeeded });
  live.current = { repo, onDone, shouldAskAtOnce, isRepoNeeded };

  const claim = useCallback(() => {
    attempt.current += 1;
    const mine = attempt.current;
    return () => attempt.current === mine;
  }, []);

  const letGo = useCallback((): void => {
    const runId = openRun.current;
    openRun.current = null;
    if (runId !== null) {
      void ghSignInCancel({ runId });
    }
  }, []);

  const prove = useCallback(async (): Promise<void> => {
    const isCurrent = claim();
    setPhase({ kind: 'checking' });
    try {
      const { repo: wanted } = live.current;
      const found = await ghAccountProof({ workspaceId, token: null, repo: wanted });
      if (!isCurrent()) {
        return;
      }
      if (live.current.isRepoNeeded && wanted !== null && found.repo === null) {
        setPhase({ kind: 'unseen', user: found.user, repo: wanted });
        return;
      }
      setPhase({ kind: 'done', proof: githubProofOf({ found, repo: wanted, need: 'read' }) });
    } catch (error) {
      if (!isCurrent()) {
        return;
      }
      const { failure } = toCommandError(error);
      setPhase(
        failure?.kind === 'bad_credentials'
          ? { kind: 'ask' }
          : { kind: 'ended', outcome: 'noAnswer' },
      );
    }
  }, [claim, workspaceId]);

  const begin = useCallback(
    async ({ right: extra }: BeginParams): Promise<void> => {
      letGo();
      const isCurrent = claim();
      setPhase({ kind: 'asking' });
      try {
        const ticket = await ghSignInStart({ right: extra });
        if (!isCurrent()) {
          void ghSignInCancel({ runId: ticket.runId });
          return;
        }
        openRun.current = ticket.runId;
        setPhase({ kind: 'code', ticket });
        const outcome = await ghSignInWait({ runId: ticket.runId });
        if (openRun.current !== ticket.runId) {
          return;
        }
        openRun.current = null;
        if (outcome !== 'done') {
          setPhase({ kind: 'ended', outcome });
          return;
        }
        await useAppStore.getState().settleGithubSignIn();
        if (isCurrent()) {
          await prove();
        }
      } catch {
        if (isCurrent()) {
          setPhase({ kind: 'ended', outcome: 'noAnswer' });
        }
      }
    },
    [claim, letGo, prove],
  );

  const look = useCallback(async (): Promise<void> => {
    const isCurrent = claim();
    const status = await freshStatus({ workspaceId });
    if (status?.available === false) {
      const way = await ghInstallWay().catch(() => 'page' as const);
      if (isCurrent()) {
        setPhase({ kind: 'noTool', way, isInstalling: false, error: null });
      }
      return;
    }
    if (!isCurrent()) {
      return;
    }
    const isSignedIn = status !== null && status.mode !== 'absent';
    if (isSignedIn && right !== null) {
      setPhase({ kind: 'missingRight', user: status.user ?? null });
      return;
    }
    if (isSignedIn) {
      await prove();
      return;
    }
    if (live.current.shouldAskAtOnce) {
      await begin({ right: null });
      return;
    }
    setPhase({ kind: 'ask' });
  }, [claim, workspaceId, right, prove, begin]);

  useEffect(() => {
    void look();
    return () => {
      attempt.current += 1;
      letGo();
    };
  }, [look, letGo]);

  const isWaitingForTool = phase.kind === 'noTool' && !phase.isInstalling;
  useEffect(() => {
    if (!isWaitingForTool) {
      return;
    }
    const again = () => void look();
    window.addEventListener('focus', again);
    return () => window.removeEventListener('focus', again);
  }, [isWaitingForTool, look]);

  const ticket = phase.kind === 'code' || phase.kind === 'waiting' ? phase.ticket : null;
  const isWaiting = phase.kind === 'waiting' && !phase.isLong;
  useEffect(() => {
    if (!isWaiting) {
      return;
    }
    const timer = window.setTimeout(
      () =>
        setPhase((current) =>
          current.kind === 'waiting' ? { ...current, isLong: true } : current,
        ),
      LONG_WAIT_MS,
    );
    return () => window.clearTimeout(timer);
  }, [isWaiting]);

  const isDone = phase.kind === 'done';
  useEffect(() => {
    if (!isDone) {
      return;
    }
    const timer = window.setTimeout(() => live.current.onDone(), DONE_REST_MS);
    return () => window.clearTimeout(timer);
  }, [isDone]);

  const install = useCallback(async (): Promise<void> => {
    const isCurrent = claim();
    setPhase({ kind: 'noTool', way: 'homebrew', isInstalling: true, error: null });
    try {
      await ghInstall();
      if (isCurrent()) {
        await look();
      }
    } catch (error) {
      if (isCurrent()) {
        setPhase({
          kind: 'noTool',
          way: 'homebrew',
          isInstalling: false,
          error: formatError(error),
        });
      }
    }
  }, [claim, look]);

  const openGithub = async (): Promise<void> => {
    if (ticket === null) {
      return;
    }
    const isCopied = await copyToClipboard({ text: ticket.code }).then(
      () => true,
      () => false,
    );
    openLink({ url: ticket.url, sessionId: null, place: 'outside' });
    setPhase((current) =>
      current.kind === 'code' || current.kind === 'waiting'
        ? { kind: 'waiting', ticket: current.ticket, isLong: false, isCopied }
        : current,
    );
  };

  const stop = (): void => {
    claim();
    letGo();
  };

  return { phase, look, begin, install, openGithub, stop };
};
