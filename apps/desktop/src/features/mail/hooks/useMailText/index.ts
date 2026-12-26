import type { MailMessage } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../store';
import { mailCommands } from '../../mailCommands';

type Params = { readonly message: MailMessage | null };

export type MailTextRead = {
  readonly text: string;
  readonly error: string | null;
};

type Whole = {
  readonly id: string;
  readonly text: string | null;
  readonly error: string | null;
};

export const useMailText = ({ message }: Params): MailTextRead => {
  const account = useAppStore(
    (state) => state.mailAccounts?.find((entry) => entry.id === message?.accountId) ?? null,
  );
  const [whole, setWhole] = useState<Whole | null>(null);
  const id = message?.id ?? null;

  useEffect(() => {
    if (message === null || !message.isTextCut || account === null) {
      return;
    }
    let isCurrent = true;
    mailCommands
      .text({ account, box: message.box, uid: message.uid })
      .then((text) => {
        if (isCurrent) {
          setWhole({ id: message.id, text, error: null });
        }
      })
      .catch((error: unknown) => {
        if (isCurrent) {
          setWhole({ id: message.id, text: null, error: formatError(error) });
        }
      });
    return () => {
      isCurrent = false;
    };
  }, [message, account]);

  const read = whole !== null && whole.id === id ? whole : null;
  return { text: read?.text ?? message?.text ?? '', error: read?.error ?? null };
};
