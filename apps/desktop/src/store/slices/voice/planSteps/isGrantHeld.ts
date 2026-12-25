import type { StepGrant } from '../../../../features/commands/plan';
import type { ResolvedArgs } from '../../../../features/commands/resolvedArgs';
import type { AnyVoiceCommand } from '../../../../features/commands/voiceCommand';
import type { AppStore } from '../../../store';

type Params = {
  readonly grant: StepGrant | null | undefined;
  readonly command: AnyVoiceCommand;
  readonly args: ResolvedArgs;
  readonly state: AppStore;
};

type SameParams = {
  readonly before: ResolvedArgs | null;
  readonly now: ResolvedArgs | null;
};

const isSameArgs = ({ before, now }: SameParams): boolean =>
  JSON.stringify(before) === JSON.stringify(now);

export const isGrantHeld = ({ grant, command, args, state }: Params): boolean =>
  grant != null &&
  grant.text === command.describe({ args, state }) &&
  isSameArgs({ before: grant.args, now: args }) &&
  isSameArgs({ before: grant.seen, now: command.seen?.({ args, state }) ?? null });
