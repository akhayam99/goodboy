import type { AppStore } from '../../../store/store';
import type { Answer } from '../answer';
import { answerTargetsOf } from '../answers/answerTargetsOf';
import type { ArgSchema } from '../argSchema';
import type { CommandPhrases } from '../commandPhrases';
import type { AnyVoiceCommand, CommandReadParams } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';

export type AnswerParams<A> = {
  readonly args: A;
  readonly state: AppStore;
  readonly now: number;
};

type LoadParams = {
  readonly getState: () => AppStore;
  readonly now: number;
};

type Params<A> = {
  readonly id: string;
  readonly args: ArgSchema<A>;
  readonly phrases: CommandPhrases;
  readonly describe: (params: CommandReadParams<A>) => string;
  readonly answer: (params: AnswerParams<A>) => Answer;
  readonly load?: (params: LoadParams) => Promise<string | null>;
};

export const askCommand = <A>({
  id,
  args,
  phrases,
  describe,
  answer,
  load,
}: Params<A>): AnyVoiceCommand =>
  commandFromStoreWrite<A>({
    command: {
      id,
      area: 'questions',
      page: 'anywhere',
      args,
      effect: 'navigate',
      risk: 'read',
      undo: 'none',
      phrases,
      pre: () => null,
      describe,
      run: async ({ args: given, env }) => {
        const now = Date.now();
        const reason = load === undefined ? null : await load({ getState: env.getState, now });
        if (reason !== null) {
          return { isOk: false, reason };
        }
        const found = answer({ args: given, state: env.getState(), now });
        return {
          isOk: true,
          touched: [
            ...(found.about ?? []),
            ...answerTargetsOf({ answer: found, isPrimaryOnly: true }),
          ],
          answer: found,
        };
      },
    },
  });
