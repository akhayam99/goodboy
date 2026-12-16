import type { VoiceFocusRef, WorkspaceId } from '@goodboy/types';
import type { AppStore } from '../../store/store';
import type { ActionEnv } from '../actions/types';
import type { AnyVoiceCommand } from './voiceCommand';
import type { ResolveArgs } from './resolveArgs';
import type { Plan, PlanInputStep, ScreenContext } from './plan';

export type UnderstandRequest = {
  readonly text: string;
  readonly language: string | null;
};

export type Understand = (
  request: UnderstandRequest,
) => Promise<ReadonlyArray<PlanInputStep> | null>;

export type FocusOfParams = {
  readonly plan: Plan;
  readonly state: AppStore;
};

export type VoicePorts = {
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
  readonly resolveArgs: ResolveArgs;
  readonly understand: Understand;
  readonly env: ActionEnv;
  readonly readScreen: () => ScreenContext;
  readonly readWorkspace: () => WorkspaceId | null;
  readonly focusOf: (params: FocusOfParams) => ReadonlyArray<VoiceFocusRef>;
};
