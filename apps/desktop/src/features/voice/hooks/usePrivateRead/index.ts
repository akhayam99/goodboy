import { useEffect, useState } from 'react';
import { useShallow } from 'zustand/react/shallow';
import { providerFlags } from '@goodboy/core/providers';
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { ConsentChange } from '../../privateReads/consentAfter';
import { consentAskOf, type ConsentAsk } from '../../privateReads/consentAskOf';
import type { ConsentRead } from '../../privateReads/consentReads';
import { readConsentOf } from '../../privateReads/readConsentOf';
import { readersOf } from '../../privateReads/readersOf';

type Params = {
  readonly read: ConsentRead;
  readonly workspaceId: WorkspaceId | null;
};

type ChangeParams = { readonly change: ConsentChange };

export type PrivateReadView = {
  readonly phase: 'reading' | 'failed' | 'ready';
  readonly isOn: boolean;
  readonly isBusy: boolean;
  readonly isOrderRead: boolean;
  readonly order: ReadonlyArray<ProviderId>;
  readonly readers: ReadonlyArray<ProviderId>;
  readonly refused: ReadonlyArray<ProviderId>;
  readonly ask: ConsentAsk;
  readonly change: (params: ChangeParams) => Promise<boolean>;
  readonly retry: () => void;
};

export const usePrivateRead = ({ read, workspaceId }: Params): PrivateReadView => {
  const { settingKey } = read.consent;
  const [phase, setPhase] = useState<PrivateReadView['phase']>('reading');
  const [isBusy, setIsBusy] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const raw = useAppStore((state) => state.settings[settingKey]);
  const order = useAppStore(useShallow((state) => readersOf({ state, workspaceId })));
  const isOrderRead = useAppStore(
    (state) =>
      !state.providers.some(
        ({ id, connection }) =>
          connection === 'unknown' && providerFlags({ id }).canRunWithoutTools,
      ),
  );

  useEffect(() => {
    let isLive = true;
    useAppStore
      .getState()
      .loadSetting(settingKey)
      .then(
        () => isLive && setPhase('ready'),
        () => isLive && setPhase('failed'),
      );
    return () => {
      isLive = false;
    };
  }, [settingKey, attempt]);

  const consent = readConsentOf({ raw });
  const refused = order.filter((id) => consent?.refused.includes(id) === true);
  return {
    phase,
    isOn: consent !== null,
    isBusy,
    isOrderRead,
    order,
    readers: consent === null ? order : order.filter((id) => consent.allowed.includes(id)),
    refused,
    ask: consentAskOf({ consent, readers: order }),
    retry: () => {
      setPhase('reading');
      setAttempt((was) => was + 1);
    },
    change: async ({ change }) => {
      setIsBusy(true);
      try {
        return await useAppStore.getState().changePrivateRead({ settingKey, change });
      } finally {
        setIsBusy(false);
      }
    },
  };
};
