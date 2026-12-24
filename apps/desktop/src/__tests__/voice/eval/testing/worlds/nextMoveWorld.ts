import type { WorldBuilder } from './caseWorld';
import { worldOf } from './worldOf';

const COMMAND = 'ask.nextMove';

export const nextMoveWorld: WorldBuilder = ({ fx, commandId }) =>
  commandId === COMMAND
    ? worldOf({ state: { repoCheckedAt: { [fx.workspace.id]: Date.now() } } })
    : null;
