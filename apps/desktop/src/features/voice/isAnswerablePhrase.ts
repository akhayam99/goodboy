import { matchFastLane } from '../commands/fastLane/matchFastLane';
import type { AnyVoiceCommand } from '../commands/voiceCommand';

type Params = {
  readonly text: string;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

const ASK_PREFIX = 'ask.';

export const isAnswerablePhrase = ({ text, commands }: Params): boolean => {
  const verdict = matchFastLane({ text, commands });
  return (
    verdict.kind === 'match' &&
    verdict.groups.some((group) => group.some((step) => step.commandId.startsWith(ASK_PREFIX)))
  );
};
