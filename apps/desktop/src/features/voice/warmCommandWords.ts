import { formatError } from '@goodboy/ui';
import { commandWordsSlot } from './commandWordsSlot';

export const warmCommandWords = async (): Promise<void> => {
  if (commandWordsSlot.words !== null) {
    return;
  }
  try {
    const { commandWordsOf } = await import('../commands/commandWordsOf');
    commandWordsSlot.words = commandWordsOf;
  } catch (error: unknown) {
    console.warn(
      `command words did not load, phrases are heard without them: ${formatError(error)}`,
    );
  }
};
