import { goToNextNeedsYou } from '../../workspace/components/SessionSwitcher/goToNextNeedsYou';
import { nextNeedsYou } from '../../workspace/components/SessionSwitcher/nextNeedsYou';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

const NOTHING = 'Nothing needs you now.';

export const SESSION_NEXT_NEEDS_YOU: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'session.nextNeedsYou',
    area: 'navigation',
    page: 'anywhere',
    args: {},
    effect: 'navigate',
    risk: 'read',
    undo: 'none',
    phrases: {
      it: [
        'cosa mi aspetta adesso',
        'portami alla prossima sessione che ha bisogno di me',
        'cosa ha bisogno di me',
      ],
      en: ['what needs me next', 'take me to the next session that needs me'],
    },
    pre: ({ state }) => (nextNeedsYou({ state }) === null ? { reason: NOTHING } : null),
    describe: () => 'Open the next session that needs you',
    run: async ({ env }) => {
      const state = env.getState();
      const target = nextNeedsYou({ state });
      if (target === null) {
        return { isOk: false, reason: NOTHING };
      }
      goToNextNeedsYou({ state });
      return { isOk: true, touched: [{ kind: 'session', id: target.sessionId }] };
    },
  },
});
