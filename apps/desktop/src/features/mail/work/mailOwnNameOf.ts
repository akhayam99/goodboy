import type { MailMessage } from '@goodboy/types';

type Params = {
  readonly message: MailMessage;
  readonly items: ReadonlyArray<MailMessage>;
};

export const mailOwnNameOf = ({ message, items }: Params): string | null => {
  const sent = items.find(
    (item) =>
      item.box === 'sent' && item.accountId === message.accountId && item.from.name.trim() !== '',
  );
  return sent === undefined ? null : sent.from.name.trim();
};
