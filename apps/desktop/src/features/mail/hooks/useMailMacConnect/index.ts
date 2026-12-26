import type { WorkspaceId } from '@goodboy/types';
import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../../../../store';
import { mailMacPhaseOf, type MailMacPhase } from '../../connect/mailMacPhaseOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly isRefused: boolean;
};

const ASK_AGAIN_MS = 3_000;

export const useMailMacConnect = ({ workspaceId, isRefused }: Params) => {
  const [phase, setPhase] = useState<MailMacPhase>({ kind: isRefused ? 'denied' : 'idle' });
  const isAwaitingAccount = phase.kind === 'none';
  const isHere = useRef(true);

  useEffect(() => {
    isHere.current = true;
    return () => {
      isHere.current = false;
    };
  }, []);

  const connect = async (): Promise<void> => {
    setPhase({ kind: 'waiting' });
    const outcome = await useAppStore
      .getState()
      .connectMacMail({ workspaceId, isStillWanted: () => isHere.current });
    if (isHere.current) {
      setPhase(mailMacPhaseOf({ outcome }));
    }
  };

  useEffect(() => {
    if (!isAwaitingAccount) {
      return;
    }
    let isLive = true;
    const ask = async (): Promise<void> => {
      const outcome = await useAppStore
        .getState()
        .connectMacMail({ workspaceId, isStillWanted: () => isLive });
      if (!isLive) {
        return;
      }
      if (outcome.kind === 'none') {
        timer = window.setTimeout(() => void ask(), ASK_AGAIN_MS);
        return;
      }
      setPhase(mailMacPhaseOf({ outcome }));
    };
    let timer = window.setTimeout(() => void ask(), ASK_AGAIN_MS);
    return () => {
      isLive = false;
      window.clearTimeout(timer);
    };
  }, [isAwaitingAccount, workspaceId]);

  return { phase, connect };
};
