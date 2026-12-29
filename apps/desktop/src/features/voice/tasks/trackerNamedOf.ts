import { INBOX_SOURCE_NAME } from '../../inbox/inboxSourceName';
import { INBOX_PROVIDERS, type InboxProvider } from '../../inbox/types';

type Params = {
  readonly said: string;
};

export const trackerNamedOf = ({ said }: Params): InboxProvider | null => {
  const plain = said.toLowerCase().replace(/[^a-z]/gu, '');
  return (
    INBOX_PROVIDERS.find((provider) => plain.includes(INBOX_SOURCE_NAME[provider].toLowerCase())) ??
    null
  );
};
