import type { AgentRowState } from './agentRowStateOf';

export const FOLD_ABOVE_ROWS = 6;

export type AgentsCardFold = Readonly<{
  isFolded: ReadonlyArray<boolean>;
  foldedCount: number;
}>;

type Params = {
  readonly states: ReadonlyArray<AgentRowState>;
};

const OPEN_STATES: ReadonlySet<AgentRowState> = new Set<AgentRowState>([
  'running',
  'queued',
  'needsYou',
]);

export const agentsCardFoldOf = ({ states }: Params): AgentsCardFold => {
  const isSettled = !states.some((state) => OPEN_STATES.has(state));
  if (!isSettled || states.length <= FOLD_ABOVE_ROWS) {
    return { isFolded: states.map(() => false), foldedCount: 0 };
  }
  const isFolded = states.map((state) => state === 'done');
  return { isFolded, foldedCount: isFolded.filter((isRowFolded) => isRowFolded).length };
};
