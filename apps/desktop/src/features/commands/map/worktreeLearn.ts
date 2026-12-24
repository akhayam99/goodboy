import { openGuideChapter } from '../../../shared/navigation/openGuideChapter';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

export const WORKTREE_LEARN: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'worktree.learn',
    area: 'storage',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: ["cos'è un worktree", 'spiegami i worktree', 'come funzionano i worktree'],
      en: ['what is a worktree', 'explain worktrees', 'how do worktrees work'],
    },
    pre: () => null,
    describe: () => 'Open the guide on worktrees',
    run: async () => {
      openGuideChapter({ id: 'words' });
      return { isOk: true, touched: [] };
    },
  },
});
