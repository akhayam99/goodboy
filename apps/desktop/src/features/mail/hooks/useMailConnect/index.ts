import type { WorkspaceId } from '@goodboy/types';
import { useEffect, useRef, useState } from 'react';
import { announce } from '../../../../shared/lib/announcer';
import { useAppStore } from '../../../../store';
import { isMailRefused } from '../../../../store/slices/mail/isMailRefused';
import { isSameMailConnect } from '../../../../store/slices/mail/isSameMailConnect';
import type { MailConnectDraft } from '../../../../store/slices/mail/state';
import { mailAddressOf } from '../../connect/mailAddressOf';
import type { MailboxKind } from '../../connect/mailboxKind';
import { MAILBOXES } from '../../connect/mailboxes';
import { mailConnectFailureOf } from '../../connect/mailConnectFailureOf';
import { mailPasswordShapeOf } from '../../connect/mailPasswordShapeOf';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly onConnected?: () => void;
};

type ChangeParams = { readonly next: Partial<MailConnectDraft> };
type PickParams = { readonly mailbox: MailboxKind | null };
type TypeParams = { readonly value: string };

const PORT = '993';
const SETTLE_MS = 400;
const LAST_PORT = 65_535;

const EMPTY: MailConnectDraft = {
  picked: null,
  mailbox: null,
  address: '',
  host: '',
  port: PORT,
  step: 'address',
  failure: null,
};

export const useMailConnect = ({ workspaceId, onConnected }: Params) => {
  const draft = useAppStore((state) => state.mailConnects[workspaceId]) ?? EMPTY;
  const isConnected = useAppStore((state) =>
    (state.mailAccounts ?? []).some(
      ({ id, source, address }) =>
        source === 'imap' &&
        address.toLowerCase() === draft.address.trim().toLowerCase() &&
        !isMailRefused({ inboxes: state.mailInboxes, accountId: id }),
    ),
  );
  const [isTrying, setIsTrying] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [hasPassword, setHasPassword] = useState(false);
  const typed = useRef('');
  const tried = useRef('');
  const timer = useRef<number | null>(null);
  const isBusy = useRef(false);

  const { mailbox, failure } = draft;
  const read = mailAddressOf({ address: draft.address, picked: draft.picked ?? 'other' });
  const port = Number(draft.port);
  const isServerWhole =
    draft.host.trim().includes('.') && Number.isInteger(port) && port > 0 && port <= LAST_PORT;

  const stopWaiting = (): void => {
    if (timer.current !== null) {
      window.clearTimeout(timer.current);
      timer.current = null;
    }
  };

  useEffect(() => stopWaiting, []);

  const change = ({ next }: ChangeParams): void => {
    const held = useAppStore.getState().mailConnects[workspaceId] ?? EMPTY;
    useAppStore.getState().keepMailConnect({ workspaceId, draft: { ...held, ...next } });
  };

  const dropPassword = (): void => {
    stopWaiting();
    typed.current = '';
    tried.current = '';
    setHint(null);
    setHasPassword(false);
  };

  const connect = async (): Promise<void> => {
    stopWaiting();
    if (isBusy.current || mailbox === null) {
      return;
    }
    const { password } = mailPasswordShapeOf({ mailbox, typed: typed.current });
    if (password === '') {
      return;
    }
    const host = mailbox === 'other' ? draft.host.trim() : MAILBOXES[mailbox].host;
    isBusy.current = true;
    tried.current = password;
    change({ next: { failure: null } });
    setIsTrying(true);
    const outcome = await useAppStore.getState().connectMailAccount({
      workspaceId,
      request: {
        address: draft.address.trim(),
        host,
        port: mailbox === 'other' ? port : Number(PORT),
        password,
      },
    });
    isBusy.current = false;
    setIsTrying(false);
    if (outcome.isOk) {
      dropPassword();
      announce({ message: `${outcome.account.address} is connected` });
      onConnected?.();
      return;
    }
    const held = useAppStore.getState().mailConnects[workspaceId];
    if (!isSameMailConnect({ started: draft, held })) {
      return;
    }
    const isWork = read.kind === 'ready' && read.isWork;
    const next = mailConnectFailureOf({ outcome, mailbox, host, isWork });
    change({ next: { step: next.step, failure: next } });
  };

  const type = ({ value }: TypeParams): void => {
    if (isBusy.current) {
      return;
    }
    stopWaiting();
    typed.current = value;
    const shape = mailPasswordShapeOf({ mailbox: mailbox ?? 'other', typed: value });
    setHint(shape.hint);
    setHasPassword(shape.password !== '');
    if (shape.isWhole && shape.password !== tried.current) {
      timer.current = window.setTimeout(() => void connect(), SETTLE_MS);
    }
  };

  return {
    draft,
    read,
    isConnected,
    isServerWhole,
    failure: failure?.step === draft.step ? failure : null,
    isTrying,
    hint,
    hasPassword,
    typed,
    type,
    connect,
    pick: ({ mailbox: next }: PickParams): void => {
      dropPassword();
      change({
        next: {
          picked: next,
          mailbox: next,
          step: 'address',
          host: '',
          port: PORT,
          failure: null,
        },
      });
    },
    typeAddress: ({ value }: TypeParams): void => {
      dropPassword();
      change({
        next: { mailbox: draft.picked, address: value, host: '', port: PORT, failure: null },
      });
    },
    settleAddress: (): void => {
      if (read.kind !== 'ready' || isConnected) {
        return;
      }
      const isOther = read.mailbox === 'other';
      const next = isOther ? 'server' : 'make';
      change({
        next: {
          mailbox: read.mailbox,
          host: isOther && draft.host === '' ? `imap.${read.domain}` : draft.host,
          step: hasPassword ? 'password' : next,
          failure: null,
        },
      });
    },
    typeHost: ({ value }: TypeParams): void => {
      change({ next: { host: value, failure: null } });
    },
    typePort: ({ value }: TypeParams): void => {
      change({ next: { port: value, failure: null } });
    },
    settleServer: (): void => {
      if (isServerWhole) {
        change({ next: { step: 'password', failure: null } });
      }
    },
    goTo: ({ step }: Pick<MailConnectDraft, 'step'>): void => {
      stopWaiting();
      change({ next: { step, failure: null } });
    },
  };
};

export type MailConnect = ReturnType<typeof useMailConnect>;
