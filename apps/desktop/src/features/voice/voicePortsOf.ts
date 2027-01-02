import type { ActionEnv } from '../actions/types';
import { COMMAND_MAP } from '../commands/map/commandMap';
import type { VoicePorts } from '../commands/voicePorts';
import { useAppStore } from '../../store';
import { resolveWithDocuments } from '../commands/resolve/resolveWithDocuments';
import { screenOf } from '../commands/screenOf';
import { seedUnderstand } from './seedUnderstand';
import { focusRefsOfPlan } from './thread/focusRefsOfPlan';
import { voiceWorkspaceOf } from './voiceWorkspaceOf';

type Params = {
  readonly env: ActionEnv;
};

export const voicePortsOf = ({ env }: Params): VoicePorts => ({
  commands: COMMAND_MAP,
  resolveArgs: resolveWithDocuments,
  understand: seedUnderstand,
  env,
  readScreen: () => screenOf({ state: useAppStore.getState() }),
  readWorkspace: () => voiceWorkspaceOf({ state: useAppStore.getState() }),
  focusOf: ({ plan, state }) =>
    focusRefsOfPlan({ plan, commands: COMMAND_MAP, state, now: Date.now() }),
});
