type Params = {
  readonly path: string;
};

export const worktreePlaceAwayLine = ({ path }: Params): string =>
  `The disk that holds this worktree isn't connected: ${path}`;
