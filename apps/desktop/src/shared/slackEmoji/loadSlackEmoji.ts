import type { SlackEmojiTable } from './slackEmojiOf';

let loading: Promise<SlackEmojiTable> | null = null;

const readTable = async (): Promise<SlackEmojiTable> => {
  const { default: names } = await import('./slackEmoji.generated.json');
  return new Map(Object.entries(names));
};

export const loadSlackEmoji = (): Promise<SlackEmojiTable> => {
  loading ??= readTable().catch((error: unknown) => {
    loading = null;
    throw error;
  });
  return loading;
};
