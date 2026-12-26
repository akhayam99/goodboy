type Params = {
  readonly rootPath: string;
  readonly branch: string;
};

export const storyWorktreePathOf = ({ rootPath, branch }: Params): string =>
  `${rootPath}-${branch.split('/').at(-1) ?? 'work'}`;
