import { useEffect, useState } from 'react';
import { loadSlackEmoji } from '../../loadSlackEmoji';
import type { SlackEmojiTable } from '../../slackEmojiOf';

const NO_EMOJI: SlackEmojiTable = new Map();
const kept: { table: SlackEmojiTable | null } = { table: null };

export const useSlackEmoji = (): SlackEmojiTable | null => {
  const [table, setTable] = useState(kept.table);

  useEffect(() => {
    if (kept.table !== null) {
      return;
    }
    let isCurrent = true;
    void loadSlackEmoji()
      .then((loaded) => {
        kept.table = loaded;
        return loaded;
      })
      .catch((error: unknown) => {
        console.warn('reading the emoji names failed', error);
        return NO_EMOJI;
      })
      .then((loaded) => {
        if (isCurrent) {
          setTable(loaded);
        }
      });
    return () => {
      isCurrent = false;
    };
  }, []);

  return table;
};
