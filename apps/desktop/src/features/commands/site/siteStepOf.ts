import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { siteAskOf } from './siteAskOf';

type Params = {
  readonly text: string;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly isWholePhrase: boolean;
};

const OPEN_SITE = 'browser.open';

export const siteStepOf = ({ text, commands, isWholePhrase }: Params): PlanInputStep | null => {
  const ask = siteAskOf({ text });
  if (ask === null || (isWholePhrase && !ask.isWholePhrase)) {
    return null;
  }
  return commands.some((command) => command.id === OPEN_SITE)
    ? { commandId: OPEN_SITE, args: { url: ask.url } }
    : null;
};
