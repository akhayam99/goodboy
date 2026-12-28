import type { MailMessage, MailText, MailWhole } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useEffect, useRef, useState } from 'react';
import { useAppStore } from '../../../../store';
import { mailCommands } from '../../mailCommands';
import { mailOpenedLockOf } from '../../view/mailOpenedLockOf';
import { mailUidKeyOf } from '../../view/mailUidKeyOf';

type Params = { readonly message: MailMessage | null };

export type MailTextRead = {
  readonly read: MailText;
  readonly linkHosts: ReadonlyArray<string>;
  readonly isReading: boolean;
  readonly error: string | null;
};

type Answer = {
  readonly key: string;
  readonly whole: MailWhole | null;
  readonly error: string | null;
};

const LONGEST_WAIT_MS = 1500;
const NOTHING: MailText = { text: '', spans: null, isTextCut: false };
const NO_HOSTS: ReadonlyArray<string> = [];

export const useMailText = ({ message }: Params): MailTextRead => {
  const account = useAppStore(
    (state) => state.mailAccounts?.find((entry) => entry.id === message?.accountId) ?? null,
  );
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [lateKey, setLateKey] = useState<string | null>(null);
  const latest = useRef(message);
  latest.current = message;
  const isAsked =
    message !== null && account !== null && (message.isTextCut || message.hasFormatted);
  const key = isAsked ? mailUidKeyOf({ message }) : null;

  useEffect(() => {
    const asked = latest.current;
    if (key === null || asked === null || account === null) {
      return;
    }
    let isCurrent = true;
    const timer = window.setTimeout(() => setLateKey(key), LONGEST_WAIT_MS);
    mailCommands
      .text({ account, box: asked.box, uid: asked.uid })
      .then((whole) => {
        const texts = [whole.text.text, whole.formatted?.text ?? ''];
        const lock = mailOpenedLockOf({ message: asked, texts });
        if (lock !== null) {
          useAppStore.getState().sealMail({ message: asked, lock });
        }
        if (isCurrent) {
          setAnswer({ key, whole, error: null });
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setAnswer({ key, whole: null, error: formatError(error) });
        }
      });
    return () => {
      isCurrent = false;
      window.clearTimeout(timer);
    };
  }, [key, account]);

  const own = answer !== null && answer.key === key ? answer : null;
  const whole = own?.whole ?? null;
  const isWaiting = key !== null && own === null && lateKey !== key;
  return {
    read: whole?.formatted ?? whole?.text ?? message ?? NOTHING,
    linkHosts: whole?.linkHosts ?? message?.linkHosts ?? NO_HOSTS,
    isReading: isWaiting && message?.hasFormatted === true,
    error: own?.error ?? null,
  };
};
