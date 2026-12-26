import type { ToolState } from './toolStateOf';

type Params = {
  readonly toolState: ToolState;
};

export const hasKeyProblemOf = ({ toolState }: Params): boolean =>
  toolState.kind === 'keyMissing' || toolState.kind === 'keyRefused';
