import type { ActionEnv } from '../actions/types';
import type { AnyVoiceCommand } from './voiceCommand';
import type { ResolveArgs } from './resolveArgs';
import type { PlanInputStep, ScreenContext } from './plan';

export type UnderstandRequest = {
  readonly text: string;
  readonly language: string | null;
};

export type Understand = (
  request: UnderstandRequest,
) => Promise<ReadonlyArray<PlanInputStep> | null>;

export type VoicePorts = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly resolveArgs: ResolveArgs;
  readonly understand: Understand;
  readonly env: ActionEnv;
  readonly readScreen: () => ScreenContext;
};
