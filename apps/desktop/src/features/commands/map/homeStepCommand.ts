import { homeDeck } from '../../home/voice/homeDeck';
import type { CommandId } from '../commandId';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

type NoArgs = Record<never, never>;

type Params = {
  readonly id: string;
  readonly by: -1 | 1;
  readonly phrases: CommandPhrases;
  readonly elsewhere?: CommandId;
};

const NOT_HOME = 'Open Home to go through what waits for you.';

export const homeStepCommand = ({ id, by, phrases, elsewhere }: Params): AnyVoiceCommand =>
  commandFromStoreWrite<NoArgs>({
    command: {
      id,
      area: 'navigation',
      page: { place: 'home' },
      args: {},
      effect: 'navigate',
      risk: 'read',
      undo: 'none',
      phrases,
      ...(elsewhere !== undefined && {
        movesTo: ({ state }) => (homeDeck.card({ state }) === null ? elsewhere : null),
      }),
      pre: ({ state }) => (homeDeck.card({ state }) === null ? { reason: NOT_HOME } : null),
      describe: () => (by === 1 ? 'Show the next request' : 'Show the previous request'),
      run: async ({ env }) => {
        const card = homeDeck.card({ state: env.getState() });
        if (card === null) {
          return { isOk: false, reason: NOT_HOME };
        }
        return card.step({ by })
          ? { isOk: true, touched: [{ kind: 'place', id: 'home' }] }
          : {
              isOk: false,
              reason: by === 1 ? 'This is the last request.' : 'This is the first request.',
            };
      },
    },
  });
