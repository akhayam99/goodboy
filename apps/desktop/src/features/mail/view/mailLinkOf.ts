import type { MailMessage } from '@goodboy/types';

type Params = { readonly message: Pick<MailMessage, 'id'> };

const MADE_UP = 'uid:';
const MAX_ID = 500;
const PLAIN_ID = /^[!-;=?-~]+$/;
const LEFT_PLAIN = /[!'()*~]/g;

export const mailLinkOf = ({ message: { id } }: Params): string | null => {
  if (id.startsWith(MADE_UP) || id.length >= MAX_ID || !PLAIN_ID.test(id)) {
    return null;
  }
  const written = encodeURIComponent(id).replace(
    LEFT_PLAIN,
    (sign) => `%${sign.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `message:%3C${written}%3E`;
};
