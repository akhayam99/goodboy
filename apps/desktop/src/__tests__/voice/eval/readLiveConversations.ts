import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { LiveConversation } from './liveConversationTypes';

type LiveFile = {
  readonly live: ReadonlyArray<LiveConversation>;
};

export const readLiveConversations = (): ReadonlyArray<LiveConversation> => {
  const file: LiveFile = JSON.parse(
    readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), 'fixtures', 'voice-conversations.json'),
      'utf8',
    ),
  );
  return file.live;
};
