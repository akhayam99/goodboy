import { formatError } from '@goodboy/ui';
import { voiceWindowRelease } from './commands/voiceWindowRelease';

type Params = {
  readonly windowLabel: string;
};

type Slot = {
  done: Promise<void>;
};

const slot: Slot = { done: Promise.resolve() };

export const windowVoiceRelease = {
  begin: ({ windowLabel }: Params): void => {
    slot.done = voiceWindowRelease({ windowLabel }).catch((error: unknown) =>
      console.warn(`voice window release failed: ${formatError(error)}`),
    );
  },
  whenDone: (): Promise<void> => slot.done,
};
