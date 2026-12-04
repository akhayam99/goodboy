import { USER_MESSAGES_HEADER } from './delivery';

type Params = {
  readonly text: string;
};

export const userMessagesOfDelivery = ({ text }: Params): string | null => {
  const at = text.lastIndexOf(USER_MESSAGES_HEADER);
  return at < 0 ? null : text.slice(at + USER_MESSAGES_HEADER.length).trim();
};
