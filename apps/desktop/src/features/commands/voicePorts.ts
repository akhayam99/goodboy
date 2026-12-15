import type { ActionEnv } from '../actions/types';
import type { AnyVoiceCommand } from './voiceCommand';
import type { ResolveArgs } from './resolveArgs';
import type { ScreenContext } from './plan';

export type VoicePorts = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly resolveArgs: ResolveArgs;
  readonly env: ActionEnv;
  readonly readScreen: () => ScreenContext;
};
