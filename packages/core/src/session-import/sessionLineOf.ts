import type { SessionLine } from './types';

const EMPTY_LINE: SessionLine = {
  isIdentifying: false,
  sourceSessionId: null,
  cwd: null,
  gitBranch: null,
  title: null,
  message: null,
};

type Params = {
  readonly facts: Partial<SessionLine>;
};

export const sessionLineOf = ({ facts }: Params): SessionLine => ({ ...EMPTY_LINE, ...facts });
