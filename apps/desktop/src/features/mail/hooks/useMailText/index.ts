import type { MailMessage, MailText, MailWhole } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useAppStore } from '../../../../store';
import { mailCommands } from '../../mailCommands';
import { mailOpenedLockOf } from '../../view/mailOpenedLockOf';
import { mailUidKeyOf } from '../../view/mailUidKeyOf';
import { shownMailOf } from '../../view/shownMailOf';

type Params = { readonly message: MailMessage | null };

export type MailTextRead = {
  readonly read: MailText;
  readonly shown: MailMessage | null;
  readonly linkHosts: ReadonlyArray<string>;
  readonly isReading: boolean;
  readonly isJudged: boolean;
  readonly hasUndrawn: boolean;
  readonly error: string | null;
};

type Answer = {
  readonly key: string;
  readonly whole: MailWhole | null;
  readonly error: string | null;
};

const LONGEST_WAIT_MS = 6000;
const LAST_WORD = /\S{0,200}\s{0,20}$/;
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
        window.clearTimeout(timer);
        const texts = [whole.text.text, whole.formatted?.text ?? '', whole.undrawn ?? ''];
        const lock = mailOpenedLockOf({ message: asked, texts });
        if (lock !== null) {
          useAppStore.getState().sealMail({ message: asked, lock });
        }
        if (isCurrent) {
          setAnswer({ key, whole, error: null });
        }
      })
      .catch((error: unknown) => {
        window.clearTimeout(timer);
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
  const isLate = key !== null && lateKey === key;
  const listed = message ?? NOTHING;
  const full = whole?.formatted ?? whole?.text ?? listed;
  const isLonger =
    listed.isTextCut && whole?.text.text.startsWith(listed.text.replace(LAST_WORD, '')) === true;
  const grown = isLonger ? whole.text : listed;
  const late = listed.text.trim() === '' ? full : grown;
  const linkHosts = whole?.linkHosts ?? message?.linkHosts ?? NO_HOSTS;
  const shown = useMemo(() => {
    if (message === null) {
      return null;
    }
    if (!isLate) {
      return shownMailOf({ message, whole });
    }
    const { text, spans, isTextCut } = late;
    return { ...message, text, spans, isTextCut, linkHosts };
  }, [message, whole, isLate, late, linkHosts]);
  return {
    read: isLate ? late : full,
    shown,
    linkHosts,
    isReading: key !== null && own === null && !isLate,
    isJudged: key === null || own !== null,
    hasUndrawn: (whole?.undrawn ?? '').trim() !== '',
    error: own?.error ?? null,
  };
};
