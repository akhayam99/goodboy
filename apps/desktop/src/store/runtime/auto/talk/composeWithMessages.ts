import type { QueuedMessage } from './queuedMessagesOf';

type Params = {
  readonly text: string;
  readonly messages: ReadonlyArray<QueuedMessage>;
};

export const composeWithMessages = ({ text, messages }: Params): string =>
  messages.length === 0
    ? text
    : `${text}\n\n**The Lead added, before you started** ${messages.map((message) => message.text).join('\n\n')}`;
